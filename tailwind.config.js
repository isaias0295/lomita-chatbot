/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        lomas: {
          navy: '#0F2A7D',
          ink: '#0B1B4D',
          blue: '#1E6FD0',
          sky: '#CFE6FB',
          mist: '#F2F7FD',
          pink: '#E5407F',
        },
      },
      fontFamily: {
        display: ['"Baloo 2"', 'ui-rounded', 'system-ui', 'sans-serif'],
        body: ['"Atkinson Hyperlegible"', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
      },
      keyframes: {
        pop: { '0%': { opacity: 0, transform: 'translateY(12px) scale(.97)' }, '100%': { opacity: 1, transform: 'none' } },
        dot: { '0%,80%,100%': { opacity: 0.25 }, '40%': { opacity: 1 } },
      },
      animation: { pop: 'pop .18s ease-out both', dot: 'dot 1.2s infinite ease-in-out' },
    },
  },
}
