import { grantedApps } from './access';
import { accountArchive, selectedSections, widgetData } from './archive';
import { doc, getDocFromServer } from 'firebase/firestore';
import { auth, db } from './firebase';
import { currentTheme } from './theme';
import { hasPush } from './push';

export async function exportAccount(user, selected) {
    const read = async (...path) => (await getDocFromServer(doc(db, 'users', user.uid, ...path))).data() ?? null;
    const account = await read();
    if (!account) throw new Error('Account non disponibile');
    const sections = selectedSections(selected, grantedApps(account));
    const data = Object.fromEntries(await Promise.all(sections.map(async ({ key }) => {
        const value = await read(key, 'main');
        if (key === 'university' && !value?.uniData) {
            return [key, { uniData: { exams: [], subjects: [], deadlines: [], schedule: [] } }];
        }
        if (key === 'loveTracker' && !value?.data) return [key, { data: {} }];
        return [key, value];
    })));
    if (auth.currentUser?.uid !== user.uid) throw new Error('Sessione cambiata');
    const archive = accountArchive(user, account, data, { theme: currentTheme(), reminders: hasPush(user.uid) });
    const single = sections.length === 1 && sections[0].id !== 'profile';
    const payload = single ? widgetData(archive, sections[0].key) : archive;
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'divanexus-' + sections.map(item => item.id).join('-') + '-' + archive.exportedAt.slice(0, 10) + '.json';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 60000);
}
