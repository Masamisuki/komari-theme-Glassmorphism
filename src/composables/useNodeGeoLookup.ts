import type { useAppStore } from '@/stores/app'
import type { NodeData } from '@/stores/nodes'
import type { IpGeo } from '@/utils/ipGeoHelper'
import { computed, ref } from 'vue'
import { getNodeIps } from '@/services/provider.service'
import {
  countryCodesEquivalent,
  getCountryCodeFromRegion,
  isGeoConsistentWithRegion,
  isNonCountryRegionCode,
  normalizeCountryCode,
} from '@/utils/geoHelper'
import { isPublicIp } from '@/utils/ipAddress'
import { lookupIpGeo, setIpGeoProviderUrls } from '@/utils/ipGeoHelper'

/**
 * 节点 IP → 地理位置的共享查询状态。
 *
 * 地球与节点卡片国旗必须显示同一个国家，因此两者共用这一份查询结果和同一份
 * 主题设置（`ipGeoProviderUrls`），而不是各自走不同的数据源。查询本身按 IP 去重、
 * 带 localStorage 缓存，并遵循 `providerGeoLookup` 权限检查。
 */

const ipGeoMap = ref(new Map<string, IpGeo>())
/** 失败冷却按 IP + region 分开：region 变更后不被旧 region 的失败锁住。 */
const failedIpAttempts = new Map<string, number>()
let generation = 0
let providerSignature = ''

const IP_GEO_RETRY_INTERVAL_MS = 10 * 60 * 1000
/** 每批查询的 IP 数；实际在飞请求数由 ipGeoHelper 的全局信号量限制。 */
const IP_GEO_BATCH_SIZE = 8

/** 查询未完成时挂起本轮请求，供多个调用方共享同一次网络往返。 */
const pending = new Map<string, Promise<void>>()

function applyProviderUrls(appStore: ReturnType<typeof useAppStore>): void {
  const signature = JSON.stringify(appStore.ipGeoProviderUrls)
  if (signature !== providerSignature) {
    resetNodeGeoLookup()
    providerSignature = signature
  }
  setIpGeoProviderUrls(appStore.ipGeoProviderUrls)
}

function failedKey(ip: string, expectedCountryCode: string | null): string {
  return `${ip}:${expectedCountryCode ?? ''}`
}

/**
 * 同一 IP 被多个节点共用（或 region 不同）时只查一次：
 * 对照国家取票数最多的；票数相同优先具体国家（EU/UN 等非国家不做校验，
 * 用具体国家校验的结果对非国家 region 同样可用）。冷却中的对照国家让位给
 * 未冷却的，使 region 刚变更的节点能立即重查。
 */
function chooseExpectedCountryCode(
  ip: string,
  votes: Map<string | null, number>,
  now: number,
): string | null | undefined {
  const sorted = [...votes.entries()].sort((a, b) => {
    if (b[1] !== a[1])
      return b[1] - a[1]
    return Number(isNonCountryRegionCode(a[0])) - Number(isNonCountryRegionCode(b[0]))
  })
  for (const [code] of sorted) {
    const failedAt = failedIpAttempts.get(failedKey(ip, code))
    if (!failedAt || now - failedAt >= IP_GEO_RETRY_INTERVAL_MS)
      return code
  }
  return undefined
}

/**
 * 确保所有可见节点的 IP 地理位置已查询完成。
 * 权限不足、未登录或主题设置显式留空时直接返回，卡片与地球都回落到后台 region。
 */
