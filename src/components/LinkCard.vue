<template>
  <n-popover trigger="hover" placement="bottom-start" :show-arrow="false">
    <template #trigger>
      <a class="link-card" :href="item.link" target="_blank" rel="noopener" @click="onOpen">
        <span class="avatar" :style="avatarStyle">
          <img v-if="currentIcon" :src="currentIcon" alt="" referrerpolicy="no-referrer" @error="onIconError" />
          <span v-else class="letter">{{ initial }}</span>
        </span>
        <span class="meta">
          <span class="name-row">
            <span class="name" v-html="highlightText(item.name)"></span>
            <n-icon v-if="item.isPerm" class="perm-lock" :component="LockClosedOutline" />
            <n-icon v-if="hasCredential" class="cred-lock" :component="KeyOutline" />
          </span>
          <span v-if="item.desc" class="desc" v-html="highlightText(item.desc)"></span>
        </span>
        <n-icon class="open-icon" :component="OpenOutline" />
      </a>
    </template>
    <div class="popover-body">
      <p class="url" :title="item.link">{{ item.link }}</p>
      <p v-if="item.name" class="full-name">{{ item.name }}</p>
      <div v-if="item.remark || (item.description && item.description !== item.remark)" class="detail-block">
        <p v-if="item.remark" class="detail-line">{{ item.remark }}</p>
        <p v-if="item.description && item.description !== item.remark" class="detail-line">{{ item.description }}</p>
      </div>
      <div v-if="hasCredential" class="cred-block">
        <div v-if="item.username" class="cred-row">
          <span class="cred-label">账号</span>
          <code class="cred-value">{{ item.username }}</code>
          <n-button size="tiny" quaternary @click.stop="copyText(item.username, '账号已复制')">复制</n-button>
        </div>
        <div v-if="item.password" class="cred-row">
          <span class="cred-label">密码</span>
          <code class="cred-value">{{ pwdVisible ? item.password : '••••••••' }}</code>
          <n-button size="tiny" quaternary @click.stop="pwdVisible = !pwdVisible">{{ pwdVisible ? '隐藏' : '显示' }}</n-button>
          <n-button size="tiny" quaternary @click.stop="copyText(item.password, '密码已复制')">复制</n-button>
        </div>
      </div>
      <p v-if="item.type || item.isPerm" class="tags">
        <span class="type-chip">{{ typeLabel }}</span>
        <span v-if="item.isPerm" class="type-chip perm">私有</span>
      </p>
      <div class="actions">
        <n-button size="tiny" quaternary @click.stop="copy">复制链接</n-button>
        <n-button size="tiny" quaternary @click.stop="fav">收藏</n-button>
        <n-button v-if="deletable" size="tiny" quaternary type="error" @click.stop="del">删除</n-button>
      </div>
      <p class="hint">Ctrl/⌘+K 快速搜索</p>
    </div>
  </n-popover>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { NButton, NIcon, NPopover, useMessage } from 'naive-ui'
import { OpenOutline, LockClosedOutline, KeyOutline } from '@vicons/ionicons5'
import { useFavorites } from '@/composables/useFavorites'
import { badgeForIndex } from '@/common/palette'
import { highlightText } from '@/common/highlight'

const props = defineProps({
  item: { type: Object, required: true },
  catIndex: { type: Number, default: 0 },
  deletable: { type: Boolean, default: false }
})

const { addFavorite, addUsed, removeItem } = useFavorites()
const message = useMessage()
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
const typeLabel = computed(() => TYPE_LABELS[props.item.type] || props.item.type || 'link')

// 图标只使用虹桥下发的 icon_url；加载失败统一回退首字头像，避免内网站点出现破图。
const iconFailed = ref(false)
const pwdVisible = ref(false)

const currentIcon = computed(() => iconFailed.value ? '' : (props.item.icon || ''))
const hasCredential = computed(() => !!(props.item.username || props.item.password))

function onIconError () {
  iconFailed.value = true
}

watch(
  () => [props.item.link, props.item.icon, props.item.username, props.item.password],
  () => {
    iconFailed.value = false
    pwdVisible.value = false
  }
)

const initial = computed(() => (props.item.name || '?').trim()[0] || '?')
const avatarStyle = computed(() => ({ background: badgeForIndex(props.catIndex).bg }))

function onOpen () {
  addUsed(props.item)
}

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
.link-card {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 14px;
  min-height: 68px;
  background: var(--card);
  border: 1px solid var(--border);
  border-radius: 12px;
  cursor: pointer;
  text-decoration: none;
  transition: border-color 0.18s ease, box-shadow 0.18s ease, transform 0.18s ease;
}
.link-card:hover {
  border-color: var(--accent);
  box-shadow: 0 6px 16px rgba(201, 123, 93, 0.18);
  transform: translateY(-1px);
}
.avatar {
  width: 38px;
  height: 38px;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  overflow: hidden;
}
.avatar img {
  width: 24px;
  height: 24px;
  border-radius: 6px;
  object-fit: contain;
}
.letter {
  font-size: 15px;
  font-weight: 600;
  color: var(--accent-deep);
}
.meta {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.name-row {
  display: flex;
  align-items: flex-start;
  gap: 4px;
  min-width: 0;
}
.name {
  font-size: 14px;
  font-weight: 600;
  color: var(--text);
  line-height: 1.35;
  white-space: normal;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  word-break: break-word;
}
.perm-lock,
.cred-lock {
  color: var(--text-3);
  flex-shrink: 0;
  margin-top: 2px;
}
.desc {
  font-size: 12px;
  color: var(--text-2);
  opacity: 0.82;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  line-height: 1.45;
  word-break: break-word;
}
.open-icon {
  color: var(--text-3);
  opacity: 0;
  transition: opacity 0.18s ease;
  flex-shrink: 0;
}
.link-card:hover .open-icon {
  opacity: 1;
}
.popover-body {
  width: 286px;
}
.popover-body .url {
  font-size: 11px;
  color: var(--text-3);
  font-family: ui-monospace, monospace;
  overflow-wrap: anywhere;
  word-break: break-all;
  margin: 0;
}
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
.popover-body .actions {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-top: 6px;
}
.popover-body .tags {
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
.popover-body .hint {
  font-size: 11px;
  color: var(--text-3);
  margin-top: 6px;
}
</style>
