import { doc, runTransaction, deleteField } from 'firebase/firestore';
import { publicCareer } from './career.js';

export async function saveCareer(db, uid, newData, revision, nextToken, confirmedName) {
    const ref = doc(db, 'users', uid, 'university', 'main');
    await runTransaction(db, async tx => {
        const current = (await tx.get(ref)).data();
        writeCareer(tx, db, ref, current, newData, revision, nextToken, confirmedName);
    });
}

export function writeCareer(tx, db, ref, current, newData, revision, nextToken, confirmedName) {
    const uid = ref.parent.parent.id;
    const shared = id => doc(db, 'publicCareers', id);
    const owner = id => doc(db, 'careerOwners', id);
    const token = current?.shareToken;
    if ((current?.revision ?? 0) !== revision) throw new Error('Conflict');
    const sharedBy = nextToken ? (confirmedName ?? current?.sharedBy ?? '') : '';
    if (nextToken && nextToken !== token && !sharedBy.trim()) throw new Error('Nome mancante');
    tx.set(ref, {
        sharedBy: sharedBy || deleteField(),
        uniData: newData, revision: revision + 1, shareToken: nextToken,
        isUniPublic: false, userName: deleteField()
    }, { mergeFields: ['uniData', 'revision', 'shareToken', 'isUniPublic', 'userName', 'sharedBy'] });
    if (token && token !== nextToken) {
        tx.delete(shared(token));
        tx.delete(owner(token));
    }
    if (nextToken && token !== nextToken) tx.set(owner(nextToken), { uid });
    if (nextToken) tx.set(shared(nextToken), publicCareer(newData, sharedBy));
}
