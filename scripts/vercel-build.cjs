// Build a single Vercel deployment without the Services beta bundler.
const fs = require('node:fs')
const path = require('node:path')
const root = path.resolve(__dirname, '..')
const out = path.join(root, '.vercel', 'output')
const fn = path.join(out, 'functions', 'api.func')
const backend = path.join(root, 'backend')
fs.rmSync(out, { recursive: true, force: true })
fs.mkdirSync(fn, { recursive: true })
fs.cpSync(path.join(root, 'frontend', 'dist'), path.join(out, 'static'), { recursive: true })
fs.cpSync(path.join(backend, 'dist'), path.join(fn, 'dist'), { recursive: true })
fs.cpSync(path.join(backend, 'node_modules'), path.join(fn, 'node_modules'), {
  recursive: true,
  filter: (file) => path.basename(file) !== '.bin',
})
fs.writeFileSync(path.join(fn, 'package.json'), JSON.stringify({ type: 'commonjs', private: true }))
fs.writeFileSync(path.join(fn, 'index.js'), `const app = require('./dist/index.js').default
module.exports = (req, res) => {
  const url = new URL(req.url, 'http://localhost')
  const route = url.searchParams.get('__partping_path')
  url.searchParams.delete('__partping_path')
  if (route !== null) {
    url.pathname = '/api/' + route
  }
  req.url = url.pathname + url.search
  return app(req, res)
}
`)
fs.writeFileSync(path.join(fn, '.vc-config.json'), JSON.stringify({
  runtime: 'nodejs22.x',
  handler: 'index.js',
  launcherType: 'Nodejs',
  shouldAddHelpers: false,
  maxDuration: 60,
}, null, 2))
fs.writeFileSync(path.join(out, 'config.json'), JSON.stringify({
  version: 3,
  routes: [
    { src: '^/api/(.*)$', dest: '/api?__partping_path=$1' },
    { handle: 'filesystem' },
    { src: '^/.*$', dest: '/index.html' },
  ],
}, null, 2))
console.log('Packaged Vite static assets and Express API with production dependencies.')
