import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

/**
 * Vite'ın SPA fallback'i `/decoy/` isteğini kök `index.html`'e (React
 * uygulamasına) düşürüyor. Oyun `public/decoy/index.html` altında; dizin
 * isteğini o dosyaya yönlendir ki karttaki `/decoy/` hem dev'de hem
 * `vite preview`'da gerçek oyunu açsın.
 */
function projectDirectories() {
  const rewrite = (req, res, next) => {
    const [path, query] = (req.url || '').split('?')
    if (['/metropol-omega', '/koncolos', '/decoy'].includes(path)) {
      res.writeHead(308, { Location: path + '/' + (query ? '?' + query : '') })
      res.end()
      return
    }
    if (path === '/decoy/') {
      req.url = '/decoy/index.html' + (query ? '?' + query : '')
    }
    next()
  }
  return {
    name: 'project-directories',
    configureServer(server) {
      server.middlewares.use(rewrite)
    },
    configurePreviewServer(server) {
      server.middlewares.use(rewrite)
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  build: { rolldownOptions: { input: ['index.html', 'metropol-omega/index.html', 'koncolos/index.html'] } },
  plugins: [react(), projectDirectories()],
})
