import Preferences from '../Preferences';
import { Heading } from '../Widgets';
import { Topbar } from '../Brand';
import React, { useState } from 'react';

import { updateEmail, updatePassword } from 'firebase/auth';
import { doc, setDoc } from 'firebase/firestore';
import { db } from '../firebase';

export default function ProfilePage({ user, userData, allowedApps }) {

    const [name, setName] = useState(userData.name ?? '');
    const [dob, setDob] = useState(userData.dateOfBirth ?? '');
    const [email, setEmail] = useState(user.email ?? '');
    const [password, setPassword] = useState('');

    const [isSaving, setIsSaving] = useState(false);
    const [statusMsg, setStatusMsg] = useState({ text: '', type: '' });

    const handleSave = async event => {
        event.preventDefault();
        if (isSaving) return;
        const section = event.currentTarget.name;
        if (section === 'email' && email === user.email) return;
        setIsSaving(true);
        setStatusMsg({ text: 'Salvataggio in corso...', type: 'text-textMuted' });
        try {
            if (section === 'email') await updateEmail(user, email);
            else if (section === 'password') {
                await updatePassword(user, password);
                setPassword('');
            } else {
                await setDoc(doc(db, 'users', user.uid, 'profile', 'main'), {
                    name, dateOfBirth: dob
                }, { merge: true });
            }
            const success = { email: 'Email aggiornata.', password: 'Password aggiornata.', profile: 'Profilo aggiornato.' };
            setStatusMsg({ text: success[section], type: 'text-green-400' });
        } catch (error) {
            const text = error.code === 'auth/requires-recent-login'
                ? 'Accedi di nuovo prima di modificare le credenziali.'
                : 'Salvataggio non riuscito. ' + error.message;
            setStatusMsg({ text, type: 'text-red-400' });
        } finally {
            setIsSaving(false);
        }
    };



    return (
        <div className="workspace min-h-screen p-4 md:p-8 flex flex-col items-center justify-center transition-opacity duration-300" data-app="profile">
            
            <Topbar />

            <div className="w-full max-w-xl">
                <Heading page icon="profile">Profilo</Heading>
                <div className="bento-card mt-5">
                    <form name="profile" onSubmit={handleSave} className="space-y-4">
                        <Heading icon="profile">Dati personali</Heading>
                        
                        <div className="space-y-1">
                            <label htmlFor="profile-text" className="input-label">Nome Completo</label>
                            <input
                                id="profile-text" type="text" maxLength={150}
                                placeholder="Mario Rossi"
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                className="input-field"
                            />
                        </div>

                        <div className="space-y-1 w-full max-w-full">
                            <label htmlFor="profile-date" className="input-label">Data di Nascita</label>
                            <input
                                id="profile-date" type="date"
                                value={dob}
                                onChange={(e) => setDob(e.target.value)}
                                className="input-field appearance-none min-w-0 w-full"
                            />
                        </div>

                        <button className="btn-primary w-full" disabled={isSaving}>Salva dati personali</button>
                    </form>
                    <hr className="border-white/10 my-4" />
                    <Heading icon="admin">Credenziali di accesso</Heading>
                    <form name="email" onSubmit={handleSave} className="space-y-4">

                        <div className="space-y-1">
                            <label htmlFor="profile-email" className="input-label">Email di Accesso</label>
                            <input
                                id="profile-email" type="email"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                required
                                className="input-field"
                            />
                        </div>

                        <button className="btn-primary w-full" disabled={isSaving || email === user.email}>Aggiorna email</button>
                    </form>
                    <form name="password" onSubmit={handleSave} className="space-y-4 mt-4">
                        <div className="space-y-1">
                            <label htmlFor="profile-password" className="input-label">Nuova Password</label>
                            <input
                                id="profile-password" type="password"
                                required autoComplete="new-password"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                minLength={6}
                                className="input-field"
                            />
                        </div>

                        <button className="btn-primary w-full" disabled={isSaving || !password}>Aggiorna password</button>
                    </form>
                    <div role="status" className={'text-xs text-center min-h-[20px] font-bold mt-4 ' + statusMsg.type}>
                        {statusMsg.text}
                    </div>
                </div>
                <Preferences user={user} allowedApps={allowedApps} onRestore={profile => {
                    setName(profile.name);
                    setDob(profile.dateOfBirth);
                    setStatusMsg({ text: '', type: '' });
                }} />

            </div>
        </div>
    );
}
