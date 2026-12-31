<script setup lang="ts">
// GlassOps homepage node card, ported whole from schmidttt/komari-glassops
// (MIT, v1.3.0 NodeCard.vue non-mini layout; see NOTICE.md) and wired to this
// fork's data sources: ping tasks follow the user's configured selection and
// order with no count limit, and the flag shares the globe's IP lookup.
import type { NodeData } from '@/stores/nodes'
import { Icon } from '@iconify/vue'
import { computed } from 'vue'
import NodeMetricLabel from '@/components/NodeMetricLabel.vue'
import { CardX } from '@/components/ui/card-x'
import { DataTooltip } from '@/components/ui/data-tooltip'
import { ProgressThin } from '@/components/ui/progress-thin'
import { useNodeDisplayCountry } from '@/composables/useNodeGeoLookup'
import { getLatencyToneClass, getLossToneClass, useNodePingDisplay } from '@/composables/useNodePingDisplay'
import { useThreeNetPing } from '@/composables/useThreeNetPing'
import { t } from '@/i18n'
import { useAppStore } from '@/stores/app'
import { formatBytesPerSecondWithConfig, formatBytesWithConfig, formatDateTime, getStatus } from '@/utils/helper'
import { getDiskPercentage, getMemoryPercentage, getTrafficUsed, getTrafficUsedPercentage, hasTrafficLimit } from '@/utils/nodeMetricsHelper'
import { getOSImage, getOSName } from '@/utils/osImageHelper'
import { getRegionCode, getRegionDisplayName } from '@/utils/regionHelper'
import { formatPriceWithCycle, getDaysUntilExpired, getExpireStatus, isFreeNode, parseTags } from '@/utils/tagHelper'

const props = withDefaults(defineProps<{
  node: NodeData
  reduceMotion?: boolean
  pingEnabled?: boolean
}>(), {
  reduceMotion: false,
  pingEnabled: true,
})

const emit = defineEmits<{
  click: []
  pingClick: []
}>()

const appStore = useAppStore()
const isFavorite = computed(() => appStore.isFavoriteNode(props.node.uuid))
const nodeCardXSize = computed(() => appStore.nodeCardSize === 'large' ? 'large' : 'medium')
const nodeCardGapClass = computed(() => {
  if (appStore.nodeCardSize === 'large')
    return 'gap-5'
  if (appStore.nodeCardSize === 'comfortable')
    return 'gap-4'
  return 'gap-3'
})
const formatBytes = (bytes: number) => formatBytesWithConfig(bytes, appStore.byteDecimals)
const formatBytesPerSecond = (bytes: number) => formatBytesPerSecondWithConfig(bytes, appStore.byteDecimals)

