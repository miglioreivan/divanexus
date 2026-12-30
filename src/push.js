import { app, auth } from './firebase';

const vapidKey = import.meta.env.VITE_FIREBASE_VAPID_KEY;
const key = 'divanexus.reminders';
export function pushStatus() {
    if (!window.isSecureContext || !('serviceWorker' in navigator) || !('Notification' in window) || !('PushManager' in window)) {
        return 'Apri il sito in HTTPS. Su iPhone aggiungilo alla schermata Home e avvialo da lì.';
    }
    if (Notification.permission === 'denied') return 'Consenti le notifiche nelle impostazioni del dispositivo.';
    if (!vapidKey || !import.meta.env.PROD) return 'Notifiche non configurate su questa versione di divanexus.';
    return '';
}
export function hasPush(uid) {
    try { return localStorage.getItem(key) === uid && window.Notification?.permission === 'granted'; }
    catch { return false; }
}

async function messaging() {
    const { getMessaging, getToken, deleteToken } = await import('firebase/messaging');
    const registration = await navigator.serviceWorker.getRegistration();
    if (!registration?.active) throw new Error('Service worker non pronto');
    const instance = getMessaging(app);
    return {
        token: () => getToken(instance, { vapidKey, serviceWorkerRegistration: registration }),
        remove: () => deleteToken(instance)
    };
}

async function register(token, enabled) {
    const { getFunctions, httpsCallable } = await import('firebase/functions');
    const call = httpsCallable(getFunctions(app, 'europe-west1'), 'reminderDevice', { timeout: 10000 });
    await call({ token, enabled });
}

export async function activatePush(uid) {
    if (Notification.permission !== 'granted' && await Notification.requestPermission() !== 'granted') return false;
    const client = await messaging();
    const token = await client.token();
    if (!token || auth.currentUser?.uid !== uid) throw new Error('Sessione non valida');
    await register(token, true);
    if (auth.currentUser?.uid !== uid) {
        await client.remove();
        throw new Error('Sessione cambiata');
    }
    localStorage.setItem(key, uid);
    return true;
}

export async function disablePush() {
    if (!localStorage.getItem(key)) return;
    const client = await messaging();
    if (window.Notification?.permission === 'granted') {
        try { await register(await client.token(), false); } catch { /* Revoke locally even when offline. */ }
    }
    await client.remove();
    localStorage.removeItem(key);
}
