import { useSyncExternalStore } from 'react';
import { currentTheme, changeTheme } from './theme';

function subscribe(listener) {
    window.addEventListener('divanexus-theme', listener);
    return () => window.removeEventListener('divanexus-theme', listener);
}

export default function ThemePicker() {
    const mode = useSyncExternalStore(subscribe, currentTheme);
    return <label className="theme-picker">Tema
        <select value={mode} onChange={event => changeTheme(event.target.value)}>
            <option value="auto">Automatico</option>
            <option value="light">Chiaro</option>
            <option value="dark">Scuro</option>
        </select>
    </label>;
}