const cpuPercentage = computed(() => Math.max(0, props.node.cpu ?? 0))
const cpuStatus = computed(() => getStatus(cpuPercentage.value))
const memPercentage = computed(() => getMemoryPercentage(props.node))
const memStatus = computed(() => getStatus(memPercentage.value))
const diskPercentage = computed(() => getDiskPercentage(props.node))
const diskStatus = computed(() => getStatus(diskPercentage.value))
const trafficUsed = computed(() => getTrafficUsed(props.node))
const trafficPercentage = computed(() => getTrafficUsedPercentage(props.node))
const trafficStatus = computed(() => getStatus(trafficPercentage.value))
type SummaryTone = 'neutral' | 'success' | 'warning' | 'danger'
const trafficSummaryTone = computed<SummaryTone>(() => {
  if (!hasTrafficLimit(props.node))
    return 'neutral'
  if (trafficPercentage.value >= 100)
    return 'danger'
  if (trafficPercentage.value >= appStore.homeTrafficWarningThreshold)
    return 'warning'
  return 'success'
})
const trafficUsageText = computed(() => {
  const limit = hasTrafficLimit(props.node) ? formatBytes(props.node.traffic_limit) : '∞'
  return `${formatBytes(trafficUsed.value)} / ${limit}`
})
const remainingTimeText = computed(() => {
  const status = getExpireStatus(props.node.expired_at)
  if (status === 'unknown')
    return '-'
  if (status === 'expired')
    return t('common.expired')
  if (status === 'long_term')
    return t('common.longTerm')
  return `${getDaysUntilExpired(props.node.expired_at)}天`
})
const renewalSummaryTone = computed<SummaryTone>(() => {
  if (isFreeNode(props.node))
    return 'neutral'
  const status = getExpireStatus(props.node.expired_at)
  if (status === 'expired' || status === 'critical')
    return 'danger'
  if (status === 'warning')
    return 'warning'
  if (status === 'normal')
    return 'success'
  return 'neutral'
})
const renewalPriceText = computed(() => {
  if (!appStore.privateFeaturesAllowed && appStore.hidePriceWhenLoggedOut)
    return '***'
  return formatPriceWithCycle(props.node.price, props.node.billing_cycle, props.node.currency)
})
const supportsIPv4 = computed(() => Boolean(props.node.ipv4?.trim()))
const supportsIPv6 = computed(() => Boolean(props.node.ipv6?.trim()))
const osDisplayName = computed(() => getOSName(props.node.os))
const osNameClass = computed(() => {
  const length = osDisplayName.value.length
  if (length > 32)
    return 'text-[8px]'
  if (length > 24)
    return 'text-[9px]'
  if (length > 18)
    return 'text-[10px]'
  return 'text-[11px]'
})
const pingGridClass = computed(() => appStore.nodeCardSize === 'compact' || appStore.nodeCardSize === 'mini'
  ? 'grid-cols-[minmax(0,1.3fr)_minmax(0,.9fr)_minmax(0,.8fr)] gap-x-1.5'
  : 'grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)_minmax(0,1fr)] gap-x-2')

const { pingStats } = useNodePingDisplay(() => props.node.uuid, { enabled: () => props.pingEnabled })
// Glass card always shows its TCPing list, so task loading is forced on even
// when the three-network panels are disabled for the default card style.
const { items: pingItems } = useThreeNetPing(() => props.node, pingStats, () => props.pingEnabled, () => true)

const offlineTime = computed(() => formatDateTime(props.node.time))
const nodeMessage = computed(() => props.node.message?.trim() ?? '')
const nodeMessageTooltip = computed(() => {
  if (!nodeMessage.value)
    return ''
  const updatedAt = props.node.status_updated_at ? `\n${t('nodes.updated', { time: formatDateTime(props.node.status_updated_at) })}` : ''
  return `${nodeMessage.value}${updatedAt}`
})
const customTags = computed(() => parseTags(props.node.tags).map(tag => tag.text))

const uptimeText = computed(() => {
  const seconds = Math.max(0, Math.floor(props.node.uptime ?? 0))
  const days = Math.floor(seconds / 86_400)
  const hours = Math.floor((seconds % 86_400) / 3_600)
  if (days > 0)
    return `${days}天 ${hours}时`
  const minutes = Math.floor((seconds % 3_600) / 60)
  return hours > 0 ? `${hours}时 ${minutes}分` : `${minutes}分`
})

const displayCountryCode = useNodeDisplayCountry(() => props.node)
const flagCode = computed(() => displayCountryCode.value || getRegionCode(props.node.region))

function handleKeyboardOpen(event: KeyboardEvent) {
  if (event.key !== 'Enter' && event.key !== ' ')
    return
  event.preventDefault()
  emit('click')
}

function toggleFavorite() {
  appStore.toggleFavoriteNode(props.node.uuid)
}

function getRegionAltText(region: string): string {
  return getRegionDisplayName(region) || getRegionCode(region)
}

function pingBars(item: (typeof pingItems.value)[number], metric: 'latency' | 'loss') {
  const history = item.stats.history
  if (!history.length)
    return Array.from({ length: 20 }, (_, index) => ({ key: `empty-${index}`, className: 'bg-muted-foreground/15', tooltip: t('ping.empty') }))
  return history.map((point, index) => {
    const value = point[metric]
    return {
      key: `${point.time}-${index}`,
      className: value === null
        ? 'bg-muted-foreground/15'
        : metric === 'latency' ? getLatencyToneClass(value) : getLossToneClass(value),
      tooltip: value === null
        ? `${formatDateTime(point.time, 'HH:mm:ss')}\n${t('ping.empty')}`
        : metric === 'latency'
          ? `${formatDateTime(point.time, 'HH:mm:ss')}\n${Math.round(value)} ms`
          : `${formatDateTime(point.time, 'HH:mm:ss')}\n${value.toFixed(1)}%`,
    }
  })
}
</script>

