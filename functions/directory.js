// Same single administrator as firestore.rules. Never trust a client-supplied role.
export const directoryAdmin = 'vdeS2SIosTWqeauP0PaZIllEG1f2';

export async function directoryPage(request, auth, HttpsError) {
    if (request.auth?.uid !== directoryAdmin) {
        throw new HttpsError('permission-denied', 'Accesso riservato.');
    }
    const token = request.data?.pageToken;
    if (token != null && (typeof token !== 'string' || !token || token.length > 4096)) {
        throw new HttpsError('invalid-argument', 'Pagina non valida.');
    }
    const result = await auth.listUsers(500, token ?? undefined);
    return {
        users: result.users.map(({ uid, email, disabled }) => ({ uid, email: email ?? '', disabled })),
        pageToken: result.pageToken ?? null
    };
}
