/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: { sans: ['Tajawal', 'Tahoma', 'system-ui', 'sans-serif'] },
      colors: {
        paper: '#F4F6F3',
        ink: { DEFAULT: '#14231F', soft: '#4B5B56', mute: '#8A9893' },
        line: '#DCE3DE',
        brand: { DEFAULT: '#0F6B4F', dark: '#0A4F3A', soft: '#DDEFE7' },
        amber: { pos: '#E8A317' },
        danger: '#C2410C',
      },
    },
  },
  plugins: [],
}
