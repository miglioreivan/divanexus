import { diaryIndex, filterEntries, updateDiary } from '../src/diary.js';
import { parseBackup } from '../src/backups.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { dueReminders } from '../functions/reminders.js';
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
        registration: { showNotification: (_, options) => { display = options; } },
        clients: { openWindow: path => { url = path; } }
    };
    runInNewContext(readFileSync('public/sw.js', 'utf8'), { self });
    const data = { body: 'Lezione alle 09:00.', key: 'lesson-test' };
    const waitUntil = task => task;
    await handlers.push({ data: { json: () => ({ data }) }, waitUntil });
    assert.equal(display.tag, data.key);
    assert.equal(display.body, data.body);
    await handlers.notificationclick({ notification: { close() {} }, waitUntil });
    assert.equal(url, '/university');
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
