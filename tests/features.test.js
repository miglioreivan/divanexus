import { directoryAdmin, directoryPage } from '../functions/directory.js';
import { nextSlot } from '../server/slots.js';
import { reminderService } from '../functions/reminderService.js';

test('Devices share a delayed tick without any personal data in the queue', () => {
    assert.deepEqual(nextSlot(300000), { delaySeconds: 300, retentionSeconds: 3600, idempotencyKey: 'tick-600000' });
    assert.equal(nextSlot(599999).delaySeconds, 1);
    assert.equal(nextSlot(599999).idempotencyKey, nextSlot(300001).idempotencyKey);
    assert.notEqual(nextSlot(600000).idempotencyKey, nextSlot(599999).idempotencyKey);
});

test('Reminder registration enforces permission and owner-only removal', async () => {
    const docs = new Map();
    const db = {
        collection: name => ({ doc: id => name + '/' + id }),
        runTransaction: fn => fn({
            get: ref => ({ get: key => docs.get(ref)?.[key] }),
            set: (ref, data) => docs.set(ref, data),
            delete: ref => docs.delete(ref)
        })
    };
    const service = reminderService(db, null, { serverTimestamp: Date.now });
    const call = (uid, enabled) => service.registerDevice({
        auth: uid && { uid }, data: { enabled, token: 'test-token-for-one-device' }
    }, Error);
    await assert.rejects(call(null, true), /unauthenticated/);
    await assert.rejects(call('owner', true), /permission-denied/);
    docs.set('users/owner', { allowedApps: ['university'] });
    assert.deepEqual(await call('owner', true), { enabled: true });
    await call('other', false);
    assert.equal(docs.size, 2);
    await call('owner', false);
    assert.equal(docs.size, 1);
});
import { directoryRows, loadAccounts } from '../src/directory.js';
import { deadlineSubject, layoutDay, minutes, tint } from '../src/timetable.js';
import { canSaveDiaryEdit, diaryIndex, filterEntries, updateDiary } from '../src/diary.js';
import { parseBackup } from '../src/backups.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { subjectInUse, getStats, publicCareer } from '../src/career.js';
import { dueReminders, nextCheck, runBatch } from '../functions/reminders.js';
import { accountArchive, selectedSections, widgetData } from '../src/archive.js';

test('Lesson reminders use Rome local time in winter and summer', () => {
    const data = { schedule: [{ day: 1, time: '09:00 - 11:00' }, { day: 1, time: '9.00' }] };
    for (const date of ['2026-01-05T07:45Z', '2026-07-06T06:45Z']) {
        const events = dueReminders(data, new Date(date));
        assert.equal(events.length, 1);
        assert.equal(events[0].body, 'Lezione alle 09:00.');
    }
    for (const date of ['2026-01-05T07:44Z', '2026-01-05T08:00Z', '2026-01-06T07:45Z']) {
        assert.deepEqual(dueReminders(data, new Date(date)), []);
    }
});

test('Midnight and deadline reminders cross day and year boundaries', () => {
    const data = { schedule: [{ day: 1, time: '00:05' }], deadlines: [{ date: '2027-01-01', title: 'Private' }] };
    assert.equal(dueReminders(data, new Date('2026-01-04T22:50Z'))[0].key, 'lesson-2026-01-05-5');
    assert.deepEqual(dueReminders(data, new Date('2026-12-31T08:00Z')), [
        { key: 'deadline-2027-01-01', body: 'Hai una scadenza domani.' }
    ]);
    assert.deepEqual(dueReminders(data, new Date('2026-12-31T07:55Z')), []);
});

test('Export includes account data but not auth or sharing secrets', () => {
    const data = { profile: { name: 'Test' }, loveTracker: { data: { senza_data: [] } },
        university: { uniData: { deadlines: ['test'] }, shareToken: 'secret' } };
    const archive = accountArchive({ uid: 'tester', metadata: {}, refreshToken: 'secret' }, { role: 'user', password: 'secret', accessToken: 'secret' }, data, { theme: 'auto' });
    assert.equal(archive.identity.uid, 'tester');
    assert.equal(archive.device.theme, 'auto');
    assert.equal(archive.shared, true);
    assert.deepEqual(archive.disabledApps, []);
    assert.deepEqual(archive.loveTracker, data.loveTracker);
    assert.deepEqual(archive.university.uniData, data.university.uniData);
    assert.equal(JSON.stringify(archive).includes('secret'), false);
    assert.equal(data.university.shareToken, 'secret');
});

