export function grantedApps(account) {
    const ids = account?.allowedApps;
    if (!Array.isArray(ids)) return [];
    return ['profile', 'university', 'lovetracker'].filter(id => ids.includes(id));
}
