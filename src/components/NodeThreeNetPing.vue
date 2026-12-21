<script setup lang="ts">
import type { useNodePingStats } from '@/composables/useNodePingStats'
import type { NodeData } from '@/stores/nodes'
import { Icon } from '@iconify/vue'
import { computed, watch } from 'vue'
import { DataTooltip } from '@/components/ui/data-tooltip'
import Sparkline from '@/components/ui/sparkline/Sparkline.vue'
import { getLatencyToneClass, getLossToneClass } from '@/composables/useNodePingDisplay'
import { sparklineMarkerPercent, useSparklinePeriodInspect } from '@/composables/useSparklinePeriodInspect'
import { useThreeNetPing } from '@/composables/useThreeNetPing'
import { t } from '@/i18n'
import { useAppStore } from '@/stores/app'
import { formatDateTime } from '@/utils/helper'

const props = defineProps<{ node: NodeData, stats: ReturnType<typeof useNodePingStats>, enabled: boolean }>()
const emit = defineEmits<{ open: [] }>()
const app = useAppStore()
const TEXT_TONES: Record<string, string> = {
  'bg-signal-1': 'text-signal-1',
  'bg-signal-2': 'text-signal-2',
  'bg-signal-3': 'text-signal-3',
  'bg-signal-4': 'text-signal-4',
  'bg-signal-5': 'text-signal-5',
}
const { items } = useThreeNetPing(() => props.node, props.stats, () => props.enabled)
const rows = computed(() => {
  const summaryCurve = props.stats.sparklineHistory.value.length
    ? props.stats.sparklineHistory.value
    : props.stats.history.value
  const source = items.value.length
    ? items.value
    : [{
        id: 'summary',
        name: t('common.latency'),
        label: t('common.latency'),
        stats: {
          history: props.stats.history.value,
          sparklineHistory: summaryCurve,
        },
        sparklineHistory: summaryCurve,
        values: summaryCurve.map(point => point.latency),
        latency: props.stats.hasData.value ? `${Math.round(props.stats.avgLatency.value)} ms` : props.stats.loading.value ? t('ping.loading') : '—',
        loss: props.stats.hasData.value ? `${props.stats.avgLoss.value.toFixed(1)}%` : '—',
        latencyValue: props.stats.hasData.value ? props.stats.avgLatency.value : null,
        lossValue: props.stats.hasData.value ? props.stats.avgLoss.value : null,
        failed: false,
      }]
  return source.map((item) => {
    const latencyBar = item.failed ? 'bg-signal-5' : item.latencyValue === null ? 'bg-muted-foreground/40' : (getLatencyToneClass(item.latencyValue).split(' ')[0] ?? 'bg-signal-1')
    const lossBar = item.lossValue === null ? 'bg-muted-foreground/40' : (getLossToneClass(item.lossValue).split(' ')[0] ?? 'bg-signal-1')
    return { ...item, dotClass: latencyBar, latencyToneClass: TEXT_TONES[latencyBar] ?? 'text-muted-foreground', lossToneClass: TEXT_TONES[lossBar] ?? 'text-muted-foreground' }
  })
})
// Two-panel layout ported from the three-network fork
// (vlongx/komari-theme-Glassmorphism-three-network): latency on the left,
// loss on the right, one compact row per carrier in each panel.
const CARRIERS = [
  { rank: 0, pattern: /联通|unicom/i, labelKey: 'ping.unicom', dotClass: 'bg-rose-500' },
  { rank: 1, pattern: /电信|telecom/i, labelKey: 'ping.telecom', dotClass: 'bg-blue-500' },
  { rank: 2, pattern: /移动|mobile/i, labelKey: 'ping.mobile', dotClass: 'bg-emerald-500' },
  { rank: 3, pattern: /教育|cernet/i, labelKey: 'ping.cernet', dotClass: 'bg-violet-500' },
] as const
// Keep the user's configured task order; carrier only decides dot color.
const panelRows = computed(() => rows.value
  .map((item) => {
    const carrier = CARRIERS.find(c => c.pattern.test(`${item.name} ${item.label}`))
    return {
      ...item,
      carrierRank: carrier?.rank ?? 4,
      carrierLabel: item.label || (carrier ? t(carrier.labelKey) : item.name),
      carrierDotClass: carrier?.dotClass ?? item.dotClass,
    }
  }))
