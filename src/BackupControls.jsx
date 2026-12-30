import { createPortal } from 'react-dom';
import { useRef, useState } from 'react';
import { exportAccount } from './account';
import { exportSections } from './archive';
import { notify } from './feedback';
import { Icon } from './Brand';

import { parseBackup } from './backups';
import { restoreBackup } from './restore';

function describe(backup) {
    const data = backup.university;
    const count = (n, one, many) => n + ' ' + (n === 1 ? one : many);
    const entries = Object.values(backup.loveTracker ?? {}).reduce((sum, day) => sum + day.length, 0);
    return {
        profile: [backup.profile && 'Nome e data di nascita', backup.theme && 'Tema del dispositivo'].filter(Boolean).join(' · '),
        university: data && [
            count(data.exams.length, 'esame', 'esami'),
            count(data.subjects.length, 'materia', 'materie'),
            count(data.schedule.length, 'lezione', 'lezioni'),
            count(data.deadlines.length, 'scadenza', 'scadenze')
        ].join(' · '),
        lovetracker: count(entries, 'voce', 'voci') + ' del diario'
    };
}

export default function BackupControls({ user, allowedApps, onRestore }) {
    const dialog = useRef(null);
    const input = useRef(null);
    const [backup, setBackup] = useState(null);
    const [selected, setSelected] = useState([]);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const details = backup && describe(backup);
    const options = exportSections.filter(({ id, key }) => allowedApps.includes(id) &&
        (!backup || backup[key] || (id === 'profile' && backup.theme)));
    const ids = options.map(item => item.id);
    const chosen = ids.filter(id => selected.includes(id));
    const all = chosen.length === ids.length;
    const title = backup ? 'Importa dati' : 'Esporta dati';

    function open(data) {
        setBackup(data);
        setError('');
        setSelected(data ? exportSections.filter(({ key }) =>
            data[key] || (key === 'profile' && data.theme)).map(item => item.id) : ['profile']);
        dialog.current.showModal();
    }

    async function readFile(event) {
        const file = event.target.files?.[0];
        event.target.value = '';
        if (!file) return;
        setBusy(true);
        try {
            const data = parseBackup(JSON.parse(await file.text()), allowedApps);
            if (dialog.current) open(data);
        } catch {
            notify('File non valido o senza dati importabili. Scegli un backup JSON di divanexus.');
        } finally {
            setBusy(false);
        }
    }

    async function submit() {
        if (!chosen.length || busy) return;
        setBusy(true);
        setError('');
        try {
            if (backup) {
                await restoreBackup(user, backup, chosen);
                if (chosen.includes('profile') && backup.profile) onRestore(backup.profile);
            } else {
                await exportAccount(user, chosen);
            }
            dialog.current?.close();
            notify(backup ? 'Dati selezionati importati.' : 'Archivio pronto. Controlla i download del dispositivo.');
        } catch {
            setError('Operazione non riuscita. Controlla il file, la connessione e i permessi.');
        } finally {
            setBusy(false);
        }
    }

    return <div className="backup-controls">
        <button type="button" className="btn-secondary gap-2" disabled={busy} onClick={() => open(null)}>
            <Icon name="install" />Esporta JSON
        </button>
        <button type="button" className="btn-secondary gap-2" disabled={busy} onClick={() => input.current.click()}>
            <Icon name="upload" />Importa JSON
        </button>
        <input ref={input} hidden type="file" accept=".json,application/json" onChange={readFile} />
        {createPortal(<dialog ref={dialog} className="panel export-panel" aria-label={title}
            onClose={() => setBackup(null)} onCancel={event => { if (busy) event.preventDefault(); }}>
            <h2>{title}</h2>
            <p>{backup ? 'Scegli quali dati ripristinare dal file.' : 'Scegli cosa includere in un unico file JSON.'}</p>
            <fieldset disabled={busy}>
                <legend className="sr-only">Sezioni del backup</legend>
                <div className="export-toolbar">
                    <span aria-live="polite">{chosen.length} di {ids.length} selezionati</span>
                    <button type="button" onClick={() => setSelected(all ? [] : ids)}>
                        {all ? 'Deseleziona tutto' : 'Seleziona tutto'}
                    </button>
                </div>
                {options.map(({ id, label, description }) =>
                    <label className="export-option" key={id}>
                        <input type="checkbox" checked={chosen.includes(id)} onChange={event =>
                            setSelected(event.target.checked ? [...chosen, id] : chosen.filter(item => item !== id))} />
                        <span><strong>{backup && id === 'profile' ? 'Profilo e preferenze' : label}</strong><small>{backup ? details[id] : description}</small></span>
                    </label>
                )}
            </fieldset>
            {backup ? <div aria-live="polite">
                {chosen.includes('university') && <p>La carriera verrà sostituita. Se hai un link attivo, i nuovi esami saranno visibili a chi lo possiede.</p>}
                {chosen.includes('lovetracker') && <p>Nel diario verranno sostituite solo le date presenti nel file.</p>}
                {chosen.includes('profile') && <p>Email, password, permessi e notifiche non cambieranno.</p>}
            </div> : <p>Il file contiene dati personali in chiaro. Conservalo in un luogo sicuro.</p>}
            {error && <p role="alert">{error}</p>}
            <button type="button" className="primary" disabled={!chosen.length || busy} onClick={submit}>
                {busy ? 'Operazione in corso…' : backup ? 'Conferma importazione' : 'Scarica JSON'}
            </button>
            <button type="button" className="cancel" disabled={busy} onClick={() => dialog.current.close()}>Annulla</button>
        </dialog>, document.body)}
    </div>;
}