test('Service worker presents push and opens university from the notification', async () => {
    const handlers = {};
    let display, url;
    const self = {
        addEventListener: (type, fn) => { handlers[type] = fn; },
        registration: { scope: 'https://example.com/divanexus/', showNotification: (_, options) => { display = options; } },
        clients: { openWindow: path => { url = path; } }
    };
    runInNewContext(readFileSync('public/sw.js', 'utf8'), { self, URL });
    const data = { body: 'Lezione alle 09:00.', key: 'lesson-test' };
    const waitUntil = task => task;
    await handlers.push({ data: { json: () => ({ data }) }, waitUntil });
    assert.equal(display.tag, data.key);
    assert.equal(display.body, data.body);
    await handlers.notificationclick({ notification: { close() {} }, waitUntil });
    assert.equal(url, '/divanexus/university/');
});

test('System appearance updates only when automatic mode is selected', () => {
    const listeners = {};
    const system = { matches: false, addEventListener: (_, fn) => { listeners.change = fn; } };
    const root = { dataset: {} };
    const store = new Map();
    const context = {
        window: { matchMedia: () => system, addEventListener: () => {}, dispatchEvent: () => {} },
        document: { documentElement: root, querySelector: () => null },
        localStorage: { getItem: key => store.get(key), setItem: (key, value) => store.set(key, value) },
        Event: class {}
    };
    runInNewContext(readFileSync('src/theme.js', 'utf8').replaceAll('export ', ''), context);
    assert.equal(root.dataset.theme, 'light');
    system.matches = true;
    listeners.change();
    assert.equal(root.dataset.theme, 'dark');
    context.changeTheme('light');
    listeners.change();
    assert.equal(root.dataset.theme, 'light');
    assert.equal(store.get('divanexus.theme'), 'light');
    context.changeTheme('auto');
    assert.equal(root.dataset.theme, 'dark');
});

test('Reject empty, duplicate or disabled widget selections', () => {
    const allowed = ['profile', 'university'];
    for (const ids of [[], ['lovetracker'], ['profile', 'profile']]) {
        assert.throws(() => selectedSections(ids, allowed));
    }
    assert.deepEqual(selectedSections(['lovetracker'], ['lovetracker']).map(s => s.key), ['loveTracker']);
});

test('Combined widget backup excludes identity and separates imports', () => {
    const data = {
        university: { uniData: { exams: [], subjects: [], deadlines: [], schedule: [] }, sharedBy: 'Private', shareToken: 'Private' },
        loveTracker: { data: { senza_data: [{ partner: 'Test' }] } }
    };
    const archive = accountArchive({ uid: 'Private' }, { email: 'Private' }, data, { theme: 'Private' });
    assert.equal(JSON.stringify(archive).includes('Private'), false);
    assert.deepEqual(widgetData(archive, 'university'), data.university.uniData);
    assert.deepEqual(widgetData(archive, 'loveTracker'), data.loveTracker.data);
    assert.deepEqual(widgetData(data.university.uniData, 'university'), data.university.uniData);
    assert.throws(() => widgetData(accountArchive({}, {}, { university: data.university }), 'loveTracker'));
});

const careerBackup = {
    exams: [{ id: 2, subjectId: 1, date: '2026-03-10', grade: 27, cfu: 6, laude: false }],
    subjects: [{ id: 1, name: 'Fisica', cfu: 6, prof: 'Test' }],
    deadlines: [{ id: 3, date: '2026-04-04', title: 'Pagamento' }],
    schedule: [{ id: 4, day: 1, subjectId: 1, time: '10:00', room: '160' }]
};
const diaryBackup = { '2026-04-01': [{ id: 'a', partner: 'Test', notes: '', isProtected: true }] };

test('Single widget files and combined archives restore the same data', () => {
    const allowed = ['profile', 'lovetracker', 'university'];
    const archive = accountArchive({ metadata: {} }, { role: 'admin' }, {
        profile: { name: 'Test', dateOfBirth: '2000-01-01', role: 'admin' },
        university: { uniData: careerBackup, shareToken: 'ignore' },
        loveTracker: { data: diaryBackup }
    }, { theme: 'dark', reminders: true });
    assert.deepEqual(parseBackup(archive, allowed), {
        profile: { name: 'Test', dateOfBirth: '2000-01-01' }, theme: 'dark',
        university: careerBackup, loveTracker: diaryBackup
    });
    assert.deepEqual(parseBackup(archive, ['university']), { university: careerBackup });
    assert.deepEqual(parseBackup(careerBackup, allowed), { university: careerBackup });
    assert.deepEqual(parseBackup(diaryBackup, allowed), { loveTracker: diaryBackup });
});

