import { useRef, useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { logout } from './logout';


const paths = {
    close: 'M6 6l12 12M6 18 18 6',
    search: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6',
    edit: 'M4 16 17 3l4 4L8 20l-5 1zM14 6l4 4',
    trash: 'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7',
    down: 'M5 9l7 7 7-7',
    up: 'M5 15l7-7 7 7',
    chart: 'M4 20V10m8 10V4m8 16v-7',
    calendar: 'M4 5h16v16H4zM8 3v4m8-4v4M4 10h16m-12 5h1m4 0h2',
    book: 'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
    archive: 'M3 4h18v5H3zM5 9v11h14V9m-9 4h4',
    upload: 'M12 15V3m-5 5 5-5 5 5M4 15v5h16v-5',
    share: 'M9 8V5h11v15H9v-4M2 12h13m-4-4 4 4-4 4',
    clock: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M12 6v6l4 2',
    plus: 'M12 5v14M5 12h14',
    mail: 'M2 5h20v14H2zM2 6l10 8L22 6',
    arrow: 'M4 12h16m-7-7 7 7-7 7',
    back: 'M20 12H4m7 7-7-7 7-7',
    exit: 'M10 4H4v16h6m-1-8h12m-5-5 5 5-5 5',
    install: 'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
    lovetracker: 'M12 21 3.8 12.5C-1 6 7 0 12 6.7 17 0 25 6 20.2 12.5Z',
    university: 'M2 9l10-5 10 5-10 5zM6 11v6q6 5 12 0v-6m4-2v7',
    profile: 'M4 21a8 7 0 0 1 16 0M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
    shieldOff: 'M3 3l18 18M8 4l4-2 8 3v6q0 2-.8 4M4 5v6q0 7 8 11 3-1.6 5-4',
    admin: 'M12 2 4 5v6q0 7 8 11 8-4 8-11V5zM8 12l3 3 5-6',
    eye: 'M2 12Q12 -3 22 12 12 27 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
    hide: 'M3 3l18 18M2 12Q12 -3 22 12 12 27 2 12Z',
};

export function Icon({ name }) {
    return <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor"
        strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={paths[name]} />
    </svg>;
}

export function Wordmark() {
    return <span className="wordmark"><img src={import.meta.env.BASE_URL + "divanexus.svg"} alt="" width="42" height="42" />divanexus</span>;
}

let installEvent;
window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    installEvent = event;
});

export function Install() {
    const dialog = useRef(null);
    const [installed, setInstalled] = useState(() => navigator.standalone || matchMedia('(display-mode: standalone)').matches);
    useEffect(() => {
        const done = () => setInstalled(true);
        window.addEventListener('appinstalled', done);
        return () => window.removeEventListener('appinstalled', done);
    }, []);
    if (installed) return null;
    async function install() {
        if (installEvent) {
            const prompt = installEvent;
            installEvent = null;
            try {
                await prompt.prompt();
                if ((await prompt.userChoice).outcome === 'accepted') setInstalled(true);
                return;
            } catch { /* Show manual instructions below. */ }
        }
        dialog.current.showModal();
    }
    return <>
        <button className="install" onClick={install}><Icon name="install" />Installa</button>
        <dialog ref={dialog} className="panel" aria-labelledby="install-title">
            <h2 id="install-title">Installa divanexus</h2>
            <p><b>iPhone e iPad</b><br/>Apri in Safari, tocca Condividi e scegli “Aggiungi alla schermata Home”.</p>
            <p><b>Android e computer</b><br/>Apri il menu del browser e scegli “Installa app” o “Aggiungi a schermata Home”, se disponibile.</p>
            <button className="primary" onClick={() => dialog.current.close()}>Chiudi</button>
        </dialog>
    </>;
}

export function Topbar({ home = false }) {
    return <header className="topbar">
        <Link to="/app" aria-label="divanexus home"><Wordmark /></Link>
        <nav>{home ? <Install /> : <Link to="/app"><Icon name="back" />Home</Link>}
            <button onClick={logout}><Icon name="exit" />Esci</button>
        </nav>
    </header>;
}