export async function ensureNodeGeoLookup(appStore: ReturnType<typeof useAppStore>, nodes: NodeData[]): Promise<void> {
  applyProviderUrls(appStore)
  const current = generation

  if (appStore.ipGeoProviderUrls?.length === 0)
    return
  if (!appStore.privateFeaturesAllowed)
    return
  if (!await appStore.requireLoginPermission('providerGeoLookup', { force: false }))
    return
  if (current !== generation || !appStore.privateFeaturesAllowed)
    return

  // 同一批节点重复调用时复用上一次请求，避免并发重复查询。
  // 签名包含 region：region 变更后不复用旧一轮的结果。
  const signature = nodes
    .map(node => `${node.uuid}:${getCountryCodeFromRegion(node.region) ?? ''}:${getNodeIps(node).join(',')}`)
    .join('|')
  const existing = pending.get(signature)
  if (existing)
    return existing

  const task = (async () => {
    const now = Date.now()
    // 按 IP 聚合需求：同 IP 多节点/多 region 只发起一次竞速。
    const ipVotes = new Map<string, Map<string | null, number>>()
    for (const node of nodes) {
      const regionCode = getCountryCodeFromRegion(node.region)
      const candidates = getNodeIps(node).filter(isPublicIp)
      // 已有与当前 region 一致的结果就不用查；region 变更后旧结果不一致，
      // 必须重查，不能因为 IP 在 map 里就跳过。
      const resolved = candidates.some((ip) => {
        const geo = ipGeoMap.value.get(ip)
        return !!geo && isGeoConsistentWithRegion(regionCode, geo)
      })
      if (resolved)
        continue
      for (const ip of candidates) {
        let votes = ipVotes.get(ip)
        if (!votes) {
          votes = new Map()
          ipVotes.set(ip, votes)
        }
        votes.set(regionCode, (votes.get(regionCode) ?? 0) + 1)
      }
    }

    const requests: Array<{ ip: string, expectedCountryCode: string | null }> = []
    for (const [ip, votes] of ipVotes) {
      const expectedCountryCode = chooseExpectedCountryCode(ip, votes, now)
      if (expectedCountryCode !== undefined)
        requests.push({ ip, expectedCountryCode })
    }

    for (let i = 0; i < requests.length; i += IP_GEO_BATCH_SIZE) {
      const batch = requests.slice(i, i + IP_GEO_BATCH_SIZE)
      // v4/v6 候选并行查，不再一个超时才轮到下一个；
      // 总并发由 ipGeoHelper 的全局信号量封顶，不会一次打出几十个请求。
      const results = await Promise.all(batch.map(async ({ ip, expectedCountryCode }) => ({
        ip,
        expectedCountryCode,
        geo: await lookupIpGeo(ip, { expectedCountryCode }),
      })))

      if (current !== generation || !appStore.privateFeaturesAllowed)
        return
      const resolved = results.filter((result): result is typeof result & { geo: IpGeo } => result.geo !== null)
      for (const { ip, expectedCountryCode, geo } of results) {
        if (geo)
          failedIpAttempts.delete(failedKey(ip, expectedCountryCode))
        else
          failedIpAttempts.set(failedKey(ip, expectedCountryCode), Date.now())
      }

      if (resolved.length) {
        const next = new Map(ipGeoMap.value)
        for (const { ip, geo } of resolved)
          next.set(ip, geo)
        ipGeoMap.value = next
      }
    }
  })().finally(() => {
    if (pending.get(signature) === task)
      pending.delete(signature)
  })

  pending.set(signature, task)
  await task
}

/**
 * 已解析的 IP → 地理位置，未查询到的 IP 返回 undefined。
 * 与节点当前 region 国家冲突（或国家未知但坐标离 region 太远）的旧结果
 * 不返回，地球回落 region 国家级定位，等待按新 region 重查。
 */
export function getResolvedIpGeo(node: NodeData): IpGeo | undefined {
  const regionCode = getCountryCodeFromRegion(node.region)
  return getNodeIps(node)
    .map(ip => ipGeoMap.value.get(ip))
    .find(geo => !!geo && isGeoConsistentWithRegion(regionCode, geo))
}

/** 清空缓存，用于权限撤销或设置变更。 */
export function resetNodeGeoLookup(): void {
  generation++
  ipGeoMap.value = new Map()
  failedIpAttempts.clear()
  pending.clear()
}

/**
 * 节点的展示地区代码。
 *
 * 优先采用 IP 查询结果的国家，这样地球落点与卡片国旗来自同一次查询；
 * 查询尚未完成或失败时回落到后台下发的 `region`。
 * 等价组内（region=HK、在线报 CN）以 region 为准，避免国旗在组内翻来翻去；
 * EU/UN 等非国家 region 则采用在线结果的具体国家。
 */
export function useNodeDisplayCountry(node: () => NodeData) {
  return computed(() => {
    const geo = getResolvedIpGeo(node())
    const fallback = getCountryCodeFromRegion(node().region)
    const geoCode = normalizeCountryCode(geo?.countryCode)
    if (fallback && geoCode && geoCode !== fallback && countryCodesEquivalent(fallback, geoCode))
      return fallback
    if (geoCode && !isNonCountryRegionCode(geoCode))
      return geoCode
    return fallback ?? ''
  })
}
