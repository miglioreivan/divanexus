import test from 'node:test';
import assert from 'node:assert/strict';
import { initializeApp, deleteApp } from 'firebase/app';
import {
    getFirestore, connectFirestoreEmulator, doc, setDoc, getDocFromServer,
    getDocsFromServer, collection, terminate, serverTimestamp
} from 'firebase/firestore';
import { saveCareer } from '../src/saveCareer.js';

// Hardcoded local emulator and demo project. Never load the real Firebase config.
test('Firestore permissions, atomic sharing and revocation', { timeout: 25000 }, async t => {
    const clients = [];
    function client(uid) {
        const app = initializeApp({ projectId: 'demo-nexus', apiKey: 'demo' }, crypto.randomUUID());
        const db = getFirestore(app);
        connectFirestoreEmulator(db, '127.0.0.1', 8080, uid ? { mockUserToken: { sub: uid } } : {});
        clients.push({ app, db });
        return db;
    }
    t.after(async () => {
        for (const { db, app } of clients) {
            await terminate(db);
            await deleteApp(app);
        }
    });
    const uid = crypto.randomUUID();
    const admin = client('vdeS2SIosTWqeauP0PaZIllEG1f2');
    const owner = client(uid);
    const stranger = client('other');
    const guest = client();
    const path = 'users/' + uid;
    const token = crypto.randomUUID().replaceAll('-', '');
    const read = (db, key) => getDocFromServer(doc(db, key));
    const denied = promise => assert.rejects(promise, { code: 'permission-denied' });
    const grant = allowedApps => setDoc(doc(admin, path), { allowedApps });
    await grant([]);
    await denied(read(owner, path + '/university/main'));
    await denied(setDoc(doc(owner, path), { allowedApps: ['university'] }));
    await grant(['university', 'lovetracker', 'profile']);
    await setDoc(doc(owner, path + '/profile/main'), { name: 'Test', dateOfBirth: '' });
    await setDoc(doc(owner, path + '/loveTracker/main'), { data: {}, revision: 1 });
    const career = { exams: [], subjects: [], deadlines: [{ title: 'Private' }] };
    await saveCareer(owner, uid, career, 0, token, 'Test');
    await assert.rejects(saveCareer(owner, uid, career, 0, ''), /Conflict/);
    const key = 'publicCareers/' + token;
    assert.deepEqual((await read(guest, key)).data(), { exams: [], sharedBy: 'Test' });
    for (const db of [admin, guest, stranger]) {
        for (const key of ['profile', 'loveTracker', 'university']) {
            await denied(read(db, path + '/' + key + '/main'));
        }
        await denied(read(db, 'careerOwners/' + token));
    }
    await denied(getDocsFromServer(collection(guest, 'publicCareers')));
    await denied(setDoc(doc(stranger, key), { exams: [] }));
    await denied(setDoc(doc(owner, key), { exams: [], userName: 'Private' }));
    await denied(setDoc(doc(owner, key), { exams: [], sharedBy: 'Test', targetCfu: -1 }));
    await saveCareer(owner, uid, { ...career, targetCfu: 120 }, 1, token);
    assert.equal((await read(guest, key)).data().targetCfu, 120);
    assert.equal((await read(guest, key)).data().sharedBy, 'Test');
    await saveCareer(owner, uid, career, 2, '');
    await denied(read(guest, key));
    const request = doc(collection(guest, 'registration_requests'));
    await setDoc(request, { email: 'test@example.org', reason: '', timestamp: serverTimestamp(), status: 'pending' });
    await denied(getDocFromServer(request));
    await denied(setDoc(doc(collection(guest, 'registration_requests')), { role: 'admin' }));
});
