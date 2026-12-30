import { useEffect } from 'react';
import { activatePush, hasPush, pushStatus } from './push';
import { notify } from './feedback';
import { BrowserRouter, Routes, Route, Navigate, Link, useLocation } from 'react-router-dom';
import { logout } from './logout';

import { ADMIN_UID } from './constants';
import { grantedApps } from './access';
import { useAuthGuard } from './hooks/useAuthGuard';
import { useUserData } from './hooks/useUserData';
import Home from './pages/Home';
import AppPage from './pages/AppPage';
import LoveTracker from './pages/LoveTracker';
import University from './pages/University';
import SharedCareer from './pages/SharedCareer';
import AdminPage from './pages/AdminPage';
import ProfilePage from './pages/ProfilePage';

function Wait({ error }) {
    return <main className="p-8 text-center" role="status">
        {error ? <>Verifica non riuscita. <button onClick={() => location.reload()}>Riprova</button>
            <button className="ml-4" onClick={logout}>Esci</button></> : 'Caricamento...'}
    </main>;
}

function WithProfile({ user, account, page, allowedApps }) {
    const Page = page;
    const profile = useUserData(user.uid, true);
    if (profile.loading || profile.error) return <Wait error={profile.error} />;
    return <Page user={user} allowedApps={allowedApps} userData={profile.data ?? account ?? {}} />;
}

function Authorized({ user, id, page: Page }) {
    const account = useUserData(user.uid);
    const university = grantedApps(account.data).includes('university');
    useEffect(() => {
        if (!id && university && !pushStatus() && hasPush(user.uid)) {
            activatePush(user.uid).catch(() => notify('Aggiornamento dei promemoria non riuscito.'));
        }
    }, [id, university, user.uid]);
    if (account.loading || account.error) return <Wait error={account.error} />;
    const allowedApps = grantedApps(account.data);
    if (id && !allowedApps.includes(id)) return <Navigate to="/app" replace />;
    if ((!id || id === 'profile') && allowedApps.includes('profile')) {
        return <WithProfile user={user} account={account.data} page={Page} allowedApps={allowedApps} />;
    }
    return <Page user={user} allowedApps={allowedApps} />;
}

function PrivatePage(props) {
    const { user, loading } = useAuthGuard();
    if (loading) return <Wait />;
    if (!user) return <Navigate to="/" replace />;
    if (props.id === 'admin') {
        return user.uid === ADMIN_UID ? <AdminPage /> : <Navigate to="/app" replace />;
    }
    return <Authorized key={user.uid} user={user} {...props} />;
}

function CareerRoute() {
    const { hash, search } = useLocation();
    if (hash.startsWith('#share=') || new URLSearchParams(search).has('shared')) {
        return <SharedCareer key={hash} link={hash.slice(7)} />;
    }
    return <PrivatePage id="university" page={University} />;
}

export default function App() {
    return <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, "") || "/"}><Routes>
        <Route path="/" element={<Home />} />
        <Route path="/app" element={<PrivatePage page={AppPage} />} />
        <Route path="/love-tracker" element={<PrivatePage id="lovetracker" page={LoveTracker} />} />
        <Route path="/university" element={<CareerRoute />} />
        <Route path="/admin" element={<PrivatePage id="admin" />} />
        <Route path="/profile" element={<PrivatePage id="profile" page={ProfilePage} />} />
        <Route path="*" element={<Navigate to="/" replace />} />
    </Routes></BrowserRouter>;
}
