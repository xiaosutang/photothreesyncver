module.exports = {
  darkMode: 'class',
  content: [
    './index.html',
    './index.tsx',
    './App.tsx',
    './types.ts',
    './components/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          '-apple-system',
          'BlinkMacSystemFont',
          '"SF Pro Text"',
          'Inter',
          '"PingFang SC"',
          '"Hiragino Sans GB"',
          '"Microsoft YaHei"',
          '"Segoe UI"',
          'sans-serif',
        ],
        serif: ['"Iowan Old Style"', '"Palatino Linotype"', '"Songti SC"', 'Georgia', 'serif'],
        display: [
          '"Reverie Display"',
          '"Bodoni 72"',
          '"Didot"',
          '"Playfair Display"',
          '"Iowan Old Style"',
          '"Songti SC"',
          '"Noto Serif SC"',
          '"STSong"',
          '"SimSun"',
          'Georgia',
          'serif',
        ],
      },
    },
  },
  plugins: [],
};