const panelStyle = computed(() => {
  const count = Math.max(1, panelRows.value.length)
  // Panel height grows with the number of selected ping tasks (unlimited):
  // base covers header + padding, each extra row adds one row height.
  const metrics: Record<typeof app.nodeCardSize, { base: number, row: number }> = {
    mini: { base: 38, row: 18 },
    compact: { base: 40, row: 24 },
    comfortable: { base: 42, row: 26 },
    large: { base: 44, row: 28 },
  }
  const { base, row } = metrics[app.nodeCardSize]
  return { height: `${base + row * count}px` }
})
const panelClass = computed(() => {
  const spacing: Record<typeof app.nodeCardSize, string> = {
    mini: 'gap-1 p-1',
    compact: 'gap-1.5 p-1.5',
    comfortable: 'gap-1.5 p-2',
    large: 'gap-2 p-2',
  }
  const size = app.nodeCardSize
  return spacing[size]
})
const { inspect, onPointerDown, onPointerMove, onPointerUp, onPointerLeave, clear } = useSparklinePeriodInspect()
const inspected = computed(() => {
  const selection = inspect.value
  if (!selection)
    return null
  const item = rows.value.find(item => String(item.id) === selection.rowKey)
  const point = item?.sparklineHistory[selection.index]
  return point && item ? { item, point } : null
})
watch(() => props.node.uuid, clear)

function inspectKeyboard(event: KeyboardEvent, id: number | string, count: number) {
  if (!count)
    return
  if (event.key === 'Escape') {
    clear()
    return
  }
  if (!['ArrowLeft', 'ArrowRight', 'Enter', ' '].includes(event.key))
    return
  event.preventDefault()
  event.stopPropagation()
  const previous = inspect.value?.rowKey === String(id) ? inspect.value.index : Math.floor(count / 2)
  const delta = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0
  inspect.value = { rowKey: String(id), index: Math.max(0, Math.min(count - 1, previous + delta)), sticky: false }
}
</script>

