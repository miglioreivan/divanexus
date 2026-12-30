import { useState, useEffect } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from '../firebase';

export function useAuthGuard() {
    const [session, setSession] = useState({ loading: true });
    useEffect(() => onAuthStateChanged(auth, user => {
        setSession({ user, loading: false });
    }), []);
    return session;
}
