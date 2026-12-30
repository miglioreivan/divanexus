import { getAuth } from 'firebase-admin/auth';
import { directoryPage } from './directory.js';
import { initializeApp } from 'firebase-admin/app';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { getMessaging } from 'firebase-admin/messaging';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { createHash } from 'node:crypto';
import { dueReminders } from './reminders.js';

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
            tx.set(device, { uid: auth.uid, token, created: FieldValue.serverTimestamp() });
        }
    });
    return { enabled };
});

async function deliver(device, event) {
    const { uid, token } = device.data();
    const field = 'sent';
    const claimed = await db.runTransaction(async tx => {
        const current = await tx.get(device.ref);
        if (current.get('uid') !== uid || current.get(field)?.includes(event.key)) return false;
        const recent = current.get(field) ?? [];
        tx.update(device.ref, { [field]: [...recent.slice(-127), event.key] });
        return true;
    });
    if (!claimed) return;
    try {
        await getMessaging().send({ token, data: event, webpush: { headers: { TTL: '300' } } });
    } catch (error) {
        await db.runTransaction(async tx => {
            const current = await tx.get(device.ref);
            if (current.get('uid') !== uid || !current.get(field)?.includes(event.key)) return;
            if (['messaging/registration-token-not-registered', 'messaging/invalid-registration-token'].includes(error.code)) {
                tx.delete(device.ref);
            } else {
                tx.update(device.ref, { [field]: FieldValue.arrayRemove(event.key) });
            }
        });
        console.warn('Invio non riuscito', error.code);
    }
}

export const universityReminders = onSchedule({
    region, schedule: 'every 5 minutes', timeZone: 'Europe/Rome', maxInstances: 1
}, async () => {
    const now = new Date();
    const grouped = new Map();
    for (const device of (await devices.get()).docs) {
        const uid = device.get('uid');
        if (!grouped.has(uid)) grouped.set(uid, []);
        grouped.get(uid).push(device);
    }
    for (const [uid, targets] of grouped) {
        const user = db.collection('users').doc(uid);
        const account = await user.get();
        if (!account.get('allowedApps')?.includes('university')) {
            for (const target of targets) await target.ref.delete({ lastUpdateTime: target.updateTime });
            continue;
        }
        const career = await user.collection('university').doc('main').get();
        for (const event of dueReminders(career.get('uniData') ?? {}, now)) {
            await Promise.all(targets.map(device => deliver(device, event)));
        }
    }
});
