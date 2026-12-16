import { keyword } from '@/composables/useNavData'

// 搜索命中高亮：转义 HTML 后把首个关键词包上 <mark>
function escapeHtml (str) {
  return String(str || '').replace(/[&<>"']/g, m => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]
  ))
}

export function highlightText (text) {
  const terms = keyword.value.trim().toLowerCase().split(/\s+/).filter(Boolean)
  const safe = escapeHtml(text)
  if (!terms.length) return safe
  const lower = safe.toLowerCase()
  const ranges = []
  for (const term of terms) {
    let from = 0
    while (term && from <= lower.length) {
      const idx = lower.indexOf(term, from)
      if (idx === -1) break
      ranges.push([idx, idx + term.length])
      from = idx + term.length
    }
  }
  if (!ranges.length) return safe
  ranges.sort((a, b) => a[0] - b[0])
  const merged = []
  for (const r of ranges) {
    const last = merged[merged.length - 1]
    if (last && r[0] <= last[1]) last[1] = Math.max(last[1], r[1])
    else merged.push([...r])
  }
  let out = ''
  let cursor = 0
  for (const [start, end] of merged) {
    out += safe.slice(cursor, start) + '<mark>' + safe.slice(start, end) + '</mark>'
    cursor = end
  }
  return out + safe.slice(cursor)
}
