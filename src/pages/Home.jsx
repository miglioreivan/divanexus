import { notify } from '../feedback';
import { Install, Icon, Wordmark } from '../Brand';
import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { sendPasswordResetEmail, signInWithEmailAndPassword } from 'firebase/auth';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '../firebase';
import { useAuthGuard } from '../hooks/useAuthGuard';

export default function Home() {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const request = useRef(null);
    const [visible, setVisible] = useState(false);

    // Request Modal State
    const [reqEmail, setReqEmail] = useState('');
    const [reqReason, setReqReason] = useState('');
    const [isReqSubmitting, setIsReqSubmitting] = useState(false);

    const navigate = useNavigate();
    const cardRef = useRef(null);

    const { user } = useAuthGuard();

    useEffect(() => {
        if (user) navigate('/app', { replace: true });
    }, [user, navigate]);

    const resetPassword = async () => {
        if (!email.trim()) return setError("Inserisci la tua email.");
        setIsSubmitting(true);
        try {
            await sendPasswordResetEmail(auth, email.trim());
        } catch (err) {
            if (err.code !== 'auth/user-not-found') {
                setError('Invio non riuscito. Controlla la mail e riprova.');
                return;
            }
        } finally {
            setIsSubmitting(false);
        }
        setError('');
        notify('Se esiste un account associato, riceverai una mail per reimpostare la password.');
    };

    const handleLogin = async (e) => {
        e.preventDefault();
        if (!email || !password) return;

        setError('');
        setIsSubmitting(true);

        try {
            await signInWithEmailAndPassword(auth, email, password);
            // Navigation handled by onAuthStateChanged
        } catch (err) {
            setIsSubmitting(false);

            if (err.code === 'auth/invalid-credential' || err.code === 'auth/user-not-found' || err.code === 'auth/wrong-password') {
                setError("Email o password errati.");
            } else if (err.code === 'auth/too-many-requests') {
                setError("Troppi tentativi. Riprova più tardi.");
            } else {
                setError("Errore di accesso: " + err.code);
            }

            // Shake animation
            if (cardRef.current) {
                cardRef.current.animate([
                    { transform: 'translateX(0)' }, { transform: 'translateX(-5px)' }, { transform: 'translateX(5px)' }, { transform: 'translateX(0)' }
                ], { duration: 300 });
            }
        }
    };

    const handleRequestSubmit = async (e) => {
        e.preventDefault();
        setIsReqSubmitting(true);

        try {
            await addDoc(collection(db, "registration_requests"), {
                email: reqEmail,
                reason: reqReason,
                status: 'pending',
                timestamp: serverTimestamp()
            });

            request.current.close();
            notify("Richiesta inviata! L'amministratore valuterà la tua richiesta.");
            setReqEmail('');
            setReqReason('');
        } catch {
            notify("Errore nell'invio della richiesta.");
        } finally {
            setIsReqSubmitting(false);
        }
    };


    return (
        <main className="welcome">
            <section className="vista" aria-label="Riviera del Conero al tramonto">
                <Wordmark />
                <div className="location"><span>43°37′ N &nbsp; 13°31′ E</span> Ancona, Italia</div>
            </section>
            <section className="entry">
                <Install />
                <div className="entry-inner" ref={cardRef}>
                    <h1>Bentornato<span>.</span></h1>
                    <p>Accedi al tuo spazio personale.</p>
                    <form id="loginForm" onSubmit={handleLogin}>
                        <label htmlFor="email">Email</label>
                        <input type="email" id="email" placeholder="nome@esempio.com" required autoComplete="email"
                            value={email} onChange={e => setEmail(e.target.value)} />
                        <div className="password-label">
                            <label htmlFor="password">Password</label>
                            <button type="button" onClick={resetPassword} disabled={isSubmitting}>Password dimenticata?</button>
                        </div>
                        <div className="password-field">
                            <input type={visible ? 'text' : 'password'} id="password" placeholder="••••••••" required
                                autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} />
                            <button type="button" onClick={() => setVisible(!visible)} aria-label={visible ? 'Nascondi password' : 'Mostra password'}>
                                <Icon name={visible ? 'hide' : 'eye'} />
                            </button>
                        </div>
                        <div role="alert">{error}</div>
                        <button className="primary" type="submit" disabled={isSubmitting}>
                            {isSubmitting ? 'Accesso in corso…' : 'Accedi'} <Icon name="arrow" />
                        </button>
                    </form>
                    <div className="signup">Non hai un account? <button onClick={() => request.current.showModal()}>Richiedi accesso</button></div>
                </div>
            </section>
            <dialog ref={request} className="panel" aria-labelledby="request-title">
                <h2 id="request-title">Richiedi accesso</h2>
                <p>L’amministratore riceverà la tua email e la motivazione.</p>
                <form onSubmit={handleRequestSubmit}>
                    <label htmlFor="reqEmail">Email</label>
                    <input type="email" id="reqEmail" maxLength={254} required autoComplete="email" value={reqEmail} onChange={e => setReqEmail(e.target.value)} />
                    <label htmlFor="reqReason">Motivazione</label>
                    <textarea id="reqReason" maxLength={500} required rows="3" value={reqReason} onChange={e => setReqReason(e.target.value)} />
                    <button className="primary" disabled={isReqSubmitting}>{isReqSubmitting ? 'Invio…' : 'Invia richiesta'}</button>
                    <button className="cancel" type="button" onClick={() => request.current.close()}>Annulla</button>
                </form>
            </dialog>
        </main>
    );
}
