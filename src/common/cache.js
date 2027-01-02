import Cookies from 'js-cookie'

const FAVORITE_KEY = '__favorite__'
const FAVORITE_MAX_LEN = 200
const USED_KEY = '__used__'
const USED_MAX_LEN = 200
const RB_SETTINGS_KEY = '__rb_settings__'
const THEME_KEY = '__theme__'

// js-cookie v3 的 get() 不再自动解析 JSON,统一从这里读
function getJSONCookie (key) {
  const raw = Cookies.get(key)
  if (!raw) return null
  try {
    return JSON.parse(raw)
  } catch {
    return null
  }
}

function readLocalJSON (key) {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return null
    return JSON.parse(raw)
  } catch {
    return null
  }
}

function writeLocalJSON (key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // 存储不可用时静默忽略，避免影响页面使用
  }
}

function readLocalValue (key) {
  try { return localStorage.getItem(key) } catch { return null }
}

function writeLocalValue (key, value) {
  try { localStorage.setItem(key, value) } catch { /* 禁用存储时仅保留当前页面的选择 */ }
}

function removeLocalValue (key) {
  try { localStorage.removeItem(key) } catch { /* 浏览器可能禁止访问本地存储 */ }
}

function insertArray (arr, val, compare, maxLen) {
  const index = arr.findIndex(compare)
  if (index === 0) {
    arr.forEach(item => {
      if (item.link === val.link && val.num) item.num += 1
    })
    return
  }
  if (index > 0) arr.splice(index, 1)
  arr.unshift(val)
  if (maxLen && arr.length > maxLen) arr.pop()
}

function deleteFromArray (arr, compare) {
  const index = arr.findIndex(compare)
  if (index > -1) arr.splice(index, 1)
}

function loadListWithMigration (key) {
  const local = readLocalJSON(key)
  if (Array.isArray(local)) return local
  const legacy = getJSONCookie(key)
  if (Array.isArray(legacy)) {
    writeLocalJSON(key, legacy)
    Cookies.remove(key)
    return legacy
  }
  return []
}

export function loadFavorite () {
  return loadListWithMigration(FAVORITE_KEY)
}

export function saveFavorite (url) {
  const urls = loadFavorite()
  insertArray(urls, url, item => item.link === url.link, FAVORITE_MAX_LEN)
  writeLocalJSON(FAVORITE_KEY, urls)
  return urls
}

export function deleteFavorite (url) {
  const urls = loadFavorite()
  deleteFromArray(urls, item => item.link === url.link)
  writeLocalJSON(FAVORITE_KEY, urls)
  return urls
}

export function removeFavorite () {
  removeLocalValue(FAVORITE_KEY)
  Cookies.remove(FAVORITE_KEY)
  return []
}

export function loadUsed () {
  return loadListWithMigration(USED_KEY)
}

export function saveUsed (url) {
  url.num = 1
  const urls = loadUsed()
  insertArray(urls, url, item => item.link === url.link, USED_MAX_LEN)
  writeLocalJSON(USED_KEY, urls)
  return urls
}

export function deleteUsed (url) {
  const urls = loadUsed()
  deleteFromArray(urls, item => item.link === url.link)
  writeLocalJSON(USED_KEY, urls)
  return urls
}

export function removeUsed () {
  removeLocalValue(USED_KEY)
  Cookies.remove(USED_KEY)
  return []
}

// ------- 三方API设置 -------
// 优先级: Cookie 覆盖 > window.ESHOP_CONFIG(部署运行时注入) > Vite 环境变量 > 代码默认
// 运行时注入必须赢过构建期 env,否则 docker-entrypoint 的注入不生效
function readRuntimeConfig () {
  return (typeof window !== 'undefined' && window.ESHOP_CONFIG) || {}
}

function env (key, fallback) {
  const v = import.meta.env[key]
  return v === undefined || v === '' ? fallback : v
}

function rc (key, fallback) {
  const v = readRuntimeConfig()[key]
  return v === undefined || v === '' ? fallback : v
}

export const RB_DEFAULTS = {
  dataMode: rc('dataMode', env('VITE_DATA_MODE', 'local')),
  configType: rc('configType', env('VITE_CONFIG_TYPE', 'rainbow-bridge')),
  baseUrl: rc('baseUrl', env('VITE_RB_BASE_URL', '/rainbow-bridge')),
  environment: rc('environment', env('VITE_RB_ENVIRONMENT', 'navi')),
  localDataUrl: rc('localDataUrl', env('VITE_LOCAL_DATA_URL', '/nav-data.json')),
  nacosServerAddr: rc('nacosServerAddr', env('VITE_NACOS_SERVER_ADDR', 'http://localhost:8848/nacos')),
  nacosNamespace: rc('nacosNamespace', env('VITE_NACOS_NAMESPACE', 'public')),
  nacosDataId: rc('nacosDataId', env('VITE_NACOS_DATA_ID', 'ework-nav.json')),
  nacosGroup: rc('nacosGroup', env('VITE_NACOS_GROUP', 'DEFAULT_GROUP')),
  apolloMeta: rc('apolloMeta', env('VITE_APOLLO_META', 'http://localhost:8080')),
  apolloAppId: rc('apolloAppId', env('VITE_APOLLO_APP_ID', 'ework-nav')),
  apolloNamespace: rc('apolloNamespace', env('VITE_APOLLO_NAMESPACE', 'application')),
  skipSslVerify: String(rc('skipSslVerify', env('VITE_SKIP_SSL_VERIFY', 'false'))) === 'true',
  hidePrivate: false,
  autoRefresh: true
}

export function loadRbSettings () {
  const value = getJSONCookie(RB_SETTINGS_KEY)
  if (!value) return { ...RB_DEFAULTS }
  return { ...RB_DEFAULTS, ...value }
}

export function saveRbSettings (settings) {
  Cookies.set(RB_SETTINGS_KEY, JSON.stringify(settings))
}

export function removeRbSettings () {
  Cookies.remove(RB_SETTINGS_KEY)
}

// ------- 主题 -------
export function loadTheme () {
  const local = readLocalValue(THEME_KEY)
  if (local === 'dark' || local === 'light') return local
  const legacy = Cookies.get(THEME_KEY)
  if (legacy === 'dark' || legacy === 'light') {
    writeLocalValue(THEME_KEY, legacy)
    Cookies.remove(THEME_KEY)
    return legacy
  }
  // 没有手动选择时跟随系统主题
  try {
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) return 'dark'
  } catch { /* 无法读取系统主题时使用浅色 */ }
  return 'light'
}

export function saveTheme (mode) {
  writeLocalValue(THEME_KEY, mode)
  Cookies.remove(THEME_KEY)
}