test('Import rejects invalid or unauthorized backups and ignores privileged fields', () => {
    const old = { version: 1, exportedAt: '2026-01-01', profile: { name: 'Test', dateOfBirth: '' },
        account: { role: 'admin' }, identity: { email: 'private' } };
    assert.deepEqual(parseBackup(old, ['profile']), { profile: old.profile });
    assert.throws(() => parseBackup(careerBackup, ['profile']));
    for (const bad of [{}, [], null, { exams: [] }, { ...old, version: 99 }, { ...old, profile: { name: 7 } }]) {
        assert.throws(() => parseBackup(bad, ['profile', 'lovetracker', 'university']));
    }
});

test('Diary filters combine inclusive dates, names and notes', () => {
    const { entries, partners, longest } = diaryIndex({
        senza_data: [{ id: 1, partner: ' Ada ' }],
        '2026-03-29': [{ id: 2, partner: 'ada', notes: 'Roma' }],
        '2026-03-30': [{ id: 3 }]
    });
    assert.equal(longest, 2);
    assert.equal(partners.length, 1);
    assert.equal(partners[0].entries.length, 2);
    assert.deepEqual(entries.map(row => row.id), [3, 2, 1]);
    assert.deepEqual(filterEntries(entries, { mode: 'undated', query: 'ADA' }), [entries[2]]);
    assert.deepEqual(filterEntries(entries, {
        mode: 'dated', query: 'roma', from: '2026-03-29', to: '2026-03-29'
    }), [entries[1]]);
    assert.equal(filterEntries(entries, { mode: 'dated' }).length, 2);
});

test('Moving an activity preserves totals and leaves the original diary intact', () => {
    const row = { id: 1, notes: 'Roma' };
    const original = { senza_data: [row] };
    const moved = updateDiary(original, diaryIndex(original).entries[0], '2026-03-30', row);
    assert.deepEqual(moved, { '2026-03-30': [row] });
    assert.deepEqual(original, { senza_data: [row] });
    const [entry] = diaryIndex(moved).entries;
    assert.deepEqual(updateDiary(moved, entry, 'senza_data', row), original);
    assert.deepEqual(updateDiary(moved, entry), {});
    assert.throws(() => updateDiary(original, entry));
});

test('Timetable handles legacy times, concurrent classes and missing end times', () => {
    assert.deepEqual(minutes('9.05 – 10.15'), { start: 545, end: 615 });
    const slots = layoutDay(['11:00', '09:30 - 10:30', '9.00 - 10.00', '10:00 - 11:00', 'da definire']
        .map(time => ({ time })));
    assert.deepEqual(slots.slice(0, 4).map(s => [s.lane, s.columns]), [[0,2],[1,2],[0,2],[0,1]]);
    assert.equal(slots[3].bottom, 720);
    assert.equal(slots[3].end, undefined);
    assert.equal(slots[4].start, undefined);
});

test('Course colors and deadline links survive backup without guessing ambiguous titles', () => {
    const data = structuredClone(careerBackup);
    const subject = data.subjects[0];
    subject.color = 3;
    data.deadlines[0].subjectId = subject.id;
    data.deadlines.push({ id: 8, date: '2026-03-15', title: 'Fisica', subjectId: null });
    assert.deepEqual(parseBackup(data, ['university']).university, data);
    assert.equal(deadlineSubject(data.subjects, data.deadlines[0]), subject);
    assert.equal(deadlineSubject(data.subjects, data.deadlines[1]), undefined);
    assert.equal(deadlineSubject(data.subjects, { title: 'Fisica' }), subject);
    assert.equal(deadlineSubject([subject, { ...subject, id: 2 }], { title: 'Fisica' }), undefined);
    assert.deepEqual(tint(subject), tint({ id: 3 }));
    subject.color = -1;
    assert.throws(() => parseBackup(data, ['university']));
});

test('Only the configured admin can list accounts and no private Auth fields leave the server', async () => {
    let calls = 0;
    const service = { listUsers: async (limit, token) => {
        calls++;
        assert.equal(limit, 500);
        return { users: [{ uid: token || 'a', disabled: false, passwordHash: 'secret', customClaims: {} }],
            pageToken: token ? undefined : 'b' };
    } };
    for (const auth of [undefined, { uid: 'other', role: 'admin' }]) {
        await assert.rejects(directoryPage({ auth }, service, Error), /permission-denied/);
    }
    assert.equal(calls, 0);
    const call = async data => ({ data: await directoryPage({ auth: { uid: directoryAdmin }, data }, service, Error) });
    const accounts = await loadAccounts(call, () => false);
    assert.deepEqual(accounts, ['a', 'b'].map(uid => ({ uid, email: '', disabled: false })));
    assert.equal(calls, 2);
    assert.ok(readFileSync('firestore.rules', 'utf8').includes("return self('" + directoryAdmin + "');"));
});

