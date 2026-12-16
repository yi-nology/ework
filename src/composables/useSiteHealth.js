import { ref } from 'vue'

const healthMap = ref({})
const checkedAt = ref('')
let inFlight = false

export async function loadSiteHealth () {
  if (inFlight) return
  inFlight = true
  try {
    const res = await fetch('/health/status.json', { cache: 'no-store' })
    if (!res.ok) return
    const data = await res.json()
    if (data && data.results && typeof data.results === 'object') {
      healthMap.value = data.results
      checkedAt.value = data.checked_at || ''
    }
  } catch {
    // 巡检文件尚未生成或不可达时保持原状态
  } finally {
    inFlight = false
  }
}

export function useSiteHealth () {
  return { healthMap, checkedAt, loadSiteHealth }
}
