<template>
  <div class="link-details">
    <p class="url" :title="item.link">{{ item.link }}</p>
    <p v-if="health" class="health-line" :class="health.ok ? 'ok' : 'down'">
      <span class="health-dot" :class="health.ok ? 'ok' : 'down'"></span>
      {{ health.ok ? '站点在线' : '站点异常' }} · {{ health.ms }}ms<span v-if="health.status"> · HTTP {{ health.status }}</span><span v-else-if="health.error"> · {{ shortError }}</span>
    </p>
    <p v-if="item.name" class="full-name">{{ item.name }}</p>
    <div v-if="item.remark || (item.description && item.description !== item.remark)" class="detail-block">
      <p v-if="item.remark" class="detail-line">{{ item.remark }}</p>
      <p v-if="item.description && item.description !== item.remark" class="detail-line">{{ item.description }}</p>
    </div>
    <div v-if="hasCredential" class="cred-block">
      <div v-if="item.username" class="cred-row">
        <span class="cred-label">账号</span>
        <code class="cred-value">{{ item.username }}</code>
        <n-button size="tiny" quaternary @click="copyText(item.username, '账号已复制')">复制</n-button>
      </div>
      <div v-if="item.password" class="cred-row">
        <span class="cred-label">密码</span>
        <code class="cred-value">{{ pwdVisible ? item.password : '••••••••' }}</code>
        <n-button size="tiny" quaternary @click="pwdVisible = !pwdVisible">{{ pwdVisible ? '隐藏' : '显示' }}</n-button>
        <n-button size="tiny" quaternary @click="copyText(item.password, '密码已复制')">复制</n-button>
      </div>
      <div v-if="item.token" class="cred-row">
        <span class="cred-label">令牌</span>
        <code class="cred-value">{{ tokenVisible ? item.token : '••••••••' }}</code>
        <n-button size="tiny" quaternary @click="tokenVisible = !tokenVisible">{{ tokenVisible ? '隐藏' : '显示' }}</n-button>
        <n-button size="tiny" quaternary @click="copyText(item.token, '令牌已复制')">复制</n-button>
      </div>
    </div>
    <p v-if="item.type || item.isPerm" class="tags">
      <span class="type-chip">{{ typeLabel }}</span>
      <span v-if="item.isPerm" class="type-chip perm">私有</span>
    </p>
    <div class="actions">
      <n-button size="tiny" quaternary @click="copy">复制链接</n-button>
      <n-button size="tiny" quaternary @click="fav">收藏</n-button>
      <n-button v-if="deletable" size="tiny" quaternary type="error" @click="del">删除</n-button>
    </div>
    <p v-if="showHint" class="hint">Ctrl/⌘+K 快速搜索</p>
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { NButton, useMessage } from 'naive-ui'
import { useFavorites } from '@/composables/useFavorites'
import { useSiteHealth } from '@/composables/useSiteHealth'

const props = defineProps({
  item: { type: Object, required: true },
  deletable: { type: Boolean, default: false },
  showHint: { type: Boolean, default: true }
})

const { addFavorite, removeItem } = useFavorites()
const { healthMap } = useSiteHealth()
const message = useMessage()
const pwdVisible = ref(false)
const tokenVisible = ref(false)
const TYPE_LABELS = {
  web_link: '网页链接',
  text: '文本',
  textarea: '多行文本',
  richtext: '富文本',
  image: '图片',
  file: '文件',
  object: '对象',
  keyvalue: '键值对',
  color: '色彩'
}
const hasCredential = computed(() => !!(props.item.username || props.item.password || props.item.token))
const health = computed(() => props.item.alias ? healthMap.value[props.item.alias] : null)
const shortError = computed(() => {
  const msg = health.value?.error || ''
  return msg.length > 64 ? msg.slice(0, 64) + '…' : msg
})
const typeLabel = computed(() => TYPE_LABELS[props.item.type] || props.item.type || 'link')

watch(
  () => [props.item.link, props.item.username, props.item.password, props.item.token],
  () => { pwdVisible.value = false; tokenVisible.value = false }
)

async function copyText (text, okMsg) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text)
    } else {
      const ta = document.createElement('textarea')
      ta.value = text
      ta.setAttribute('readonly', '')
      ta.style.position = 'fixed'
      ta.style.left = '-9999px'
      document.body.appendChild(ta)
      ta.select()
      const ok = document.execCommand('copy')
      document.body.removeChild(ta)
      if (!ok) throw new Error('copy failed')
    }
    message.success(okMsg)
  } catch {
    message.error('复制失败，请手动复制')
  }
}

function copy () {
  copyText(props.item.link, '链接已复制')
}

function fav () {
  addFavorite(props.item)
  message.success('收藏成功')
}

function del () {
  removeItem(props.item)
  message.success('已删除')
}
</script>

<style scoped>
.link-details {
  width: 100%;
  min-width: 0;
}
.url {
  font-size: 11px;
  color: var(--text-3);
  font-family: ui-monospace, monospace;
  overflow-wrap: anywhere;
  word-break: break-all;
  margin: 0;
}
.health-line {
  display: flex;
  align-items: center;
  gap: 5px;
  margin-top: 6px;
  font-size: 11px;
  line-height: 1.4;
}
.health-line.ok { color: #2f8f5b; }
.health-line.down { color: #c0392b; }
.health-line .health-dot { width: 7px; height: 7px; border-radius: 50%; flex-shrink: 0; }
.health-line .health-dot.ok { background: #3fa66b; }
.health-line .health-dot.down { background: #d9534f; }
.full-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--text);
  margin-top: 6px;
  line-height: 1.4;
}
.detail-block {
  margin-top: 6px;
  display: grid;
  gap: 4px;
}
.detail-line {
  font-size: 12px;
  color: var(--text-2);
  line-height: 1.5;
  white-space: pre-wrap;
  word-break: break-word;
}
.cred-block {
  margin-top: 8px;
  padding: 8px 10px;
  border-radius: 8px;
  background: var(--bg-soft);
  display: grid;
  gap: 6px;
}
.cred-row {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.cred-label {
  font-size: 11px;
  color: var(--text-3);
  flex-shrink: 0;
  width: 24px;
}
.cred-value {
  flex: 1;
  min-width: 0;
  font-size: 12px;
  font-family: ui-monospace, monospace;
  color: var(--text);
  overflow-wrap: anywhere;
  word-break: break-all;
  user-select: all;
}
.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-top: 6px;
}
.tags {
  display: flex;
  gap: 6px;
  margin-top: 6px;
}
.type-chip {
  font-size: 10px;
  color: var(--text-3);
  background: var(--bg-soft);
  padding: 1px 8px;
  border-radius: 999px;
}
.type-chip.perm {
  color: var(--accent-deep);
  background: var(--accent-weak);
}
.hint {
  font-size: 11px;
  color: var(--text-3);
  margin-top: 6px;
}
</style>
