export const exportSections = [
    { id: 'profile', key: 'profile', label: 'Profilo e account', description: 'Identità, dati personali, permessi e preferenze' },
    { id: 'university', key: 'university', label: 'Università', description: 'Esami, materie, lezioni e scadenze' },
    { id: 'lovetracker', key: 'loveTracker', label: 'Love Tracker', description: 'Diario, partner e note personali' }
];

export function selectedSections(ids, allowed) {
    const sections = exportSections.filter(item => ids.includes(item.id) && allowed.includes(item.id));
    if (!sections.length || sections.length !== ids.length) throw new Error('Selezione non valida');
    return sections;
}

export function widgetData(file, key) {
    if (!file?.version || !file.exportedAt) return file;
    const value = key === 'university' ? file.university?.uniData : file.loveTracker?.data;
    if (!value) throw new Error('Widget assente');
    return value;
}

export function accountArchive(user, account, data, device) {
    const apps = exportSections.map(item => item.key);
    const enabled = Object.keys(data);
    const granted = account.allowedApps ?? enabled.map(key => key.toLowerCase());
    const archive = { version: 2, exportedAt: new Date().toISOString(), sections: enabled };
    if (enabled.includes('loveTracker')) archive.loveTracker = data.loveTracker;
    if (enabled.includes('university')) {
        const { uniData, revision, shareToken, sharedBy } = data.university ?? {};
        archive.university = { uniData, revision };
        archive.shared = Boolean(shareToken);
        if (archive.shared && enabled.includes('profile')) archive.university.sharedBy = sharedBy;
    }
    if (!enabled.includes('profile')) return archive;
    const safeAccount = { ...account };
    for (const key of Object.keys(safeAccount)) {
        if (/password|token|secret|credential|apiKey/i.test(key)) delete safeAccount[key];
    }
    const { uid, email, displayName, emailVerified, phoneNumber, photoURL, metadata, providerData } = user;
    return {
        ...archive,
        identity: { uid, email, displayName, emailVerified, phoneNumber, photoURL,
            creationTime: metadata.creationTime, lastSignInTime: metadata.lastSignInTime, providerData },
        account: safeAccount, profile: data.profile,
        disabledApps: apps.filter(id => !granted.includes(id.toLowerCase())),
        device
    };
}
