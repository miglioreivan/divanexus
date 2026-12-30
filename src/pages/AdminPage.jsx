import { directoryRows, loadAccounts } from '../directory';
import { notify, ask } from '../feedback';
import { Heading, Metric } from '../Widgets';
import { Topbar } from '../Brand';
import { useState, useEffect, useMemo } from 'react';

import { createUserWithEmailAndPassword, sendPasswordResetEmail, initializeAuth, inMemoryPersistence } from 'firebase/auth';
import { collection, doc, setDoc, deleteDoc, updateDoc, onSnapshot } from 'firebase/firestore';
import { initializeApp, deleteApp } from 'firebase/app';
import { auth, db, app as firebaseApp } from '../firebase';
import { AVAILABLE_APPS, ADMIN_UID } from '../constants';

const directoryEnabled = import.meta.env.VITE_AUTH_DIRECTORY === 'true';

export default function AdminPage() {
    const [profiles, setProfiles] = useState(null);
    const [accounts, setAccounts] = useState(null);
    const [directoryError, setDirectoryError] = useState('');
    const [profileError, setProfileError] = useState('');
    const [refresh, setRefresh] = useState(0);
    const users = useMemo(() => directoryRows(profiles, accounts, ADMIN_UID), [profiles, accounts]);
    const loading = directoryEnabled && !accounts && !directoryError;

    useEffect(() => {
        if (!directoryEnabled) return;
        let cancelled = false;
        async function fetchAccounts() {
            const { getFunctions, httpsCallable } = await import('firebase/functions');
            if (cancelled) return;
            const call = httpsCallable(getFunctions(firebaseApp, 'europe-west1'), 'listAdminUsers', { timeout: 15000 });
            const rows = await loadAccounts(call, () => cancelled);
            if (!cancelled) setAccounts(rows);
        }
        fetchAccounts().catch(error => {
            if (!cancelled) setDirectoryError(error.code === 'functions/permission-denied'
                ? 'Accesso a Firebase Authentication negato. Verifica l’UID amministratore.'
                : 'Elenco Authentication non disponibile. Verifica la funzione listAdminUsers e la connessione.');
        });
        return () => { cancelled = true; };
    }, [refresh]);

    function reload() {
        setDirectoryError('');
        setProfileError('');
        setAccounts(null);
        setRefresh(previous => previous + 1);
    }
    const [requests, setRequests] = useState([]);
    const pendingCount = requests.length;

    // Form States
    const [newEmail, setNewEmail] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [statusMsg, setStatusMsg] = useState({ text: '', type: '' });
    const [isSubmitting, setIsSubmitting] = useState(false);

    // Edit Modal State
    const [isEditModalOpen, setIsEditModalOpen] = useState(false);
    const [editUid, setEditUid] = useState('');
    const [editEmail, setEditEmail] = useState('');
    const [editAllowedApps, setEditAllowedApps] = useState([]);

    useEffect(() => {
        const stopUsers = onSnapshot(collection(db, 'users'), { includeMetadataChanges: true }, snap => {
            setProfiles(snap.docs.map(d => ({ uid: d.id, email: d.get('email'), allowedApps: d.get('allowedApps') })));
            setProfileError(snap.metadata.fromCache ? 'Dati Firestore locali, in attesa di sincronizzazione.' : '');
        }, error => {
            setProfiles(null);
            setProfileError(error.code === 'permission-denied'
                ? 'Elenco Firestore negato. Controlla l’UID admin e le regole pubblicate.'
                : 'Dati di accesso Firestore non disponibili.');
        });
        const stopRequests = onSnapshot(collection(db, 'registration_requests'), snap => {
            setRequests(snap.docs.map(d => ({ ...d.data(), id: d.id })));
        }, () => setStatusMsg({ text: 'Richieste non disponibili.', type: 'text-red-500' }));
        return () => { stopUsers(); stopRequests(); };
    }, [refresh]);

    const createAccount = async (email, password) => {
        const secondary = initializeApp(firebaseApp.options, crypto.randomUUID());
        try {
            const secondaryAuth = initializeAuth(secondary, { persistence: inMemoryPersistence });
            const { user } = await createUserWithEmailAndPassword(secondaryAuth, email, password);
            if (directoryEnabled) reload();
            await setDoc(doc(db, 'users', user.uid), {
                email, role: 'user', allowedApps: ['profile'], createdAt: new Date()
            });
        } finally {
            await deleteApp(secondary);
        }
    };

    // --- ACTIONS ---

    const handleCreateUser = async (e) => {
        e.preventDefault();
        setIsSubmitting(true);
        setStatusMsg({ text: 'Creazione...', type: 'text-textMuted' });

        try {
            await createAccount(newEmail, newPassword);

            setStatusMsg({ text: '✅ Utente creato!', type: 'text-green-500' });
            setNewEmail(''); setNewPassword('');
        } catch (error) {
            setStatusMsg({ text: '❌ Errore: ' + error.code, type: 'text-red-500' });
        } finally {
            setIsSubmitting(false);
        }
    };

    const approveRequest = async (req) => {
        if (!await ask('Creare il profilo e inviare il link per impostare la password?')) return;
        try {
            await createAccount(req.email, crypto.randomUUID());
            await deleteDoc(doc(db, 'registration_requests', req.id));
            await sendPasswordResetEmail(auth, req.email);
            notify('Account creato. Email inviata.');
        } catch {
            notify('Operazione incompleta. Verifica la lista utenti prima di riprovare o reinvia il reset.');
        }
    };

    const rejectRequest = async (id) => {
        if (!await ask("Rifiutare e cancellare questa richiesta?")) return;
        try {
            await deleteDoc(doc(db, "registration_requests", id));
        } catch (e) { notify("Errore: " + e.message); }
    };

    const deleteUser = async (uid) => {
        if (await ask("Revocare l'accesso? Account Auth e sottocollezioni private resteranno archiviati.")) {
            try {
                await deleteDoc(doc(db, "users", uid));
                notify("Accesso revocato.");
            } catch (e) { notify("Errore: " + e.message); }
        }
    };

    const resetPwd = async (email) => {
        if (!email) return notify("Email non valida");
        if (await ask(`Inviare reset password a ${email}?`)) {
            try { await sendPasswordResetEmail(auth, email); notify("📧 Email inviata!"); } catch (e) { notify("Errore: " + e.message); }
        }
    };

    const openEditModal = (u) => {
        setEditUid(u.uid);
        setEditEmail(u.email);
        setEditAllowedApps(u.allowedApps ?? []);
        setIsEditModalOpen(true);
    };

    const saveEditUser = async () => {
        try {
            await updateDoc(doc(db, "users", editUid), {
                email: editEmail,
                allowedApps: editAllowedApps
            });
            setIsEditModalOpen(false);
        } catch (e) { notify("Errore: " + e.message); }
    };

    return (
        <div className="workspace min-h-screen p-4 md:p-8 flex flex-col items-center overflow-y-auto">
            <Topbar />

            <div className="w-full max-w-6xl space-y-8">

                <div className="admin-summary">
                    <Heading page icon="admin">Amministrazione</Heading>
                    <Metric label="Richieste" value={pendingCount} />
                    <Metric label={directoryEnabled ? "Iscritti" : "Utenti Firestore"} value={(directoryEnabled ? accounts : profiles)?.length ?? "—"} />
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                    {/* Add User Form */}
                    <div className="lg:col-span-1">
                        <div className="bento-card p-6 shadow-2xl h-fit border-l-4 border-l-white/20 bg-cardDark">
                            <Heading icon="plus">Nuovo utente</Heading>
                            <form onSubmit={handleCreateUser} className="space-y-4">
                                <div className="space-y-1">
                                    <label className="input-label">Email</label>
                                    <input type="email" value={newEmail} onChange={e => setNewEmail(e.target.value)} placeholder="email@esempio.com" required className="input-field" />
                                </div>
                                <div className="space-y-1">
                                    <label className="input-label">Password</label>
                                    <input type="password" autoComplete="new-password" value={newPassword} onChange={e => setNewPassword(e.target.value)} placeholder="Minimo 6 caratteri" required className="input-field" />
                                </div>
                                <div className={`text-xs text-center min-h-[20px] font-bold ${statusMsg.type}`}>{statusMsg.text}</div>
                                <button type="submit" disabled={isSubmitting} className="w-full btn-primary text-black bg-white hover:bg-gray-200 mt-2 disabled:opacity-50">
                                    {isSubmitting ? 'Creazione...' : 'Crea Account'}
                                </button>
                            </form>
                        </div>
                    </div>

                    <div className="lg:col-span-2 flex flex-col gap-5">

                        {/* Requests List */}
                        {requests.length > 0 && (
                            <div className="bento-card p-6 border-l-4 border-l-yellow-500/50 bg-cardDark">
                                <Heading icon="mail">Richieste in sospeso</Heading>
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left text-sm text-textMuted">
                                        <thead className="text-xs uppercase bg-white/5 text-white">
                                            <tr>
                                                <th className="px-4 py-3 rounded-l-lg">Email</th>
                                                <th className="px-4 py-3">Motivazione</th>
                                                <th className="px-4 py-3 rounded-r-lg text-right">Azioni</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-white/5">
                                            {requests.map(req => (
                                                <tr key={req.id} className="hover:bg-white/5">
                                                    <td className="px-4 py-3 font-bold text-white">{req.email}</td>
                                                    <td className="px-4 py-3 text-xs text-textMuted italic">"{req.reason}"</td>
                                                    <td className="px-4 py-3 text-right flex justify-end gap-2">
                                                        <button onClick={() => approveRequest(req)} className="bg-green-500/10 hover:bg-green-500/20 text-green-500 text-xs font-bold px-3 py-1.5 rounded-lg border border-green-500/20 transition-all">Approva ✅</button>
                                                        <button onClick={() => rejectRequest(req.id)} className="bg-red-500/10 hover:bg-red-500/20 text-red-400 text-xs font-bold px-3 py-1.5 rounded-lg border border-red-500/20 transition-all">Rifiuta ❌</button>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        )}

                        {/* Users List */}
                        <div className="bento-card p-6 bg-cardDark">
                            <div className="widget-row">
                                <Heading icon="profile">Utenti</Heading>
                                <div className="widget-actions"><button disabled={loading} onClick={reload}>Aggiorna</button></div>
                            </div>
                            {!directoryEnabled && <p className="text-sm text-textMuted mb-3">Solo utenti presenti in Firestore. Gli account registrati esclusivamente in Authentication non sono inclusi.</p>}
                            {loading && <p role="status">Caricamento iscritti…</p>}
                            {directoryError && <p role="alert">{directoryError} Elenco parziale.</p>}
                            {profileError && <p role="alert">{profileError}</p>}
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-sm text-textMuted">
                                    <thead className="text-xs uppercase bg-white/5 text-white">
                                        <tr>
                                            <th className="px-4 py-3 rounded-l-lg">Email</th>
                                            <th className="px-4 py-3">UID</th>
                                            <th className="px-4 py-3 rounded-r-lg text-right">Azioni</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-white/5">
                                        {users.length === 0 ? <tr><td colSpan="3" className="text-center py-4">{(!directoryEnabled || accounts) && profiles && !profileError ? 'Nessun utente.' : 'In attesa dei dati'}</td></tr> : users.map(u => {
                                            const isMe = u.uid === ADMIN_UID;
                                            const resetEmail = directoryEnabled ? u.authEmail : u.email;
                                            return (
                                                <tr key={u.uid} className="hover:bg-white/5 transition-colors">
                                                    <td className="px-4 py-3 font-medium text-white">{u.email || 'Email non disponibile'} {isMe && <span className="text-[10px] bg-white/10 px-1 rounded ml-1">TU</span>}
                                                        {u.authEmail && u.email !== u.authEmail && <small className="block">Login · {u.authEmail}</small>}
                                                        <small className="block text-textMuted">{u.status}</small>
                                                    </td>
                                                    <td className="px-4 py-3 text-xs font-mono text-textMuted truncate max-w-[100px]" title={u.uid}>{u.uid}</td>
                                                    <td className="px-4 py-3 text-right flex justify-end gap-2">
                                                        {resetEmail && <button onClick={() => resetPwd(resetEmail)} className="p-1.5 rounded hover:bg-white/10 text-textMuted hover:text-white" title="Reset Password">🔑</button>}
                                                        {u.hasDocument && <button onClick={() => openEditModal(u)} className="p-1.5 rounded hover:bg-white/10 text-textMuted hover:text-white" title="Modifica">✏️</button>}
                                                        {u.hasDocument && !isMe && <button onClick={() => deleteUser(u.uid)} className="p-1.5 rounded hover:bg-red-500/20 text-red-500" title="Revoca accesso">🗑️</button>}
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Edit Modal */}
            {isEditModalOpen && (
                <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-[100] p-4">
                    <div className="bg-cardDark w-full max-w-sm rounded-2xl border border-white/10 shadow-2xl p-6">
                        <h3 className="text-lg font-bold text-white mb-4">Modifica Utente</h3>
                        <div className="space-y-4">
                            <div>
                                <label className="input-label">Email (Database)</label>
                                <input type="email" value={editEmail} onChange={e => setEditEmail(e.target.value)} className="input-field" />
                                <p className="text-[10px] text-textMuted mt-1">Nota: Modifica solo l'email visualizzata nel DB.</p>
                            </div>

                            <div>
                                <label className="input-label mb-2 block">Applicazioni Abilitate</label>
                                <div className="space-y-2 max-h-[200px] overflow-y-auto custom-scrollbar">
                                    {AVAILABLE_APPS.map(app => (
                                        <label key={app.id} className="flex items-center gap-2 cursor-pointer p-2 rounded hover:bg-white/5 border border-transparent hover:border-white/10 transition-all select-none">
                                            <input
                                                type="checkbox"
                                                checked={editAllowedApps.includes(app.id)}
                                                onChange={(e) => {
                                                    if (e.target.checked) {
                                                        setEditAllowedApps(prev => [...prev, app.id]);
                                                    } else {
                                                        setEditAllowedApps(prev => prev.filter(id => id !== app.id));
                                                    }
                                                }}
                                                className="accent-white w-4 h-4"
                                            />
                                            <span className="text-xl">{app.icon}</span>
                                            <span className="text-sm text-white font-medium">{app.name}</span>
                                        </label>
                                    ))}
                                </div>
                            </div>
                            <div className="flex gap-2 pt-2">
                                <button onClick={() => setIsEditModalOpen(false)} className="flex-1 btn-secondary text-xs">Annulla</button>
                                <button onClick={saveEditUser} className="flex-1 btn-primary text-black bg-white hover:bg-gray-200 text-xs">Salva</button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
