import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// `npm run build`        -> sitio de demostración (dist/)
// `npm run build:embed`  -> un único archivo lomita.js para pegar en la página del municipio
export default defineConfig(({ mode }) => {
  const embed = mode === 'embed'
  return {
    plugins: [react()],
    define: embed ? { 'process.env.NODE_ENV': JSON.stringify('production') } : {},
    build: embed
      ? {
          outDir: 'dist-embed',
          emptyOutDir: true,
          assetsInlineLimit: 400000,
          cssCodeSplit: false,
          lib: { entry: 'src/embed.jsx', name: 'LomitaWidget', formats: ['iife'], fileName: () => 'lomita.js' },
        }
      : {},
    test: { environment: 'node', include: ['tests/**/*.test.js'] },
  }
})