<template>
  <div :data-three-net-ping="items.length ? '' : undefined" class="select-none min-w-0" :class="[app.threeNetPingSparkline ? 'ping-sparkline-list gap-y-1' : 'flex flex-col gap-1.5', !props.node.online && 'opacity-50']" @click.stop @keydown.stop>
    <template v-if="app.threeNetPingSparkline">
      <!-- Shared columns and 20px rows ported from towersip's NodeCard. -->
      <div v-for="item in rows" :key="item.id" :data-three-net-task="item.id === 'summary' ? undefined : item.id" class="ping-sparkline-row min-h-5 min-w-0 items-center rounded-md px-0.5 leading-none hover:bg-slate-500/5" :class="app.nodeCardSize === 'mini' ? 'text-[10px]' : 'text-[11px]'">
        <span class="size-1.5 rounded-full" :class="item.dotClass" />
        <button type="button" class="min-w-0 truncate text-left text-muted-foreground" :title="t('ping.openChart', { name: item.name })" :aria-label="`${item.name} ${item.latency}`" @click="clear(); emit('open')">
          {{ item.label }}
        </button>
        <button type="button" class="text-right font-medium tabular-nums" :class="item.latencyToneClass" :title="t('ping.hourlyLatency')" @click="clear(); emit('open')">
          {{ item.latency }}
        </button>
        <button
          type="button" class="ping-sparkline-hit relative h-4 min-w-0 overflow-visible outline-offset-2" :class="item.latencyToneClass" :aria-label="t('ping.history', { name: item.name })"
          @pointerdown="onPointerDown($event, String(item.id), item.values.length)"
          @pointermove="onPointerMove($event, String(item.id), item.values.length)"
          @pointerup="onPointerUp($event, String(item.id), item.values.length)"
          @pointerleave="onPointerLeave($event, String(item.id))"
          @pointercancel="clear" @blur="clear" @keydown="inspectKeyboard($event, item.id, item.values.length)"
        >
          <span class="pointer-events-none absolute inset-x-0 top-1/2 h-4 -translate-y-1/2">
            <Sparkline :values="item.values" />
          </span>
          <template v-if="inspect?.rowKey === String(item.id) && item.values.length">
            <span class="pointer-events-none absolute top-1/2 h-4 w-0.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-current" :style="{ left: `${sparklineMarkerPercent(inspect.index, item.values.length)}%` }" />
            <span v-if="inspected" data-three-net-history role="status" class="ping-history-tooltip pointer-events-none absolute bottom-full left-1/2 z-30 mb-1 w-max max-w-52 -translate-x-1/2 rounded bg-foreground p-1.5 text-center text-[10px] leading-snug text-background shadow-lg">
              <span class="block">{{ inspected.item.name }} · {{ formatDateTime(inspected.point.time, 'HH:mm:ss') }}</span>
              <span class="block">
                {{ t('common.latency') }} {{ inspected.point.latency === null ? t('ping.noValidSamples') : `${Math.round(inspected.point.latency)} ms` }}
                <template v-if="inspected.point.maxLatency != null && inspected.point.latency != null && Math.round(inspected.point.maxLatency) > Math.round(inspected.point.latency)">
                  {{ t('ping.peak', { value: Math.round(inspected.point.maxLatency) }) }}
                </template>
              </span>
              <span>{{ t('common.loss') }} {{ inspected.point.loss === null ? t('ping.noSamples') : `${inspected.point.loss.toFixed(1)}%` }}</span>
            </span>
          </template>
        </button>
        <button type="button" class="ping-loss-cell grid min-w-[3.75rem] grid-cols-[max-content_minmax(0,1fr)] items-baseline gap-x-0.5 whitespace-nowrap font-medium tabular-nums" :title="t('ping.taskLoss', { name: item.name })" @click="clear(); emit('open')">
          <span class="text-muted-foreground">{{ t('common.loss') }}</span>
          <span class="text-right" :class="item.lossToneClass">{{ item.loss }}</span>
        </button>
      </div>
    </template>
    <template v-else>
      <div class="flex items-center justify-between px-0.5">
        <span class="flex items-center gap-1.5 text-[13px] font-semibold leading-none">
          <span class="flex size-5 items-center justify-center rounded-md bg-cyan-500/10 text-cyan-600 ring-1 ring-cyan-500/20 dark:text-cyan-300">
            <Icon icon="tabler:activity-heartbeat" width="13" height="13" />
          </span>
          TCPing
        </span>
        <span class="flex items-center gap-1.5">
          <select
            v-model.number="app.homePingHours"
            class="h-5 cursor-pointer rounded-md border border-white/10 bg-background/30 px-1 text-[10px] font-semibold text-foreground outline-none transition-colors hover:bg-background/55"
            aria-label="首页延迟时间范围"
            title="选择首页延迟历史时间范围"
            @click.stop
            @keydown.stop
          >
            <option v-for="hours in app.HOME_PING_HOUR_OPTIONS" :key="hours" :value="hours">
              {{ hours }}H
            </option>
          </select>
          <span class="text-[11px] leading-none text-muted-foreground">· {{ panelRows.length }} 条</span>
        </span>
      </div>
      <div class="grid grid-cols-2 gap-1.5">
        <button
          v-for="metric in (['latency', 'loss'] as const)" :key="metric" type="button"
          class="group/panel relative flex min-w-0 flex-col rounded-lg bg-slate-500/5 text-left"
          :class="[panelClass, !props.node.online && 'blur-xs']" :style="panelStyle"
          :title="metric === 'latency' ? t('ping.hourlyLatency') : t('ping.hourlyLoss')"
          :aria-label="metric === 'latency' ? t('ping.hourlyLatency') : t('ping.hourlyLoss')"
          @click="emit('open')"
        >
          <span class="flex w-full items-center justify-between text-[11px] leading-none">
            <span class="text-muted-foreground">{{ metric === 'latency' ? t('common.latency') : t('common.loss') }}</span>
            <span v-if="panelRows.length >= 3" class="text-[10px] text-muted-foreground/70">{{ t('ping.threeNetworks') }}</span>
          </span>
          <span class="grid min-h-0 w-full flex-1 gap-1" :style="{ gridTemplateRows: `repeat(${panelRows.length}, minmax(0, 1fr))` }">
            <span
              v-for="item in panelRows" :key="`${item.id}-${metric}`"
              :data-three-net-task="metric === 'latency' && item.id !== 'summary' ? item.id : undefined"
              class="flex min-h-0 min-w-0 flex-col justify-center gap-[2px]"
            >
              <span class="flex w-full items-center justify-between text-[10px] leading-none">
                <span class="flex min-w-0 items-center gap-1 text-muted-foreground">
                  <span class="size-1.5 shrink-0 rounded-full" :class="item.carrierDotClass" />
                  <span class="truncate">{{ item.carrierLabel }}</span>
                </span>
                <span class="shrink-0 font-medium tabular-nums">{{ item[metric] }}</span>
              </span>
              <span :data-node-ping-bars="item.id === 'summary' ? metric : `task-${item.id}-${metric}`" class="grid h-1.5 w-full items-end gap-px opacity-80 group-hover/panel:opacity-100" :style="{ gridTemplateColumns: `repeat(${item.stats.history.length || 20}, minmax(0, 1fr))` }">
                <DataTooltip v-for="(point, index) in item.stats.history.length ? item.stats.history : Array.from({ length: 20 }, () => ({ time: '', latency: null, loss: null }))" :key="index" :content="`${point.time ? formatDateTime(point.time, 'HH:mm:ss') : ''}\n${point[metric] === null ? t('ping.empty') : metric === 'latency' ? `${Math.round(point.latency!)} ms` : `${point.loss!.toFixed(1)}%`}`" placement="top" class="h-full w-full">
                  <span class="block h-full w-full rounded-[1px] transition-transform duration-150 group-hover/data-tooltip:scale-y-160 group-hover/panel:opacity-60 group-hover/data-tooltip:!opacity-100" :class="point[metric] === null ? 'bg-muted-foreground/15' : metric === 'latency' ? getLatencyToneClass(point.latency!) : getLossToneClass(point.loss!)" />
                </DataTooltip>
              </span>
            </span>
          </span>
        </button>
      </div>
    </template>
  </div>
