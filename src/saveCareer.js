import { doc, runTransaction, deleteField } from 'firebase/firestore';
import { publicCareer } from './career.js';

export async function saveCareer(db, uid, newData, revision, nextToken) {
    const ref = doc(db, 'users', uid, 'university', 'main');
    const shared = id => doc(db, 'publicCareers', id);
    const owner = id => doc(db, 'careerOwners', id);
    await runTransaction(db, async tx => {
        const current = (await tx.get(ref)).data();
        const token = current?.shareToken;
        if ((current?.revision ?? 0) !== revision) throw new Error('Conflict');
        tx.set(ref, {
            uniData: newData, revision: revision + 1, shareToken: nextToken,
            isUniPublic: false, userName: deleteField()
        }, { mergeFields: ['uniData', 'revision', 'shareToken', 'isUniPublic', 'userName'] });
        if (token && token !== nextToken) {
            tx.delete(shared(token));
            tx.delete(owner(token));
        }
        if (nextToken && token !== nextToken) tx.set(owner(nextToken), { uid });
        if (nextToken) tx.set(shared(nextToken), publicCareer(newData));
    });
}
