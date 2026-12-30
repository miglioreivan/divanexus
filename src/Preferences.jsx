import { useState } from 'react';
import { Heading } from './Widgets';
import ThemePicker from './ThemePicker';
import { notify } from './feedback';
import { activatePush, disablePush, hasPush, pushStatus } from './push';
import BackupControls from './BackupControls';

export default function Preferences({ user, allowedApps, onRestore }) {
    const [busy, setBusy] = useState(false);
    const [enabled, setEnabled] = useState(() => hasPush(user.uid));
    const problem = pushStatus();
    const university = allowedApps.includes('university');

    async function toggle() {
        setBusy(true);
        try {
            if (enabled) {
                await disablePush();
                setEnabled(false);
                notify('Promemoria disattivati su questo dispositivo.');
            } else if (await activatePush(user.uid)) {
                setEnabled(true);
                notify('Promemoria attivati su questo dispositivo.');
            } else {
                notify('Permesso non concesso. Le notifiche restano disattivate.');
            }
        } catch {
            notify('Impossibile aggiornare le notifiche. Verifica la connessione e la configurazione push.');
        } finally { setBusy(false); }
    }

    return <section className="bento-card preferences">
        <Heading icon="profile">Preferenze e dati</Heading>
        <ThemePicker />
        {university && <div>
            <h3>Notifiche universitarie</h3>
            <p>Lezioni circa 15 minuti prima. Scadenze alle 9 del giorno precedente, ora italiana.</p>
            {problem && <p>{problem}</p>}
            <button type="button" className="btn-secondary" disabled={busy || (!enabled && !!problem)} onClick={toggle}>
                {enabled ? 'Disattiva su questo dispositivo' : 'Attiva su questo dispositivo'}
            </button>
        </div>}
        <div>
            <h3>Backup dei dati</h3>
            <p>Salva un archivio JSON o ripristina le sezioni che scegli da un backup.</p>
            <BackupControls user={user} allowedApps={allowedApps} onRestore={onRestore} />
        </div>
    </section>;
}
