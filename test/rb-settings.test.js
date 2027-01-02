import assert from 'node:assert/strict'
import test from 'node:test'
import { createServer } from 'vite'

test('navigation settings survive reload and reset to runtime defaults', async t => {
  const server = await createServer({
    configFile: false,
    envFile: false,
    server: { middlewareMode: true, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true, include: [] }
  })
  t.after(() => server.close())

  // Use the installed js-cookie converter with a fresh, single-cookie document.
  globalThis.document = { cookie: '' }
  globalThis.window = { ESHOP_CONFIG: { dataMode: 'remote' } }
  t.after(() => {
    delete globalThis.document
    delete globalThis.window
  })

  const cache = await server.ssrLoadModule('/src/common/cache.js')
  document.cookie = '__rb_settings__=%5Bobject%20Object%5D'
  assert.equal(cache.loadRbSettings().dataMode, 'remote')

  const settings = { dataMode: 'local', autoRefresh: false, environment: '测试 & demo' }
  cache.saveRbSettings(settings)
  assert.deepEqual(cache.loadRbSettings(), { ...cache.RB_DEFAULTS, ...settings })

  cache.removeRbSettings()
  assert.deepEqual(cache.loadRbSettings(), cache.RB_DEFAULTS)
})
