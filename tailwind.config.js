/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        bgApp: '#0c1928',    /* Zinc-950 */
        cardDark: '#142638', /* Zinc-900 */
        accent: 'var(--color-accent)',
        accentHover: 'var(--color-accent-hover)',
        textMain: '#f4f4f5', /* Zinc-100 */
        textMuted: '#b0bfd0', /* Zinc-400 */
        danger: '#ef4444',
        success: '#10b981'
      },
      fontFamily: { sans: ['Inter', 'system-ui', 'sans-serif'] }
    },
  },
  plugins: [],
}
