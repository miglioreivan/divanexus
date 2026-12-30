import { Link } from 'react-router-dom';
import { AVAILABLE_APPS, ADMIN_UID } from '../constants';
import { Topbar, Icon } from '../Brand';

function Birthday({ date }) {
    const dob = new Date(date + 'T00:00:00Z');
    const now = new Date();
    const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
    if (!Number.isFinite(+dob) || dob > today) return null;
    const birthday = year => Date.UTC(year, dob.getUTCMonth(), dob.getUTCDate());
    const year = now.getFullYear() - Number(today < birthday(now.getFullYear()));
    const progress = (today - birthday(year)) / (birthday(year + 1) - birthday(year));
    const days = (today - dob) / 86400000;
    return <div className="age">
        <span>{year - dob.getUTCFullYear()} anni · {days.toLocaleString('it-IT')} giorni di vita</span>
        <progress value={progress} max="1" aria-label="Anno di vita trascorso" />
        <span>{Math.floor(progress * 100)}%</span>
    </div>;
}

export default function AppPage({ user, allowedApps, userData }) {
    const apps = AVAILABLE_APPS.filter(app => allowedApps.includes(app.id));
    if (user.uid === ADMIN_UID) apps.push({ id: 'admin', name: 'Amministrazione', path: '/admin', description: 'Utenti e richieste di accesso' });
    const firstName = userData?.name?.trim().split(/\s+/)[0];
    return <main className="workspace dashboard">
        <Topbar home />
        <section className="today">
            <p>{new Date().toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
            <h1>{firstName ? 'Ciao, ' + firstName : 'Ciao'}<span>.</span></h1>
            {userData?.dateOfBirth && <Birthday date={userData.dateOfBirth} />}
        </section>
        <h2>Le tue app</h2>
        <div className="app-list">
            {apps.map(app => <Link key={app.id} to={app.path} className={'tile ' + app.id}>
                <span className="widget-icon"><Icon name={app.id} /></span>
                <div><h3>{app.name}</h3><p>{app.description}</p></div>
                <Icon name="arrow" />
            </Link>)}
        </div>
        {!apps.length && <p>Nessuna app abilitata. Contatta l’amministratore.</p>}
    </main>;
}