<template>
  <CardX
    hoverable
    :size="nodeCardXSize"
    class="node-card-glass w-full cursor-pointer overflow-hidden border-white/10 shadow-[0_18px_50px_-32px_rgba(2,8,23,0.9)] transition-all duration-200"
    :class="!props.node.online && '!border-destructive/35'"
    role="button"
    tabindex="0"
    data-node-card-style="glassops"
    :aria-label="t('nodes.viewDetails', { name: props.node.name })"
    @click="emit('click')"
    @keydown="handleKeyboardOpen"
  >
    <template #header>
      <div class="node-card-header-grid grid w-full min-w-0 grid-cols-[2.25rem_minmax(0,1fr)_auto] grid-rows-[auto_auto] items-center gap-x-2.5 gap-y-0.5">
        <img
          v-if="flagCode"
          :src="`/images/flags/${flagCode}.svg`"
          :alt="getRegionAltText(props.node.region)"
          class="node-card-flag row-span-2 h-7 w-9 shrink-0 rounded-[4px] object-cover shadow-sm"
        >
        <div v-else class="node-card-flag row-span-2 flex h-7 w-9 shrink-0 items-center justify-center rounded-[4px] bg-slate-500/10 text-muted-foreground">
          <Icon icon="tabler:world" width="17" height="17" />
        </div>
        <div class="flex min-w-0 items-center gap-1.5">
          <span class="node-card-title truncate text-[15px] font-semibold tracking-tight">{{ props.node.name }}</span>
          <template v-if="appStore.nodeTagsVisible">
            <span
              v-for="(tag, i) in customTags" :key="i"
              class="shrink-0 rounded-full border border-muted-foreground/15 px-1.5 py-px text-[10px] text-muted-foreground"
            >{{ tag }}</span>
          </template>
          <DataTooltip
            v-if="nodeMessage"
            :content="nodeMessageTooltip"
            placement="top"
            as="span"
            class="inline-flex shrink-0 text-amber-500"
            content-class="w-56 whitespace-pre-line leading-snug text-left"
          >
            <Icon icon="tabler:alert-triangle-filled" width="14" height="14" :aria-label="t('nodes.message')" />
          </DataTooltip>
        </div>
        <div
          class="flex items-center justify-end gap-1 text-[11px] font-semibold"
          :class="props.node.online ? 'text-emerald-700 dark:text-emerald-300' : 'text-destructive'"
          data-node-online-status
        >
          <button
            type="button"
            class="mr-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-slate-500/10 hover:text-amber-500"
            :class="isFavorite && 'text-amber-500'"
            :aria-label="t(isFavorite ? 'nodes.unfavorite' : 'nodes.favorite', { name: props.node.name })"
            :title="t(isFavorite ? 'common.unfavorite' : 'common.favorite')"
            @click.stop="toggleFavorite"
            @keydown.stop
          >
            <Icon :icon="isFavorite ? 'tabler:star-filled' : 'tabler:star'" width="14" height="14" />
          </button>
          <span class="relative size-2 shrink-0" data-node-online-dot>
            <span class="absolute inset-0 rounded-full" :class="props.node.online ? 'bg-emerald-500 dark:bg-emerald-400' : 'bg-destructive'" />
            <span
              v-if="!props.reduceMotion && props.node.online"
              class="absolute inset-0 animate-ping rounded-full bg-emerald-500 opacity-55 dark:bg-emerald-400"
            />
          </span>
          <span>{{ props.node.online ? '在线' : '离线' }}</span>
        </div>
        <div class="col-span-2 col-start-2 flex min-w-0 items-center gap-1.5 text-muted-foreground">
          <img :src="getOSImage(props.node.os)" :alt="osDisplayName" class="size-3.5 shrink-0">
          <span
            class="min-w-0 whitespace-nowrap leading-none"
            :class="osNameClass"
            :title="osDisplayName"
          >
            {{ osDisplayName }}
          </span>
          <span class="shrink-0 text-[10px]" aria-hidden="true">·</span>
          <span class="shrink-0 text-[10px]">{{ props.node.arch || '-' }}</span>
          <div class="ml-auto flex shrink-0 items-center justify-end gap-1">
            <span
              v-if="supportsIPv4"
              class="inline-flex items-center gap-0.5 rounded-full border border-selection/30 bg-selection/12 px-1.5 py-px text-[9px] font-semibold text-selection"
              aria-label="支持 IPv4"
              title="支持 IPv4"
            >
              <span class="size-1 rounded-full bg-current" aria-hidden="true" />
              V4
            </span>
            <span
              v-if="supportsIPv6"
              class="inline-flex items-center gap-0.5 rounded-full border border-selection/30 bg-selection/12 px-1.5 py-px text-[9px] font-semibold text-selection"
              aria-label="支持 IPv6"
              title="支持 IPv6"
            >
              <span class="size-1 rounded-full bg-current" aria-hidden="true" />
              V6
            </span>
          </div>
        </div>
      </div>
    </template>

    <template #default>
      <div class="node-card-body relative flex flex-col" :class="nodeCardGapClass">
        <div class="flex flex-col gap-3">
          <div class="flex flex-col gap-1.5">
            <div class="flex items-baseline justify-between gap-3 text-xs">
              <NodeMetricLabel metric="cpu" />
              <span class="font-medium tabular-nums text-violet-700 dark:text-violet-300/90">{{ cpuPercentage.toFixed(1) }}%</span>
            </div>
            <ProgressThin :percentage="cpuPercentage" :status="cpuStatus" :height="5" />
          </div>

          <div class="flex flex-col gap-1.5">
            <div class="flex items-baseline justify-between gap-3 text-xs">
              <NodeMetricLabel metric="memory" />
              <span class="min-w-0 truncate text-right tabular-nums">
                <strong class="font-medium text-rose-700 dark:text-rose-300/90">{{ memPercentage.toFixed(1) }}%</strong>
                <span class="ml-1 text-muted-foreground">
                  {{ formatBytes(props.node.ram ?? 0) }} / {{ formatBytes(props.node.mem_total ?? 0) }}
                </span>
              </span>
            </div>
            <ProgressThin :percentage="memPercentage" :status="memStatus" :height="5" />
          </div>

          <div class="flex flex-col gap-1.5">
            <div class="flex items-baseline justify-between gap-3 text-xs">
              <NodeMetricLabel metric="disk" />
              <span class="min-w-0 truncate text-right tabular-nums">
                <strong class="font-medium text-amber-700 dark:text-warning/90">{{ diskPercentage.toFixed(1) }}%</strong>
                <span class="ml-1 text-muted-foreground">
                  {{ formatBytes(props.node.disk ?? 0) }} / {{ formatBytes(props.node.disk_total ?? 0) }}
                </span>
              </span>
            </div>
            <ProgressThin :percentage="diskPercentage" :status="diskStatus" :height="5" />
          </div>

          <div class="flex flex-col gap-1.5">
            <div class="flex items-baseline justify-between gap-3 text-xs">
              <NodeMetricLabel metric="traffic" />
              <span class="min-w-0 truncate text-right tabular-nums">
                <strong class="font-medium text-sky-700 dark:text-sky-300/90">
                  {{ hasTrafficLimit(props.node) ? `${trafficPercentage.toFixed(1)}%` : '∞' }}
                </strong>
                <span class="ml-1 text-muted-foreground">
                  {{ trafficUsageText }}
                </span>
              </span>
            </div>
            <ProgressThin :percentage="trafficPercentage" :status="trafficStatus" :height="5" />
          </div>
        </div>

        <div v-if="pingItems.length" class="node-card-section-divider flex min-w-0 flex-col gap-1.5 border-t pt-3">
          <div class="flex items-center justify-between px-1">
            <NodeMetricLabel metric="ping" />
            <div class="flex items-center gap-1 text-[11px] text-muted-foreground">
              <select
                v-model.number="appStore.homePingHours"
                class="h-7 cursor-pointer rounded-lg border border-white/10 bg-background/30 px-2 text-[10px] font-semibold text-foreground outline-none transition-colors hover:bg-background/55 focus-visible:ring-2 focus-visible:ring-ring"
                aria-label="首页延迟时间范围"
                title="选择首页延迟历史时间范围"
                @click.stop
                @keydown.stop
              >
                <option v-for="hours in appStore.HOME_PING_HOUR_OPTIONS" :key="hours" :value="hours">
                  {{ hours }}H
                </option>
              </select>
              <span>· {{ pingItems.length }} 条</span>
            </div>
          </div>
          <div class="grid px-1 text-[10px] font-medium text-muted-foreground" :class="pingGridClass">
            <span>任务</span>
            <span class="text-right">延迟</span>
            <span class="text-right">丢包</span>
          </div>
          <button
            v-for="item in pingItems"
            :key="item.id"
            type="button"
            class="group grid min-w-0 items-center gap-y-1 rounded-md px-1 py-1 text-left transition-colors hover:bg-background/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            :class="pingGridClass"
            :data-three-net-task="item.id"
            :aria-label="`${item.name}，延迟 ${item.failed ? '0 ms' : item.latency}，丢包 ${item.loss}`"
            @click.stop="emit('pingClick')"
            @keydown.stop
          >
            <span class="flex min-w-0 items-center gap-1.5">
              <span class="size-1.5 shrink-0 rounded-full bg-selection" />
              <span class="truncate text-[11px] font-medium">{{ item.name }}</span>
            </span>
            <span class="truncate text-right text-[11px] font-semibold tabular-nums text-warning">{{ item.failed ? '0 ms' : item.latency }}</span>
            <span class="truncate text-right text-[11px] font-semibold tabular-nums">{{ item.loss }}</span>
            <span aria-hidden="true" />
            <span
              v-for="metric in (['latency', 'loss'] as const)" :key="metric"
              :data-node-ping-bars="`task-${item.id}-${metric}`"
              class="grid h-2 min-w-0 items-end gap-px opacity-80 transition-opacity group-hover:opacity-100"
              :style="{ gridTemplateColumns: `repeat(${pingBars(item, metric).length}, minmax(0, 1fr))` }"
            >
              <DataTooltip
                v-for="bar in pingBars(item, metric)" :key="bar.key"
                placement="top" :content="bar.tooltip" class="h-full w-full"
              >
                <span class="block h-full w-full rounded-[1px]" :class="bar.className" />
              </DataTooltip>
            </span>
          </button>
        </div>

        <div class="node-card-section-divider node-card-summary-grid grid grid-cols-2 gap-1.5 border-t pt-2.5">
          <div
            class="node-card-status-panel grid min-w-0 grid-cols-[2rem_minmax(0,1fr)] overflow-hidden rounded-lg border"
            :data-status="trafficSummaryTone"
            data-summary-kind="traffic"
            data-node-traffic-summary
          >
            <div class="node-card-status-panel__label flex items-center justify-center px-1 py-1.5 text-center text-[10px] font-semibold leading-3.5 text-foreground/85">
              <span>累计<br>流量</span>
            </div>
            <div class="node-card-status-panel__value flex min-w-0 flex-col justify-center gap-0.5 px-1.5 py-1.5 text-[10px] font-normal tabular-nums">
              <div class="flex min-w-0 items-center gap-1">
                <Icon icon="tabler:upload" width="11" height="11" class="shrink-0" />
                <span class="min-w-0 whitespace-nowrap">{{ formatBytes(props.node.net_total_up ?? 0) }}</span>
              </div>
              <div class="flex min-w-0 items-center gap-1">
                <Icon icon="tabler:download" width="11" height="11" class="shrink-0" />
                <span class="min-w-0 whitespace-nowrap">{{ formatBytes(props.node.net_total_down ?? 0) }}</span>
              </div>
            </div>
          </div>

          <div
            class="node-card-status-panel grid min-w-0 grid-cols-[2rem_minmax(0,1fr)] overflow-hidden rounded-lg border"
            :data-status="renewalSummaryTone"
            data-summary-kind="renewal"
            data-node-renewal-summary
          >
            <div class="node-card-status-panel__label flex items-center justify-center px-1 py-1.5 text-center text-[10px] font-semibold leading-3.5 text-foreground/85">
              <span>续费<br>信息</span>
            </div>
            <div class="flex min-w-0 flex-col justify-center gap-0.5 px-1.5 py-1.5 text-[10px] font-normal tabular-nums">
              <div class="node-card-renewal-price whitespace-nowrap">
                {{ renewalPriceText }}
              </div>
              <div class="node-card-status-panel__value whitespace-nowrap">
                {{ remainingTimeText === '-' ? '-' : `剩余 ${remainingTimeText}` }}
              </div>
            </div>
          </div>
        </div>

        <div class="node-card-section-divider flex min-w-0 items-center justify-between gap-3 border-t pt-3 text-xs">
          <span class="flex min-w-0 items-center gap-2 tabular-nums">
            <span class="flex min-w-0 items-center gap-0.5 text-rose-700 dark:text-rose-300/90">
              <Icon icon="tabler:arrow-up" width="14" height="14" class="shrink-0" />
              <span class="truncate">{{ formatBytesPerSecond(props.node.net_out ?? 0) }}</span>
            </span>
            <span class="flex min-w-0 items-center gap-0.5 text-cyan-700 dark:text-cyan-300/90">
              <Icon icon="tabler:arrow-down" width="14" height="14" class="shrink-0" />
              <span class="truncate">{{ formatBytesPerSecond(props.node.net_in ?? 0) }}</span>
            </span>
          </span>
          <span class="flex shrink-0 items-center gap-1 text-muted-foreground tabular-nums">
            <Icon icon="tabler:clock-hour-4" width="14" height="14" />
            {{ uptimeText }}
          </span>
        </div>

        <div
          v-if="!props.node.online"
          class="absolute inset-0 z-10 flex flex-col items-center justify-center rounded-lg bg-black/30 backdrop-blur-[2px]"
        >
          <div class="text-sm font-semibold text-destructive">
            {{ t('common.offline') }}
          </div>
          <div class="mt-1 text-[11px] text-muted-foreground">
            {{ offlineTime }}
          </div>
        </div>
      </div>
    </template>
  </CardX>
