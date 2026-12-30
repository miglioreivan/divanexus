import { signOut } from 'firebase/auth';
import { auth } from './firebase';
import { disablePush } from './push';
import { notify } from './feedback';

export async function logout() {
    try {
        await disablePush();
    } catch {
        notify('Impossibile disattivare le notifiche. Revoca il permesso dalle impostazioni del dispositivo.');
    }
    await signOut(auth);
}
