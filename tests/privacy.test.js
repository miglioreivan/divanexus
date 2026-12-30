import { validateCareer, normalizeAndMigrateData } from '../src/backups.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { grantedApps } from '../src/access.js';
import { getStats, publicCareer, validShare } from '../src/career.js';

test('Missing, invalid and empty grants deny access', () => {
    for (const allowedApps of [null, undefined, [], 1, 'profile', ['admin']]) {
        assert.deepEqual(grantedApps({ allowedApps }), []);
    }
    assert.deepEqual(grantedApps(null), []);
    assert.deepEqual(grantedApps({ allowedApps: ['university', 'invalid'] }), ['university']);
});

test('Public data contains only exam fields and preserves averages', () => {
    const data = {
        userName: 'Private', schedule: [{}], deadlines: [{}],
        subjects: [{ id: 1, name: 'Fisica', prof: 'Private' }, { id: 2, name: 'Inglese' }, { id: 3, name: 'Hidden' }],
        exams: [1, 2].map(subjectId => ({
            subjectId, id: 22, date: '2026-01-21', cfu: 6, grade: 30 - subjectId, notes: 'Private'
        }))
    };
    const shared = publicCareer(data);
    assert.deepEqual(shared, { exams: [
        { subject: 'Fisica', date: '2026-01-21', grade: 29, cfu: 6, laude: false },
        { subject: 'Inglese', date: '2026-01-21', grade: 28, cfu: 6, laude: false }
    ] });
    assert.deepEqual(getStats(shared), getStats(data));
    assert.throws(() => publicCareer({ exams: [{ grade: { private: true } }] }));
});

test('Reject legacy links and path components', () => {
    assert.equal(validShare(crypto.randomUUID().replaceAll('-', '')), true);
    for (const value of ['uid', '', '../users', '/'.repeat(32), null]) assert.equal(validShare(value), false);
});

test('Invalid imports fail before saving, legacy entries are migrated', () => {
    assert.throws(() => validateCareer({}));
    assert.throws(() => validateCareer({ exams: [], subjects: [], schedule: [null], deadlines: [] }));
    assert.throws(() => normalizeAndMigrateData({ '2026-02-31': [] }));
    assert.throws(() => normalizeAndMigrateData({ senza_data: [{ partner: {} }] }));
    const result = normalizeAndMigrateData({ senza_data: [{ location: 'Test', partner: 'A' }] });
    assert.equal(result.senza_data[0].notes, 'Luogo: Test');
});

test('Only the confirmed owner name is added to the shared career', () => {
    const data = { name: 'Private', email: 'private@example.org', sharedBy: 'Imported', dateOfBirth: '2000-01-01' };
    assert.deepEqual(publicCareer(data, 'Ivan Migliore'), { exams: [], sharedBy: 'Ivan Migliore' });
    assert.deepEqual(publicCareer(data), { exams: [] });
});