test('Directory joins by UID, distinguishes revoked accounts and preserves Firestore-only records', () => {
    const docs = [{ uid: 'a', email: 'alias', allowedApps: ['profile'] }, { uid: 'c' }];
    const accounts = [{ uid: 'a', email: 'login' }, { uid: 'b', email: 'alias' }];
    const rows = directoryRows(docs, accounts, directoryAdmin);
    assert.equal(rows.length, 3);
    assert.equal(rows.find(r => r.uid === 'a').authEmail, 'login');
    assert.equal(rows.find(r => r.uid === 'b').hasDocument, false);
    assert.equal(rows.find(r => r.uid === 'c').status, 'Solo Firestore');
    assert.equal(directoryRows(docs, null, directoryAdmin).length, 2);
    assert.equal(directoryRows(null, accounts, directoryAdmin).length, 2);
});

test('Linked subjects cannot be removed, including lessons and deadlines', () => {
    for (const key of ['schedule', 'deadlines', 'exams']) {
        assert.equal(subjectInUse({ [key]: [{ subjectId: 1 }] }, 1), true);
    }
    assert.equal(subjectInUse(careerBackup, 99), false);
});

test('Degree target and explicit average settings survive restore and sharing', () => {
    const data = structuredClone(careerBackup);
    data.targetCfu = 120;
    data.subjects[0].name = 'Letteratura inglese';
    assert.equal(getStats(data).weightedAvg, '27.00');
    data.subjects[0].includeInAverage = false;
    const restored = parseBackup(data, ['university']).university;
    assert.deepEqual(restored, data);
    assert.equal(getStats(restored).percent, 5);
    assert.equal(getStats(restored).weightedAvg, '0.00');
    assert.deepEqual(getStats(publicCareer(restored)), getStats(restored));
});

test('Invalid references, grade flags, times and targets are rejected', () => {
    for (const patch of [
        { targetCfu: 0 }, { targetCfu: '120' },
        { exams: [{ ...careerBackup.exams[0], laude: true }] },
        ...['exams', 'schedule', 'deadlines'].map(key => ({ [key]: [{ ...careerBackup[key][0], subjectId: 999 }] })),
        ...['', '25:00', '10:00 - 09:00', '10:00 - 10:00', '10:00abc'].map(time =>
            ({ schedule: [{ ...careerBackup.schedule[0], time }] }))
    ]) assert.throws(() => parseBackup({ ...careerBackup, ...patch }, ['university']));
});

test('Duplicate diary IDs are repaired without deleting the first entry', () => {
    const file = { senza_data: [{ id: 1, notes: 'A' }, { id: 1, notes: 'B' }] };
    const store = parseBackup(file, ['lovetracker']).loveTracker;
    const entries = diaryIndex(store).entries;
    assert.notEqual(entries[0].id, entries[1].id);
    assert.deepEqual(updateDiary(store, entries[1]).senza_data.map(e => e.notes), ['A']);
});

test('Next reminder checks use the first eligible scheduler tick', () => {
    const now = new Date('2026-01-05T07:10:17Z');
    assert.equal(nextCheck({ schedule: [{ day: 1, time: '09:00' }] }, now).toISOString(), '2026-01-05T07:45:00.000Z');
    assert.equal(nextCheck({}, now).toISOString(), '2026-01-05T08:10:00.000Z');
});

test('One failed recipient does not stop later batches', async () => {
    const done = [], failures = [];
    await runBatch(Array.from({ length: 20 }, (_, i) => i), i => {
        if (i === 1) throw Error('failed');
        done.push(i);
    }, e => failures.push(e.message));
    assert.deepEqual(failures, ['failed']);
    assert.equal(done.length, 19);
    assert.ok(done.includes(19));
});

test('An open editor rejects newer diary revisions but new entries can still be appended', () => {
    const editor = { revision: 3, editing: { id: 5 } };
    assert.equal(canSaveDiaryEdit(editor, 3), true);
    assert.equal(canSaveDiaryEdit(editor, 4), false);
    assert.equal(canSaveDiaryEdit({}, 4), true);
});

test('Moving an entry onto a date with the same legacy ID keeps both editable', () => {
    const entry = { id: 1, notes: 'A' };
    const store = { senza_data: [entry], '2026-01-01': [{ id: 1, notes: 'B' }] };
    const moved = updateDiary(store, { ...entry, date: 'senza_data' }, '2026-01-01', entry);
    const [first, second] = diaryIndex(moved).entries;
    assert.notEqual(first.id, second.id);
    assert.equal(diaryIndex(updateDiary(moved, second)).entries[0].notes, 'B');
});
