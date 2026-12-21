import { defineConfig, loadEnv } from 'vite'
import tailwindcss from '@tailwindcss/vite'

function vercelApiDevPlugin() {
  return {
    name: 'vercel-api-dev',
    configureServer(server) {
      server.middlewares.use('/api/background', async (req, res) => {
        const { default: handler } = await import('./api/background.js')
        const url = new URL(req.url || '/', 'http://localhost')
        req.query = Object.fromEntries(url.searchParams.entries())

        res.status = (code) => {
          res.statusCode = code
          return res
        }
        res.json = (body) => {
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify(body))
        }

        await handler(req, res)
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  if (env.UNSPLASH_KEY) {
    process.env.UNSPLASH_KEY = env.UNSPLASH_KEY
  }

  return {
    plugins: [tailwindcss(), vercelApiDevPlugin()],
  }
})