</template>

<style scoped>
.ping-sparkline-list {
  display: grid;
  grid-template-columns: auto minmax(0, max-content) max-content minmax(3.5rem, 1fr) max-content;
  column-gap: 0.25rem;
}

.ping-sparkline-row {
  display: grid;
  grid-column: 1 / -1;
  column-gap: inherit;
  grid-template-columns: auto minmax(0, max-content) max-content minmax(3.5rem, 1fr) max-content;
  grid-template-columns: subgrid;
}

.ping-sparkline-list,
.ping-sparkline-row,
.ping-sparkline-hit {
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
}

.ping-sparkline-hit {
  touch-action: pan-y;
  -webkit-tap-highlight-color: transparent;
}

.ping-loss-cell {
  justify-self: end;
}

/* Keep the downstream status hues readable on light glass. */
.text-signal-2 {
  color: #15803d;
}
.text-signal-3 {
  color: #4d7c0f;
}
.text-signal-4 {
  color: #a16207;
}
:global(.dark .ping-sparkline-list .text-signal-2) {
  color: var(--signal-2);
}
:global(.dark .ping-sparkline-list .text-signal-3) {
  color: var(--signal-3);
}
:global(.dark .ping-sparkline-list .text-signal-4) {
  color: var(--signal-4);
}
:global(.color-vision-friendly .ping-sparkline-list .text-signal-2) {
  color: #0072b2;
}
:global(.color-vision-friendly .ping-sparkline-list .text-signal-3) {
  color: #007a58;
}
:global(.color-vision-friendly .ping-sparkline-list .text-signal-4) {
  color: #946200;
}
:global(.color-vision-friendly.dark .ping-sparkline-list .text-signal-2) {
  color: var(--signal-2);
}
:global(.color-vision-friendly.dark .ping-sparkline-list .text-signal-3) {
  color: var(--signal-3);
}
:global(.color-vision-friendly.dark .ping-sparkline-list .text-signal-4) {
  color: var(--signal-4);
}

/* 毛玻璃风格历史点提示 */
.ping-history-tooltip {
  background-color: var(--glass-light-card-hover, rgb(248 250 252 / 0.92)) !important;
  color: var(--glass-light-text, #0f172a) !important;
  border: 1px solid var(--glass-light-border, rgb(226 232 240 / 0.85)) !important;
  backdrop-filter: blur(14px) saturate(160%) !important;
  -webkit-backdrop-filter: blur(14px) saturate(160%) !important;
  box-shadow: 0 8px 24px rgb(15 23 42 / 0.16) !important;
}

:global(.dark) .ping-history-tooltip {
  background-color: var(--glass-dark-card-hover, rgb(15 23 42 / 0.92)) !important;
  color: var(--glass-dark-text, #f8fafc) !important;
  border: 1px solid var(--glass-dark-border, rgb(255 255 255 / 0.18)) !important;
  box-shadow: 0 8px 24px rgb(0 0 0 / 0.48) !important;
}

@media (pointer: coarse), (max-width: 420px) {
  .ping-sparkline-hit {
    min-height: 2rem;
    margin-block: -0.375rem;
  }
}

@media (max-width: 420px) {
  .ping-sparkline-list,
  .ping-sparkline-row {
    grid-template-columns: auto minmax(0, max-content) max-content minmax(3rem, 1fr) max-content;
  }
  .ping-sparkline-row {
    grid-template-columns: subgrid;
  }
}
</style>