</template>

<style scoped>
.node-card-glass {
  container-type: inline-size;
}

.node-card-section-divider {
  border-color: color-mix(in oklab, var(--foreground) 10%, transparent);
}

.node-card-status-panel {
  --node-summary-rgb: 51 65 85;
  --node-summary-value-color: color-mix(in oklab, var(--foreground) 72%, transparent);
  border-color: rgb(var(--node-summary-rgb) / 0.32);
  background-color: rgb(var(--node-summary-rgb) / 0.065);
}

.node-card-status-panel[data-status='success'] {
  --node-summary-rgb: 4 120 87;
  --node-summary-value-color: rgb(4 120 87);
}

.node-card-status-panel[data-status='warning'] {
  --node-summary-rgb: 180 83 9;
  --node-summary-value-color: rgb(180 83 9);
}

.node-card-status-panel[data-status='danger'] {
  --node-summary-rgb: 190 18 60;
  --node-summary-value-color: rgb(190 18 60);
}

.node-card-status-panel__value {
  color: var(--node-summary-value-color);
  font-weight: 600;
}

.node-card-renewal-price {
  color: var(--node-summary-value-color);
  font-weight: 600;
}

:global(.dark) .node-card-status-panel {
  --node-summary-rgb: 148 163 184;
  border-color: rgb(var(--node-summary-rgb) / 0.26);
  background-color: rgb(var(--node-summary-rgb) / 0.07);
}

:global(.dark) .node-card-status-panel[data-status='success'] {
  --node-summary-rgb: 110 231 183;
  --node-summary-value-color: rgb(110 231 183);
}

:global(.dark) .node-card-status-panel[data-status='warning'] {
  --node-summary-rgb: 253 224 71;
  --node-summary-value-color: rgb(253 224 71);
}

:global(.dark) .node-card-status-panel[data-status='danger'] {
  --node-summary-rgb: 253 164 175;
  --node-summary-value-color: rgb(253 164 175);
}

@container (max-width: 250px) {
  .node-card-summary-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
