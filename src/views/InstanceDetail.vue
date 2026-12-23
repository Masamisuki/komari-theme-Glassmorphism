<script setup lang="ts">
import type { MessageKey } from '@/i18n'
import type { DetailMetricCardKey } from '@/stores/app'
import type { CurrencyCode } from '@/utils/financeHelper'
import { Icon } from '@iconify/vue'
import { computed, defineAsyncComponent, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import ProviderIcon from '@/components/ProviderIcon.vue'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { CardX } from '@/components/ui/card-x'
import { DataTooltip } from '@/components/ui/data-tooltip'
import { Empty } from '@/components/ui/empty'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { t } from '@/i18n'
import { useAppStore } from '@/stores/app'
import { useNodesStore } from '@/stores/nodes'
import { getPassMarkCpuLookupUrl } from '@/utils/cpuBenchmark'
import * as financeHelper from '@/utils/financeHelper'
import { gpuUsageFromStatus } from '@/utils/gpuHelper'
import { formatBytesPerSecondWithConfig, formatBytesWithConfig, formatDateTime, formatUptimeWithFormat } from '@/utils/helper'
import { getTrafficUsed, hasTrafficLimit } from '@/utils/nodeMetricsHelper'
import { getOSImage, getOSName } from '@/utils/osImageHelper'
import { getRegionCode, getRegionDisplayName } from '@/utils/regionHelper'
import { formatPrice, formatPriceWithCycle, getBillingCycleText, getExpireStatus, getExpireText, isFreePrice, parseTags } from '@/utils/tagHelper'

const LoadChart = defineAsyncComponent(() => import('@/components/LoadChart.vue'))
const PingChart = defineAsyncComponent(() => import('@/components/PingChart.vue'))

const route = useRoute()
const router = useRouter()
const appStore = useAppStore()
const nodesStore = useNodesStore()
const exchangeRates = ref(financeHelper.DEFAULT_EXCHANGE_RATES)
const financeCurrency = ref<CurrencyCode>('CNY')

onMounted(async () => {
  financeCurrency.value = financeHelper.getStoredFinanceCurrency()
  const { rates } = await financeHelper.getDailyExchangeRates()
  exchangeRates.value = rates
})
const activeDetailSection = ref<'load' | 'ping'>('ping')
const data = computed(() => nodesStore.visibleNodesByUuid.get(String(route.params.id)))
const detailNodes = computed(() => nodesStore.visibleNodes)
const detailNodeIndex = computed(() => detailNodes.value.findIndex(node => node.uuid === data.value?.uuid))
const isFavoriteNode = computed(() => data.value ? appStore.isFavoriteNode(data.value.uuid) : false)
const cpuBenchmarkUrl = computed(() => getPassMarkCpuLookupUrl(data.value?.cpu_name ?? ''))

const formatBytes = (bytes: number) => formatBytesWithConfig(bytes, appStore.byteDecimals)
const formatBytesPerSecond = (bytes: number) => formatBytesPerSecondWithConfig(bytes, appStore.byteDecimals)
const formatUptime = (seconds: number) => formatUptimeWithFormat(seconds, 'minute')
const getRegionAltText = (region: string) => getRegionDisplayName(region) || getRegionCode(region)
const customTags = computed(() => parseTags(data.value?.tags).map(tag => tag.text))
const ipSupport = computed(() => {
  const protocols: string[] = []
  if (data.value?.ipv4)
    protocols.push('IPv4')
  if (data.value?.ipv6)
    protocols.push('IPv6')
  return protocols
})

interface InfoItem {
  label: string
  value: string
  icon: string
  wide?: boolean
}

const hardwareInfo = computed<InfoItem[]>(() => {
  const node = data.value
  if (!node)
    return []

  const items: InfoItem[] = [
    {
      label: 'CPU',
      value: `${node.cpu_name || '-'}${node.cpu_cores > 0 ? ` (x${node.cpu_cores})` : ''}`,
      icon: 'tabler:cpu',
    },
    { label: '架构', value: node.arch || '-', icon: 'tabler:binary-tree' },
    { label: '虚拟化', value: node.virtualization || '-', icon: 'tabler:server-2' },
  ]

  if ((node.cpu_physical_cores ?? 0) > 0) {
    items.push({
      label: '物理核心',
      value: `${node.cpu_physical_cores} 核`,
      icon: 'tabler:cpu-2',
    })
  }

  const gpuName = node.gpu_name?.trim()
  if (gpuName && gpuName.toLowerCase() !== 'none')
    items.push({ label: 'GPU', value: gpuName, icon: 'tabler:device-desktop-analytics', wide: true })

  return items
})

const systemInfo = computed<InfoItem[]>(() => {
  const node = data.value
  if (!node)
    return []

  return [
    { label: '操作系统', value: getOSName(node.os), icon: 'tabler:device-desktop' },
    { label: '内核版本', value: node.kernel_version || '-', icon: 'tabler:code' },
    { label: '运行时间', value: formatUptime(node.uptime ?? 0), icon: 'tabler:clock-up' },
    {
      label: '最后上报',
      value: node.status_updated_at || node.time
        ? formatDateTime(node.status_updated_at || node.time)
        : '-',
      icon: 'tabler:clock-check',
    },
  ]
})

const storageInfo = computed<InfoItem[]>(() => {
  const node = data.value
  if (!node)
    return []

  return [
    { label: '内存', value: formatBytes(node.mem_total ?? 0), icon: 'tabler:device-sd-card' },
    { label: '交换内存', value: formatBytes(node.swap_total ?? 0), icon: 'tabler:switch-3' },
    { label: '硬盘', value: formatBytes(node.disk_total ?? 0), icon: 'tabler:server-2' },
  ]
})

const networkInfo = computed<InfoItem[]>(() => {
  const node = data.value
  if (!node)
    return []

  const trafficUsed = getTrafficUsed(node)
  const trafficLimit = hasTrafficLimit(node) ? formatBytes(node.traffic_limit) : '∞'

  return [
    {
      label: '总流量',
      value: `↑ ${formatBytes(node.net_total_up ?? 0)}  ↓ ${formatBytes(node.net_total_down ?? 0)} · ${formatBytes(trafficUsed)} / ${trafficLimit}`,
      icon: 'tabler:arrows-transfer-up-down',
    },
    {
      label: '网络速率',
      value: `↑ ${formatBytesPerSecond(node.net_out ?? 0)}  ↓ ${formatBytesPerSecond(node.net_in ?? 0)}`,
      icon: 'tabler:gauge',
    },
  ]
})

const showPrice = computed(() => appStore.privateFeaturesAllowed || !appStore.hidePriceWhenLoggedOut)

interface MetricCard {
  key: DetailMetricCardKey
  label: MessageKey
  value: string
  unit?: string
  icon: string
  valueClass?: string
  tooltip?: string
}

const MONTH_DAYS = 30
const EXPIRES_IN_SUFFIX_REGEX = /^(\d+)\s*(天|days?)$/i
const CURRENCY_SUFFIX_REGEX = /^(\S.*\S)\s+([A-Z]{3})$/

function formatNodeAmount(amount: number, currency: string): string {
  if (!Number.isFinite(amount) || amount <= 0)
    return formatPrice(0, currency)
  const fractionDigits = Math.abs(amount) >= 100 ? 0 : 2
  const normalizedAmount = Number(amount.toFixed(fractionDigits))
  return formatPrice(normalizedAmount, currency)
}

function calculateMonthlyAverageCost(price: number, billingCycle: number): number | null {
  const normalizedPrice = Number(price)
  const normalizedCycle = Number(billingCycle)
  if (!Number.isFinite(normalizedPrice) || normalizedPrice <= 0)
    return 0
  if (!Number.isFinite(normalizedCycle) || normalizedCycle <= 0)
    return null
  return normalizedPrice / normalizedCycle * MONTH_DAYS
}

function splitMetricValue(value: string): { value: string, unit?: string } {
  const cycleIndex = value.indexOf(' / ')
  if (cycleIndex > -1)
    return { value: value.slice(0, cycleIndex), unit: value.slice(cycleIndex) }
  const expiresInMatch = value.match(EXPIRES_IN_SUFFIX_REGEX)
  if (expiresInMatch)
    return { value: expiresInMatch[1] ?? value, unit: expiresInMatch[2] ?? undefined }
  const currencyMatch = value.match(CURRENCY_SUFFIX_REGEX)
  if (currencyMatch)
    return { value: currencyMatch[1] ?? value, unit: currencyMatch[2] ?? undefined }
  return { value }
}

const nodePriceText = computed(() => {
  if (!data.value)
    return '-'
  if (Number(data.value.price) <= 0)
    return formatPrice(0, data.value.currency)
  return formatPriceWithCycle(data.value.price, data.value.billing_cycle, data.value.currency)
})

const monthlyAverageCostText = computed(() => {
  if (!data.value)
    return '-'
  if (isFreePrice(data.value.price))
    return formatPrice(data.value.price, data.value.currency)
  const monthlyAverageCost = calculateMonthlyAverageCost(data.value.price, data.value.billing_cycle)
  if (monthlyAverageCost === null)
    return t('detail.unavailable')
  return `${formatNodeAmount(monthlyAverageCost, data.value.currency)} / ${getBillingCycleText(MONTH_DAYS)}`
})

const remainingTimeText = computed(() => {
  if (!data.value?.expired_at)
    return '-'
  return getExpireText(data.value.expired_at)
})

const remainingValueText = computed(() => {
  if (!data.value)
    return '-'
  if (isFreePrice(data.value.price))
    return t('common.unavailable')
  const remainingValueCNY = financeHelper.calculateRemainingValueCNY(data.value, exchangeRates.value)
  const targetRate = exchangeRates.value[financeCurrency.value] || 1
  const formattedValue = financeHelper.formatFinanceAmount(remainingValueCNY * targetRate, financeCurrency.value)
  return `${formattedValue.symbol}${formattedValue.value}`
})

const remainingTimeValueClass = computed(() => {
  if (!data.value?.expired_at)
    return ''
  const status = getExpireStatus(data.value.expired_at)
  if (status === 'expired' || status === 'critical')
    return 'text-destructive'
  if (status === 'warning')
    return 'text-orange-600 dark:text-orange-400'
  if (status === 'long_term')
    return 'text-muted-foreground'
  return 'text-emerald-600 dark:text-emerald-400'
})

function usagePercentage(used: number, total: number): number | null {
  if (!Number.isFinite(used) || !Number.isFinite(total) || total <= 0)
    return null
  return Math.min(100, Math.max(0, used / total * 100))
}

function splitMeasurement(value: string): { value: string, unit?: string } {
  const separatorIndex = value.lastIndexOf(' ')
  if (separatorIndex <= 0)
    return { value }
  return {
    value: value.slice(0, separatorIndex),
    unit: value.slice(separatorIndex + 1),
  }
}

function getDetailMetricCard(key: DetailMetricCardKey): MetricCard {
  const node = data.value
  const masked = !showPrice.value
  const nodePrice = splitMetricValue(nodePriceText.value)
  const monthlyAverageCost = splitMetricValue(monthlyAverageCostText.value)
  const remainingTime = splitMetricValue(remainingTimeText.value)
  const remainingValue = splitMetricValue(remainingValueText.value)
  const memoryUsage = usagePercentage(node?.ram ?? 0, node?.mem_total ?? 0)
  const swapUsage = usagePercentage(node?.swap ?? 0, node?.swap_total ?? 0)
  const diskUsage = usagePercentage(node?.disk ?? 0, node?.disk_total ?? 0)
  const nodeTrafficUsed = (() => {
    const up = node?.net_total_up ?? 0
    const down = node?.net_total_down ?? 0
    switch (node?.traffic_limit_type) {
      case 'up': return up
      case 'down': return down
      case 'min': return Math.min(up, down)
      case 'max': return Math.max(up, down)
      case 'sum':
      default: return up + down
    }
  })()
  const nodeTrafficLimit = node?.traffic_limit ?? 0
  const nodeHasTrafficLimit = nodeTrafficLimit > 0
  const nodeTrafficPercentage = nodeHasTrafficLimit
    ? Math.min(nodeTrafficUsed / nodeTrafficLimit * 100, 100)
    : 0

  switch (key) {
    case 'nodePrice':
      return { key, label: 'detail.nodePrice', value: masked ? '***' : nodePrice.value, unit: masked ? undefined : nodePrice.unit, icon: 'tabler:cash' }
    case 'monthlyCost':
      return { key, label: 'detail.monthlyCost', value: masked ? '***' : monthlyAverageCost.value, unit: masked ? undefined : monthlyAverageCost.unit, icon: 'tabler:receipt-2' }
    case 'remainingTime':
      return { key, label: 'detail.remainingTime', value: remainingTime.value, unit: remainingTime.unit, icon: 'tabler:calendar-dollar', valueClass: remainingTimeValueClass.value }
    case 'remainingValue':
      return { key, label: 'common.remainingValue', value: masked ? '***' : remainingValue.value, unit: masked ? undefined : remainingValue.unit, icon: 'tabler:coins' }
    case 'cpuUsage':
      return { key, label: 'common.cpuUsage', value: (node?.cpu ?? 0).toFixed(1), unit: '%', icon: 'tabler:cpu' }
    case 'gpuUsage': {
      const gpu = gpuUsageFromStatus(node)
      const hasGpu = Boolean(node?.gpu_name?.trim()) || gpu > 0
      return { key, label: 'common.gpuUsage', value: hasGpu ? gpu.toFixed(1) : '-', unit: hasGpu ? '%' : undefined, icon: 'tabler:device-desktop-analytics', tooltip: node?.gpu_name?.trim() || undefined }
    }
    case 'memoryUsage':
      return { key, label: 'detail.memoryUsage', value: memoryUsage === null ? '-' : memoryUsage.toFixed(1), unit: memoryUsage === null ? undefined : '%', icon: 'icon-park-outline:memory', tooltip: `${formatBytes(node?.ram ?? 0)} / ${formatBytes(node?.mem_total ?? 0)}` }
    case 'swapUsage':
      return { key, label: 'common.swap', value: swapUsage === null ? '-' : swapUsage.toFixed(1), unit: swapUsage === null ? undefined : '%', icon: 'icon-park-outline:switch', tooltip: `${formatBytes(node?.swap ?? 0)} / ${formatBytes(node?.swap_total ?? 0)}` }
    case 'diskUsage':
      return { key, label: 'detail.diskUsage', value: diskUsage === null ? '-' : diskUsage.toFixed(1), unit: diskUsage === null ? undefined : '%', icon: 'tabler:server-2', tooltip: `${formatBytes(node?.disk ?? 0)} / ${formatBytes(node?.disk_total ?? 0)}` }
    case 'load':
      return { key, label: 'common.systemLoad', value: (node?.load ?? 0).toFixed(2), unit: '1m', icon: 'tabler:chart-line', tooltip: `5m ${(node?.load5 ?? 0).toFixed(2)} / 15m ${(node?.load15 ?? 0).toFixed(2)}` }
    case 'temperature': {
      const temperature = node?.temp ?? 0
      return { key, label: 'common.temperature', value: temperature > 0 ? temperature.toFixed(1) : '-', unit: temperature > 0 ? '°C' : undefined, icon: 'tabler:temperature' }
    }
    case 'processes':
      return { key, label: 'common.processes', value: Math.round(node?.process ?? 0).toLocaleString(appStore.lang), icon: 'tabler:list-numbers' }
    case 'connections':
      return { key, label: 'common.connections', value: Math.round((node?.connections ?? 0) + (node?.connections_udp ?? 0)).toLocaleString(appStore.lang), icon: 'tabler:plug-connected', tooltip: `TCP ${node?.connections ?? 0} / UDP ${node?.connections_udp ?? 0}` }
    case 'uptime':
      return { key, label: 'common.uptime', value: formatUptime(node?.uptime ?? 0), icon: 'tabler:clock-up' }
    case 'uploadSpeed': {
      const speed = splitMeasurement(formatBytesPerSecond(node?.net_out ?? 0))
      return { key, label: 'common.upload', value: speed.value, unit: speed.unit, icon: 'tabler:chevrons-up' }
    }
    case 'downloadSpeed': {
      const speed = splitMeasurement(formatBytesPerSecond(node?.net_in ?? 0))
      return { key, label: 'common.download', value: speed.value, unit: speed.unit, icon: 'tabler:chevrons-down' }
    }
    case 'totalTraffic': {
      const traffic = splitMeasurement(formatBytes((node?.net_total_up ?? 0) + (node?.net_total_down ?? 0)))
      return { key, label: 'common.cumulativeTraffic', value: traffic.value, unit: traffic.unit, icon: 'tabler:arrows-transfer-up-down', tooltip: `↑ ${formatBytes(node?.net_total_up ?? 0)} / ↓ ${formatBytes(node?.net_total_down ?? 0)}` }
    }
    case 'trafficQuota':
      return {
        key,
        label: 'common.trafficQuota',
        value: nodeHasTrafficLimit ? nodeTrafficPercentage.toFixed(1) : '∞',
        unit: nodeHasTrafficLimit ? '%' : undefined,
        icon: 'tabler:gauge',
        tooltip: nodeHasTrafficLimit ? `${formatBytes(nodeTrafficUsed)} / ${formatBytes(nodeTrafficLimit)}` : t('common.unlimitedTraffic'),
      }
    default:
      return { key: 'cpuUsage', label: 'common.cpuUsage', value: (node?.cpu ?? 0).toFixed(1), unit: '%', icon: 'tabler:cpu' }
  }
}

const metricCards = computed<MetricCard[]>(() => appStore.detailMetricCardOrder.map(getDetailMetricCard))

function navigateDetailNode(offset: number): void {
  const nodes = detailNodes.value
  const index = detailNodeIndex.value
  if (nodes.length < 2 || index < 0)
    return
  const target = nodes[(index + offset + nodes.length) % nodes.length]
  if (target)
    void router.push({ name: 'instance-detail', params: { id: target.uuid } })
}

function selectDetailNode(event: Event): void {
  const uuid = (event.target as HTMLSelectElement).value
  if (uuid && uuid !== data.value?.uuid)
    void router.push({ name: 'instance-detail', params: { id: uuid } })
}

function toggleCurrentFavorite(): void {
  if (data.value)
    appStore.toggleFavoriteNode(data.value.uuid)
}

watch(data, () => {
  activeDetailSection.value = 'ping'
}, { immediate: true })
</script>

<template>
  <div class="instance-detail space-y-4 pb-6">
    <div v-if="!data" class="p-4">
      <CardX>
        <Empty description="节点不存在或已被删除">
          <template #extra>
            <Button @click="router.push('/')">
              返回首页
            </Button>
          </template>
        </Empty>
      </CardX>
    </div>

    <template v-else>
      <header class="mx-4 flex min-w-0 flex-wrap items-center gap-3 rounded-xl border border-white/10 bg-card/45 p-3 shadow-[0_20px_55px_-38px_rgba(0,0,0,0.95)] backdrop-blur-xl sm:p-4">
        <Button variant="ghost" size="icon-sm" class="shrink-0 bg-background/35 hover:bg-background/65" aria-label="返回首页" @click="router.push('/')">
          <Icon icon="tabler:arrow-left" width="16" height="16" />
        </Button>
        <img
          v-if="data.region"
          :src="`/images/flags/${getRegionCode(data.region)}.svg`"
          :alt="getRegionAltText(data.region)"
          class="h-8 w-11 shrink-0 rounded object-cover shadow-sm"
        >
        <div class="min-w-0 flex-1">
          <div class="flex min-w-0 flex-wrap items-center gap-2">
            <h1 class="min-w-0 truncate text-lg font-bold tracking-tight sm:text-xl">
              {{ data.name }}
            </h1>
            <ProviderIcon :name="data.name" :tags="data.tags" :size="18" />
            <Badge :variant="data.online ? 'default' : 'destructive'" class="shrink-0 !rounded-md text-[11px]">
              {{ data.online ? '在线' : '离线' }}
            </Badge>
          </div>
          <div class="mt-1 flex min-w-0 items-center gap-1.5 text-[11px] text-muted-foreground sm:text-xs">
            <img :src="getOSImage(data.os)" :alt="getOSName(data.os)" class="size-3.5 shrink-0">
            <span class="truncate">{{ getOSName(data.os) }}</span>
            <span aria-hidden="true">·</span>
            <span class="shrink-0">{{ data.arch || '-' }}</span>
          </div>
        </div>
        <div v-if="ipSupport.length || (appStore.nodeTagsVisible && customTags.length)" class="flex max-w-full flex-wrap justify-end gap-1">
          <Badge
            v-for="protocol in ipSupport"
            :key="protocol"
            variant="outline"
            class="rounded-md border-emerald-500/20 bg-emerald-500/8 px-1.5 py-0 text-[10px] text-emerald-300"
          >
            {{ protocol }}
          </Badge>
          <Badge
            v-for="tag in (appStore.nodeTagsVisible ? customTags : [])"
            :key="tag"
            variant="outline"
            class="rounded-md border-white/10 px-1.5 py-0 text-[10px] text-muted-foreground"
          >
            {{ tag }}
          </Badge>
        </div>
        <div class="ml-auto flex max-w-full items-center gap-0.5 rounded-lg bg-background/35 p-1">
          <Button
            variant="ghost"
            size="icon-sm"
            class="size-7 shrink-0 rounded-md shadow-none"
            :class="isFavoriteNode && 'text-amber-500'"
            :aria-label="isFavoriteNode ? '取消收藏当前节点' : '收藏当前节点'"
            :title="isFavoriteNode ? '取消收藏' : '收藏节点'"
            @click="toggleCurrentFavorite"
          >
            <Icon :icon="isFavoriteNode ? 'tabler:star-filled' : 'tabler:star'" width="14" height="14" />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            class="size-7 shrink-0 rounded-md shadow-none"
            :disabled="detailNodes.length < 2"
            aria-label="上一个节点"
            title="上一个节点"
            @click="navigateDetailNode(-1)"
          >
            <Icon icon="tabler:chevron-left" width="14" height="14" />
          </Button>
          <select
            :value="data.uuid"
            class="h-7 min-w-0 max-w-34 rounded-md border-0 bg-transparent px-1 text-xs text-foreground outline-none sm:max-w-48"
            aria-label="切换节点"
            @change="selectDetailNode"
          >
            <option v-for="node in detailNodes" :key="node.uuid" :value="node.uuid">
              {{ node.name }}
            </option>
          </select>
          <Button
            variant="ghost"
            size="icon-sm"
            class="size-7 shrink-0 rounded-md shadow-none"
            :disabled="detailNodes.length < 2"
            aria-label="下一个节点"
            title="下一个节点"
            @click="navigateDetailNode(1)"
          >
            <Icon icon="tabler:chevron-right" width="14" height="14" />
          </Button>
        </div>
      </header>

      <!-- 可配置指标卡（上游功能，GlassOps 卡片样式） -->
      <div class="px-4 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
        <CardX
          v-for="item in metricCards" :key="item.key" hoverable size="small"
          class="group h-full rounded-xl border-white/9 bg-card/42 transition-all"
          content-class="h-full !p-3"
        >
          <DataTooltip
            as="div"
            placement="top"
            :content="item.tooltip"
            class="flex h-full min-h-10 md:min-h-18 w-full flex-col justify-between gap-3"
            content-class="max-w-[min(18rem,calc(100vw-2rem))] whitespace-pre-wrap break-words text-left"
          >
            <div class="flex items-center justify-between gap-2">
              <span class="text-xs font-medium tracking-wider text-muted-foreground">{{ t(item.label) }}</span>
              <Icon :icon="item.icon" :width="20" :height="20" class="text-slate-500/25 transition-colors group-hover:text-slate-500" />
            </div>
            <div class="min-w-0 space-y-1">
              <div class="flex min-w-0 items-baseline gap-1 truncate font-semibold leading-none" :class="item.valueClass">
                <span class="truncate text-base sm:text-2xl">{{ item.value }}</span>
                <span v-if="item.unit" class="shrink-0 text-[11px] font-medium text-muted-foreground sm:text-xs">{{ item.unit }}</span>
              </div>
            </div>
          </DataTooltip>
        </CardX>
      </div>

      <section class="grid grid-cols-1 gap-3 px-4 lg:grid-cols-2">
        <CardX title="硬件信息" size="small" class="h-full rounded-xl border-white/9 bg-card/42">
          <div class="grid grid-cols-1 gap-x-5 gap-y-4 min-[390px]:grid-cols-2">
            <div
              v-for="item in hardwareInfo"
              :key="item.label"
              class="min-w-0"
              :class="item.wide && 'min-[390px]:col-span-2'"
            >
              <div class="mb-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                <Icon :icon="item.icon" width="14" height="14" />
                <span>{{ item.label }}</span>
                <a
                  v-if="item.label === 'CPU'"
                  :href="cpuBenchmarkUrl"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="ml-auto inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] transition-colors hover:bg-background/60 hover:text-foreground"
                  title="在 PassMark 查询该 CPU 的公开 CPU Mark 跑分与排行"
                  @click.stop
                >
                  CPU Mark
                  <Icon icon="tabler:external-link" width="10" height="10" />
                </a>
              </div>
              <div class="break-words text-sm font-medium text-foreground/90">
                {{ item.value }}
              </div>
            </div>
          </div>
        </CardX>

        <CardX title="系统信息" size="small" class="h-full rounded-xl border-white/9 bg-card/42">
          <div class="grid grid-cols-1 gap-x-5 gap-y-4 min-[390px]:grid-cols-2">
            <div v-for="item in systemInfo" :key="item.label" class="min-w-0">
              <div class="mb-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                <Icon :icon="item.icon" width="14" height="14" />
                <span>{{ item.label }}</span>
              </div>
              <div class="flex min-w-0 items-center gap-2 break-words text-sm font-medium text-foreground/90">
                <img v-if="item.label === '操作系统'" :src="getOSImage(data.os)" :alt="getOSName(data.os)" class="size-5 shrink-0">
                <span class="break-words">{{ item.value }}</span>
              </div>
            </div>
          </div>
        </CardX>

        <CardX title="存储信息" size="small" class="h-full rounded-xl border-white/9 bg-card/42">
          <div class="grid grid-cols-1 gap-x-5 gap-y-4 min-[390px]:grid-cols-3">
            <div v-for="item in storageInfo" :key="item.label" class="min-w-0">
              <div class="mb-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                <Icon :icon="item.icon" width="14" height="14" />
                <span>{{ item.label }}</span>
              </div>
              <div class="break-words text-sm font-medium text-foreground/90">
                {{ item.value }}
              </div>
            </div>
          </div>
        </CardX>

        <CardX title="网络信息" size="small" class="h-full rounded-xl border-white/9 bg-card/42">
          <div class="grid grid-cols-1 gap-x-5 gap-y-4 min-[390px]:grid-cols-2">
            <div v-for="item in networkInfo" :key="item.label" class="min-w-0">
              <div class="mb-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                <Icon :icon="item.icon" width="14" height="14" />
                <span>{{ item.label }}</span>
              </div>
              <div class="break-words text-sm font-medium leading-relaxed text-foreground/90">
                {{ item.value }}
              </div>
            </div>
          </div>
        </CardX>
      </section>

      <Tabs v-model="activeDetailSection" class="px-4">
        <TabsList class="grid h-12 w-full grid-cols-2 gap-1 rounded-xl border-0 bg-card/48 p-1.5 shadow-inner backdrop-blur-xl">
          <TabsTrigger
            value="ping"
            class="detail-section-trigger h-9 rounded-lg !border-0 bg-transparent text-xs font-semibold text-muted-foreground shadow-none ring-0 transition-colors data-[state=active]:ring-0"
          >
            <Icon icon="tabler:timeline" width="14" height="14" />
            延迟
          </TabsTrigger>
          <TabsTrigger
            value="load"
            class="detail-section-trigger h-9 rounded-lg !border-0 bg-transparent text-xs font-semibold text-muted-foreground shadow-none ring-0 transition-colors data-[state=active]:ring-0"
          >
            <Icon icon="tabler:activity" width="14" height="14" />
            负载
          </TabsTrigger>
        </TabsList>
      </Tabs>

      <PingChart v-if="activeDetailSection === 'ping'" :uuid="data.uuid" class="px-4" />
      <LoadChart v-else :uuid="data.uuid" class="px-4" />
    </template>
  </div>
</template>
