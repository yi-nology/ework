<template>
  <div class="link-item">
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
              <span v-if="health" class="health-dot" :class="health.ok ? 'ok' : 'down'" :title="healthTitle" :aria-label="health.ok ? '站点在线' : '站点异常'"></span>
              <n-icon v-if="item.isPerm" class="perm-lock" :component="LockClosedOutline" />
              <n-icon v-if="hasCredential" class="cred-lock" :component="KeyOutline" />
            </span>
            <span v-if="item.desc" class="desc" v-html="highlightText(item.desc)"></span>
          </span>
          <n-icon class="open-icon" :component="OpenOutline" />
        </a>
      </template>
      <div class="popover-body">
        <LinkDetails :item="item" :deletable="deletable" />
      </div>
    </n-popover>
    <button
      class="mobile-detail-btn"
      type="button"
      :aria-expanded="detailsOpen"
      :aria-label="detailsOpen ? '收起详情' : '查看详情'"
      @click="detailsOpen = !detailsOpen"
    >{{ detailsOpen ? '收起' : '详情' }}</button>
    <div v-if="detailsOpen" class="mobile-details">
      <LinkDetails :item="item" :deletable="deletable" :show-hint="false" />
    </div>
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { NIcon, NPopover } from 'naive-ui'
import { OpenOutline, LockClosedOutline, KeyOutline } from '@vicons/ionicons5'
import LinkDetails from './LinkDetails.vue'
import { useFavorites } from '@/composables/useFavorites'
import { useSiteHealth } from '@/composables/useSiteHealth'
import { badgeForIndex } from '@/common/palette'
import { highlightText } from '@/common/highlight'

const props = defineProps({
  item: { type: Object, required: true },
  catIndex: { type: Number, default: 0 },
  deletable: { type: Boolean, default: false }
})

const { addUsed } = useFavorites()
const { healthMap } = useSiteHealth()

// 图标只使用虹桥下发的 icon_url；加载失败统一回退首字头像，避免内网站点出现破图。
const iconFailed = ref(false)
const detailsOpen = ref(false)
const health = computed(() => props.item.alias ? healthMap.value[props.item.alias] : null)
const healthTitle = computed(() => {
  if (!health.value) return ''
  if (health.value.ok) return '站点在线 · ' + health.value.ms + 'ms' + (health.value.status ? ' · HTTP ' + health.value.status : '')
  return '站点异常 · ' + (health.value.error || ('HTTP ' + (health.value.status || '')))
})

const currentIcon = computed(() => iconFailed.value ? '' : (props.item.icon || ''))
const hasCredential = computed(() => !!(props.item.username || props.item.password || props.item.token))

function onIconError () {
  iconFailed.value = true
}

watch(
  () => [props.item.link, props.item.icon],
  () => {
    iconFailed.value = false
    detailsOpen.value = false
  }
)

const initial = computed(() => (props.item.name || '?').trim()[0] || '?')
const avatarStyle = computed(() => ({ background: badgeForIndex(props.catIndex).bg }))

function onOpen () {
  addUsed(props.item)
}
</script>

<style scoped>
.link-item {
  position: relative;
  min-width: 0;
  display: flex;
  flex-direction: column;
}
.link-card {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 14px;
  min-height: 68px;
  height: 100%;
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
.link-card:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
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
.health-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  flex-shrink: 0;
  margin-top: 6px;
}
.health-dot.ok { background: #3fa66b; }
.health-dot.down { background: #d9534f; }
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
.mobile-detail-btn {
  display: none;
}
.mobile-details {
  margin-top: 8px;
  padding: 12px;
  border: 1px solid var(--border);
  border-radius: 12px;
  background: var(--card-soft);
}
@media (hover: none), (pointer: coarse) {
  .mobile-detail-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    position: absolute;
    top: 10px;
    right: 10px;
    height: 24px;
    padding: 0 9px;
    border: 1px solid var(--border);
    border-radius: 999px;
    background: var(--bg-soft);
    color: var(--text-2);
    font-size: 11px;
    line-height: 1;
    cursor: pointer;
    z-index: 2;
  }
  .mobile-detail-btn[aria-expanded="true"] {
    border-color: var(--accent);
    color: var(--accent-deep);
  }
  .link-card {
    padding-right: 58px;
  }
  .open-icon {
    display: none;
  }
}
</style>
