import { useState, useEffect } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase';

// The parent is keyed by UID. Never authorize from a cached or pending write.
export function useUserData(uid, profile = false) {
    const [state, setState] = useState({ loading: true });
    useEffect(() => {
        const ref = profile ? doc(db, 'users', uid, 'profile', 'main') : doc(db, 'users', uid);
        const fail = () => setState({ error: true });
        const timer = setTimeout(fail, 10000);
        const stop = onSnapshot(ref, { includeMetadataChanges: true }, snap => {
            if (snap.metadata.hasPendingWrites) return;
            if (snap.metadata.fromCache) {
                setState(previous => previous.loading ? previous : { error: true });
                return;
            }
            clearTimeout(timer);
            setState({ data: snap.data() });
        }, fail);
        return () => {
            clearTimeout(timer);
            stop();
        };
    }, [uid, profile]);
    return state;
}
