import { getAuth } from 'firebase-admin/auth';
import { directoryPage } from './directory.js';
import { initializeApp } from 'firebase-admin/app';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { getMessaging } from 'firebase-admin/messaging';
import { onDocumentWritten } from 'firebase-functions/v2/firestore';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { reminderService } from './reminderService.js';

initializeApp();
const db = getFirestore();
const region = 'europe-west1';
const devices = db.collection('reminderDevices');

export const listAdminUsers = onCall({ region }, request =>
    directoryPage(request, getAuth(), HttpsError));

const service = reminderService(db, getMessaging, FieldValue);
export const reminderDevice = onCall({ region }, request => service.registerDevice(request, HttpsError));

// Invalidate scheduled checks when a timetable or deadline changes.
export const refreshReminders = onDocumentWritten({
    region, document: 'users/{uid}/university/main', retry: true
}, async event => {
    const matches = await devices.where('uid', '==', event.params.uid).get();
    await Promise.all(matches.docs.map(device => device.ref.update({ checkAt: new Date(0) })
        .catch(error => { if (error.code !== 5) throw error; })));
});

export const universityReminders = onSchedule({
    region, schedule: 'every 5 minutes', timeZone: 'Europe/Rome', maxInstances: 1
}, () => service.tick());
