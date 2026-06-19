/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Warm paper background — a notebook, not an app chrome.
        paper: '#F6F1E7',
        surface: '#FFFFFF',
        // Warm near-black ink for text. High contrast in daylight.
        ink: '#211C16',
        muted: '#7A7064',
        line: '#E7DECE',
        // Entrada (money in) = jade green. Salida (money out) = clay red.
        entrada: '#157A50',
        'entrada-soft': '#E4F2E9',
        salida: '#C0432B',
        'salida-soft': '#F8E6E0',
        // Primary action — deep, calm forest. Distinct from entrada green.
        accent: '#14564B',
        'accent-ink': '#0C3A33',
      },
      fontFamily: {
        // System stack — fast, no web-font flash, legible at arm's length.
        sans: [
          'ui-rounded',
          '"SF Pro Rounded"',
          '"Segoe UI"',
          'Roboto',
          'system-ui',
          '-apple-system',
          'sans-serif',
        ],
      },
      borderRadius: {
        xl2: '1.25rem',
      },
      boxShadow: {
        card: '0 1px 2px rgba(33,28,22,0.04), 0 8px 24px -12px rgba(33,28,22,0.18)',
        lift: '0 8px 30px -8px rgba(20,86,75,0.35)',
      },
    },
  },
  plugins: [],
}
