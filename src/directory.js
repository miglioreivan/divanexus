import { grantedApps } from './access.js';

export async function loadAccounts(call, cancelled) {
    const accounts = [];
    let pageToken = null;
    do {
        const { data } = await call({ pageToken });
        if (cancelled()) return [];
        accounts.push(...data.users);
        pageToken = data.pageToken;
    } while (pageToken);
    return accounts;
}

export function directoryRows(profiles, accounts, adminUid) {
    const auth = new Map(accounts?.map(user => [user.uid, user]));
    const docs = new Map(profiles?.map(user => [user.uid, user]));
    return [...new Set([...auth.keys(), ...docs.keys()])].map(uid => {
        const account = auth.get(uid);
        const profile = docs.get(uid);
        let status = '';
        if (account?.disabled) status = 'Account disabilitato';
        else if (accounts && !account) status = 'Solo Firestore';
        else if (uid === adminUid) status = 'Amministratore';
        else if (profiles && !profile) status = 'Senza documento di accesso';
        else if (profile) status = grantedApps(profile).length ? 'App abilitate' : 'Nessuna app abilitata';
        return {
            uid, status, hasDocument: !!profile, email: profile?.email || account?.email || '',
            authEmail: account?.email, allowedApps: grantedApps(profile)
        };
    }).sort((a,b) => a.email.localeCompare(b.email, 'it') || a.uid.localeCompare(b.uid));
}
