const system = window.matchMedia('(prefers-color-scheme: dark)');
const modes = ['auto', 'light', 'dark'];
const key = 'divanexus.theme';
let mode = 'auto';
try {
    const saved = localStorage.getItem(key);
    if (modes.includes(saved)) mode = saved;
} catch { /* Storage is optional. */ }

function apply() {
    const dark = mode === 'auto' ? system.matches : mode === 'dark';
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#0c1928' : '#f4f6fb');
    window.dispatchEvent(new Event('divanexus-theme'));
}
export function changeTheme(value) {
    if (!modes.includes(value)) return;
    mode = value;
    try { localStorage.setItem(key, mode); } catch { /* current tab only */ }
    apply();
}
export const currentTheme = () => mode;
system.addEventListener('change', apply);
window.addEventListener('storage', event => {
    if (event.key === key || event.key === null) {
        mode = modes.includes(event.newValue) ? event.newValue : 'auto';
        apply();
    }
});
apply();
