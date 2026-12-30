import { getAuth } from 'firebase-admin/auth';
import { directoryPage } from './directory.js';
import { initializeApp } from 'firebase-admin/app';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { getMessaging } from 'firebase-admin/messaging';
import { onDocumentWritten } from 'firebase-functions/v2/firestore';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { createHash } from 'node:crypto';
import { dueReminders, nextCheck, runBatch } from './reminders.js';

initializeApp();
const db = getFirestore();
const region = 'europe-west1';
const devices = db.collection('reminderDevices');

export const listAdminUsers = onCall({ region }, request =>
    directoryPage(request, getAuth(), HttpsError));

export const reminderDevice = onCall({ region }, async ({ auth, data }) => {
    if (!auth) throw new HttpsError('unauthenticated', 'Accedi di nuovo.');
    const { token, enabled } = data ?? {};
    if (typeof token !== 'string' || token.length < 20 || token.length > 4096 || typeof enabled !== 'boolean') {
        throw new HttpsError('invalid-argument', 'Dispositivo non valido.');
    }
    const device = devices.doc(createHash('sha256').update(token).digest('hex'));
    await db.runTransaction(async tx => {
        const previous = await tx.get(device);
        if (!enabled) {
            if (previous.get('uid') === auth.uid) tx.delete(device);
            return;
        }
        const user = await tx.get(db.collection('users').doc(auth.uid));
        if (!user.get('allowedApps')?.includes('university')) {
            throw new HttpsError('permission-denied', 'Università non abilitata.');
        }
        if (previous.get('uid') !== auth.uid) {
            tx.set(device, { uid: auth.uid, token, checkAt: new Date(0), created: FieldValue.serverTimestamp() });
        }
    });
    return { enabled };
});

async function deliver(device, event) {
    const { uid, token } = device.data();
    const lease = 'sending.' + event.key;
    const until = Date.now() + 120000;
    const claimed = await db.runTransaction(async tx => {
        const current = await tx.get(device.ref);
        if (current.get('uid') !== uid || current.get('sent')?.includes(event.key) ||
            current.get(lease) > Date.now()) return false;
        tx.update(device.ref, { [lease]: until });
        return true;
    });
    if (!claimed) return;
    let failure;
    try {
        await getMessaging().send({ token, data: event, webpush: { headers: { TTL: '300' } } });
    } catch (error) {
        failure = error;
        console.warn('Invio non riuscito', error.code);
    }
    await db.runTransaction(async tx => {
        const current = await tx.get(device.ref);
        if (current.get('uid') !== uid || current.get(lease) !== until) return;
        if (failure && ['messaging/registration-token-not-registered', 'messaging/invalid-registration-token'].includes(failure.code)) {
            tx.delete(device.ref);
            return;
        }
        const update = { [lease]: FieldValue.delete() };
        if (!failure) update.sent = [...(current.get('sent') ?? []).slice(-127), event.key];
        tx.update(device.ref, update);
    });
}

// Invalidate scheduled checks when a timetable or deadline changes.
export const refreshReminders = onDocumentWritten({
    region, document: 'users/{uid}/university/main', retry: true
}, async event => {
    const matches = await devices.where('uid', '==', event.params.uid).get();
    await Promise.all(matches.docs.map(device => device.ref.update({ checkAt: new Date(0) })
        .catch(error => { if (error.code !== 5) throw error; })));
});

async function processUser([uid, targets], now) {
    const user = db.collection('users').doc(uid);
    const account = await user.get();
    if (!account.get('allowedApps')?.includes('university')) {
        await runBatch(targets, device => device.ref.delete({ lastUpdateTime: device.updateTime }));
        return;
    }
    const career = await user.collection('university').doc('main').get();
    const data = career.get('uniData') ?? {};
    const events = dueReminders(data, now);
    if (!events.length) {
        const checkAt = nextCheck(data, now);
        // A concurrent schedule change invalidates this write via updateTime.
        await runBatch(targets, device => device.ref.update({ checkAt }, { lastUpdateTime: device.updateTime }));
        return;
    }
    for (const event of events) await runBatch(targets, device => deliver(device, event));
}

export const universityReminders = onSchedule({
    region, schedule: 'every 5 minutes', timeZone: 'Europe/Rome', maxInstances: 1
}, async () => {
    const now = new Date();
    // Hourly reconciliation includes devices registered before checkAt existed.
    const query = now.getUTCMinutes() < 5 ? devices : devices.where('checkAt', '<=', now);
    const grouped = new Map();
    for (const device of (await query.get()).docs) {
        const uid = device.get('uid');
        if (!grouped.has(uid)) grouped.set(uid, []);
        grouped.get(uid).push(device);
    }
    await runBatch([...grouped], group => processUser(group, now));
});
