import { doc, runTransaction, serverTimestamp } from 'firebase/firestore';
import { auth, db } from './firebase';
import { writeCareer } from './saveCareer';
import { selectedSections } from './archive';
import { grantedApps } from './access';
import { changeTheme } from './theme';

export async function restoreBackup(user, backup, ids) {
    const root = doc(db, 'users', user.uid);
    await runTransaction(db, async tx => {
        if (auth.currentUser?.uid !== user.uid) throw new Error('Sessione cambiata');
        const account = (await tx.get(root)).data();
        const sections = selectedSections(ids, grantedApps(account));
        const snapshots = await Promise.all(sections.map(({ key }) => tx.get(doc(root, key, 'main'))));
        for (const snapshot of snapshots) {
            const ref = snapshot.ref;
            const key = ref.parent.id;
            const value = backup[key];
            const current = snapshot.data();
            const revision = current?.revision ?? 0;
            if (key === 'profile') {
                if (value) tx.set(ref, value, { merge: true });
            } else if (key === 'university') {
                writeCareer(tx, db, ref, current, value, revision, current?.shareToken ?? '');
            } else if (key === 'loveTracker') {
                tx.set(ref, {
                    data: { ...current?.data, ...value },
                    revision: revision + 1,
                    lastUpdate: serverTimestamp()
                });
            }
        }
    });
    if (ids.includes('profile') && backup.theme) changeTheme(backup.theme);
}
