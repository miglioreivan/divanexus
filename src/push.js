import { app, auth } from './firebase';

const vapidKey = import.meta.env.VITE_FIREBASE_VAPID_KEY?.trim();
const key = 'divanexus.reminders';
export function pushStatus() {
    if (!window.isSecureContext || !('serviceWorker' in navigator) || !('Notification' in window) || !('PushManager' in window)) {
        return 'Apri il sito in HTTPS. Su iPhone aggiungilo alla schermata Home e avvialo da lì.';
    }
    if (Notification.permission === 'denied') return 'Consenti le notifiche nelle impostazioni del dispositivo.';
    if (!vapidKey) return 'Manca la chiave pubblica VITE_FIREBASE_VAPID_KEY nella configurazione del sito.';
    if (!import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID) return 'Manca VITE_FIREBASE_MESSAGING_SENDER_ID nella configurazione del sito.';
    return '';
}
export function hasPush(uid) {
    try { return localStorage.getItem(key) === uid && window.Notification?.permission === 'granted'; }
    catch { return false; }
}

async function messaging() {
    const { getMessaging, getToken, deleteToken } = await import('firebase/messaging');
    let timer;
    const registration = await Promise.race([
        navigator.serviceWorker.ready,
        new Promise((_, reject) => {
            timer = setTimeout(() => reject(new Error('Service worker non pronto')), 10000);
        })
    ]).finally(() => clearTimeout(timer));
    if (registration.scope !== new URL(import.meta.env.BASE_URL, location.origin).href) {
        throw new Error('Service worker non pronto');
    }
    const instance = getMessaging(app);
    return {
        token: () => getToken(instance, { vapidKey, serviceWorkerRegistration: registration }),
        remove: () => deleteToken(instance)
    };
}

export function pushError(error) {
    if (error.code === 'vercel/unavailable') return 'Il servizio promemoria non risponde. Riprova tra poco o verifica il deploy Vercel.';
    if (error.message === 'Service worker non pronto') return 'Il servizio notifiche non si è avviato. Ricarica la pagina e riprova.';
    if (error.code === 'functions/permission-denied') return 'Il tuo account non è abilitato ai promemoria universitari.';
    if (error.code === 'functions/unauthenticated') return 'Accedi di nuovo per attivare i promemoria.';
    if (error.code?.startsWith('functions/')) return 'Registrazione su reminderDevice non riuscita (' + error.code + '). Verifica la connessione e la funzione in europe-west1.';
    if (error.code?.startsWith('messaging/')) return 'Firebase Messaging non ha registrato il dispositivo (' + error.code + ').';
    if (error.name === 'InvalidCharacterError' || error.name === 'InvalidAccessError') return 'Controlla la chiave pubblica VAPID del sito.';
    return pushStatus() || 'Registrazione notifiche non riuscita (' + (error.code || error.name) + ').';
}

async function register(token, enabled) {
    if (import.meta.env.BASE_URL === '/') {
        const user = auth.currentUser;
        if (!user) throw Object.assign(new Error(), { code: 'functions/unauthenticated' });
        const response = await fetch('/api/reminder-device', {
            method: 'POST',
            headers: { Authorization: 'Bearer ' + await user.getIdToken(), 'Content-Type': 'application/json' },
            body: JSON.stringify({ token, enabled }),
            signal: AbortSignal.timeout(25000)
        });
        const result = await response.json().catch(() => null);
        if (!response.ok || result?.enabled !== enabled) {
            const code = response.status === 401 ? 'functions/unauthenticated' :
                response.status === 403 ? 'functions/permission-denied' : 'vercel/unavailable';
            throw Object.assign(new Error(), { code });
        }
        return;
    }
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
