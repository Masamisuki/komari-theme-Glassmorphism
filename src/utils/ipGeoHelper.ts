/**
 * 根据 IP 在线查询地理坐标与城市，用于地球的城市级定位。
 *
 * 多个 HTTPS 服务并行竞速（默认 ipinfo.io / ipwho.is / ipapi.co / ip.sb，可在主题设置里改），
 * 避免单个服务被限流时串行干等；但竞速赢家不一定准（曾有香港 IP 被某家定位到拉脱维亚），
 * 因此结果要校验：与后台 region 国家一致（等价组互认，如 HK/CN）的立即采用，
 * 不一致的等其他家全部完成（上限见下），全部不一致则放弃在线结果、回落国家级定位，
 * 且不写负缓存、不覆盖已有正缓存；EU/UN 等非国家 region 不做国家校验；
 * 无 region 可对照时给排前面的服务短暂宽限；没给国家的降权，坐标还须落在合理半径内。
 * 全局并发上限见 MAX_CONCURRENT_GEO_REQUESTS，避免冷缓存时多节点 × v4/v6 × 多服务
 * 一次打出几十个并发把服务打进限流、退避也被排队请求打穿。
 * 结果按 IP 缓存到 localStorage（带版本与过期时间），避免重复请求与频率限制。
 * 全部服务真失败时写入短期负缓存，调用方应回落到国家级定位。
 */

import {
  classifyCountryMatch,
  isCoordPlausibleForCountry,
  isGeoConsistentWithRegion,
  isNonCountryRegionCode,
  normalizeCountryCode,
} from '@/utils/geoHelper'
import { isPublicIp } from '@/utils/ipAddress'
import { DEFAULT_IP_GEO_PROVIDER_URLS } from '@/utils/ipGeoProviders'

export interface IpGeo {
  lat: number
  lng: number
  city?: string
  /** 归一后的 ISO 2 字母代码；服务没给或给的名称无法识别时为空。 */
  countryCode?: string
  /** 服务回的原始国家名（无法归一为代码时保留，供展示/排查）。 */
  countryName?: string
  /** ASN 组织 / ISP 名称（用于识别厂商） */
  org?: string
  /** AS 号，如 "AS401115" */
  asn?: string
}

const CACHE_PREFIX = 'komari-theme-emerald:ipgeo'
// v8：旧版可能缓存空国家放行的错坐标、未归一的国家名，升版清掉重查。
const CACHE_VERSION = 8
/** 无 region 对照时，非首选服务先到也要等首选服务这么久。 */
const PRIORITY_GRACE_MS = 400
/**
 * 与 region 不一致（或国家未知）的结果先到时，最多再等其他家这么久。
 * 正常等全部完成；上限只是兜底排队/慢服务，避免落点迟迟不更新。
 */
const MISMATCH_WAIT_MS = 8000
/** 全局同时在飞的 geo 请求上限（跨所有节点/IP/服务）。 */
const MAX_CONCURRENT_GEO_REQUESTS = 6
/** 非首选服务入队前的错峰间隔（按配置顺序递增）。 */
const PROVIDER_STAGGER_MS = 30
const CACHE_TTL_MS = 30 * 24 * 60 * 60 * 1000 // 30 天
const NEGATIVE_CACHE_TTL_MS = 10 * 60 * 1000 // 10 分钟（避免首页批量查询偶发限流锁死 6 小时）
const IP_GEO_TIMEOUT_MS = 5000
const IP_PLACEHOLDER_REGEX = /\{ip\}/gi
const PROVIDER_BACKOFF_BASE_MS = 60 * 1000
const PROVIDER_BACKOFF_MAX_MS = 30 * 60 * 1000
const ASN_ORG_PREFIX_REGEX = /^AS\d+/

interface CacheEntry {
  version: number
  updatedAt: number
  geo: IpGeo | null
  negative?: boolean
}

interface ProviderState {
  failures: number
  blockedUntil: number
}

type Provider = (ip: string, template: string, signal: AbortSignal) => Promise<IpGeo | null>

interface ProviderEntry {
  id: string
  lookup: Provider
}

function cacheKey(ip: string, configuration: string): string {
  return `${CACHE_PREFIX}:${encodeURIComponent(configuration)}:${ip}`
}

function isValidGeo(geo: unknown): geo is IpGeo {
  if (!geo || typeof geo !== 'object')
    return false
  const g = geo as Record<string, unknown>
  return typeof g.lat === 'number' && Number.isFinite(g.lat) && g.lat >= -90 && g.lat <= 90
    && typeof g.lng === 'number' && Number.isFinite(g.lng) && g.lng >= -180 && g.lng <= 180
    && !(g.lat === 0 && g.lng === 0)
}

function readCache(ip: string, configuration: string): { geo: IpGeo | null, negative: boolean } | null {
  if (typeof window === 'undefined')
    return null
  try {
    const raw = window.localStorage.getItem(cacheKey(ip, configuration))
    if (!raw)
      return null
    const parsed = JSON.parse(raw) as CacheEntry
    if (parsed.version !== CACHE_VERSION)
      return null

    const ttl = parsed.negative ? NEGATIVE_CACHE_TTL_MS : CACHE_TTL_MS
    if (Date.now() - parsed.updatedAt > ttl)
      return null

    if (parsed.negative)
      return { geo: null, negative: true }
    if (!isValidGeo(parsed.geo))
      return null
    return { geo: parsed.geo, negative: false }
  }
  catch {
    return null
  }
}

function writeCache(ip: string, configuration: string, geo: IpGeo): void {
  writeCacheEntry(ip, configuration, { version: CACHE_VERSION, updatedAt: Date.now(), geo })
}

function writeNegativeCache(ip: string, configuration: string): void {
  writeCacheEntry(ip, configuration, { version: CACHE_VERSION, updatedAt: Date.now(), geo: null, negative: true })
}

function writeCacheEntry(ip: string, configuration: string, entry: CacheEntry): void {
  if (typeof window === 'undefined')
    return
  try {
    window.localStorage.setItem(cacheKey(ip, configuration), JSON.stringify(entry))
  }
  catch {
    // 忽略写盘失败（隐私模式 / 配额已满）
  }
}

function toFinite(value: unknown): number | null {
  const n = typeof value === 'string' ? Number.parseFloat(value) : (value as number)
  return typeof n === 'number' && Number.isFinite(n) ? n : null
}

function pickString(...values: unknown[]): string | undefined {
  for (const v of values) {
    if (typeof v === 'string' && v.trim())
      return v.trim()
  }
  return undefined
}

/**
 * 从候选字段里挑国家：优先能归一为 ISO 代码的（代码/三字母/国家名都行，
 * 也兼容 country 为 { code, name } 对象）；全都识别不了时保留第一个原始值，
 * 交给校验层降权处理，而不是直接当定位错国家拒绝。
 */
function pickCountryCode(...values: unknown[]): string | undefined {
  const raw: string[] = []
  const collect = (value: unknown): void => {
    if (typeof value === 'string' && value.trim()) {
      raw.push(value.trim())
    }
    else if (value && typeof value === 'object') {
      const record = value as Record<string, unknown>
      collect(record.code)
      collect(record.iso_code)
      collect(record.country_code)
      collect(record.name)
    }
  }
  for (const value of values)
    collect(value)
  for (const candidate of raw) {
    const normalized = normalizeCountryCode(candidate)
    if (normalized && !isNonCountryRegionCode(normalized))
      return normalized
  }
  return raw[0]
}

/** 把服务回的国家写法归一为代码；识别不了的原始名称挪到 countryName。 */
function normalizeGeo(geo: IpGeo): IpGeo {
  const normalized = normalizeCountryCode(geo.countryCode)
  if (normalized && !isNonCountryRegionCode(normalized))
    return { ...geo, countryCode: normalized }
  return {
    ...geo,
    countryCode: undefined,
    countryName: geo.countryName ?? geo.countryCode,
  }
}

/**
 * 请求 + 读 body 全程纳入超时：响应头到了但 body 停滞同样 abort，
 * 不能只超时到 fetch resolve 为止。外部 signal（竞速输家）也可随时取消。
 */
async function fetchJsonWithTimeout(
  url: string,
  signal?: AbortSignal,
  timeoutMs = IP_GEO_TIMEOUT_MS,
): Promise<{ ok: boolean, data: Record<string, unknown> | null }> {
  const controller = new AbortController()
  const timeoutId = window.setTimeout(() => controller.abort(), timeoutMs)
  const onAbort = () => controller.abort()
  if (signal?.aborted)
    controller.abort()
  else
    signal?.addEventListener('abort', onAbort, { once: true })
  try {
    const response = await fetch(url, { signal: controller.signal })
    if (!response.ok) {
      void response.body?.cancel().catch(() => {})
      return { ok: false, data: null }
    }
    try {
      const data = await response.json()
      return { ok: true, data: data && typeof data === 'object' ? data as Record<string, unknown> : null }
    }
    catch (error) {
      // 超时/竞速取消导致的 abort 必须往上抛，调用方据此区分失败与被取消；
      // 普通 JSON 解析失败按无数据处理。
      if (controller.signal.aborted)
        throw error
      return { ok: true, data: null }
    }
  }
  finally {
    window.clearTimeout(timeoutId)
    signal?.removeEventListener('abort', onAbort)
  }
}

/**
 * 全局并发信号量：冷缓存时 8 节点 × v4/v6 × 4 服务可达 64 个并发，
 * 限到 MAX_CONCURRENT_GEO_REQUESTS 个在飞，其余排队；排队中被竞速取消的
 * 直接出队不发请求。已扣下不一致结果的查询可 boost 其剩余尝试插队，
 * 让正确结果尽快回来，而不是排在其他节点的首轮请求后面。
 */
interface SlotToken { boosted?: boolean, boost?: () => void }
interface SlotWaiter {
  resolve: (acquired: boolean) => void
  signal: AbortSignal
  boosted: boolean
  /** 服务在配置中的顺序，越靠前越优先拿到槽位。 */
  priority: number
  onAbort: () => void
}

let activeGeoRequests = 0
const slotQueue: SlotWaiter[] = []

function acquireSlot(signal: AbortSignal, token: SlotToken, priority: number): Promise<boolean> {
  if (signal.aborted)
    return Promise.resolve(false)
  if (activeGeoRequests < MAX_CONCURRENT_GEO_REQUESTS && slotQueue.length === 0) {
    activeGeoRequests += 1
    return Promise.resolve(true)
  }
  return new Promise<boolean>((resolve) => {
    const waiter: SlotWaiter = {
      resolve,
      signal,
      boosted: !!token.boosted,
      priority,
      onAbort: () => {
        const index = slotQueue.indexOf(waiter)
        if (index >= 0) {
          slotQueue.splice(index, 1)
          resolve(false)
        }
      },
    }
    token.boost = () => {
      token.boosted = true
      waiter.boosted = true
    }
    signal.addEventListener('abort', waiter.onAbort, { once: true })
    slotQueue.push(waiter)
  })
}

function releaseSlot(): void {
  // 转交延到下一个宏任务：先让竞速赢家的 abort（微任务）把同查询排队中的
  // 输家清出队列，避免槽位刚释放就把输家请求发出去、请求数仍然放大。
  window.setTimeout(transferSlot, 0)
}

function transferSlot(): void {
  while (slotQueue.length) {
    // boosted（已扣下不一致结果、急等正确结果）最先；其次服务顺序靠前者，
    // 让每个 IP 的首选服务先查，排后面的服务多半在赢家出现后被取消、不发请求。
    let pickIndex = slotQueue.findIndex(waiter => waiter.boosted)
    if (pickIndex < 0) {
      pickIndex = 0
      for (let i = 1; i < slotQueue.length; i++) {
        if (slotQueue[i]!.priority < slotQueue[pickIndex]!.priority)
          pickIndex = i
      }
    }
    const [waiter] = slotQueue.splice(pickIndex, 1)
    waiter!.signal.removeEventListener('abort', waiter!.onAbort)
    if (waiter!.signal.aborted) {
      waiter!.resolve(false)
      continue
    }
    // 槽位转交队首，在飞计数不变。
    waiter!.resolve(true)
    return
  }
  activeGeoRequests = Math.max(0, activeGeoRequests - 1)
}

function normalizeIpPath(ip: string): string {
  return encodeURIComponent(ip.trim())
}

/** 把 URL 模板里的 `{ip}` 换成目标 IP 并做百分号编码。 */
function fillIpPlaceholder(template: string, ip: string): string {
  return template.replace(IP_PLACEHOLDER_REGEX, () => normalizeIpPath(ip))
}

/** ip.sb：返回 latitude / longitude / city / country_code */
const fromIpSb: Provider = async (ip, _template, signal) => {
  const { ok, data: d } = await fetchJsonWithTimeout(`https://api.ip.sb/geoip/${normalizeIpPath(ip)}`, signal)
  if (!ok || !d)
    return null
  const lat = toFinite(d.latitude)
  const lng = toFinite(d.longitude)
  if (lat === null || lng === null)
    return null
  return {
    lat,
    lng,
    city: pickString(d.city, d.region, d.country),
    countryCode: pickCountryCode(d.country_code, d.country),
    org: pickString(d.organization, d.asn_organization, d.isp),
    asn: typeof d.asn === 'number' ? `AS${d.asn}` : pickString(d.asn),
  }
}

/** ipinfo.io：loc = "lat,lng"，city，country，org = "AS#### 组织名" */
const fromIpinfo: Provider = async (ip, _template, signal) => {
  const { ok, data: d } = await fetchJsonWithTimeout(`https://ipinfo.io/${normalizeIpPath(ip)}/json`, signal)
  if (!ok || !d || typeof d.loc !== 'string')
    return null
  const [latStr, lngStr] = d.loc.split(',')
  const lat = toFinite(latStr)
  const lng = toFinite(lngStr)
  if (lat === null || lng === null)
    return null
  const org = pickString(d.org)
  return {
    lat,
    lng,
    city: pickString(d.city, d.region),
    countryCode: pickCountryCode(d.country),
    org,
    asn: org?.match(ASN_ORG_PREFIX_REGEX)?.[0],
  }
}

/** ipapi.co：latitude / longitude / city / country_code */
const fromIpapiCo: Provider = async (ip, _template, signal) => {
  const { ok, data: d } = await fetchJsonWithTimeout(`https://ipapi.co/${normalizeIpPath(ip)}/json/`, signal)
  if (!ok || !d)
    return null
  const lat = toFinite(d.latitude)
  const lng = toFinite(d.longitude)
  if (lat === null || lng === null)
    return null
  return {
    lat,
    lng,
    city: pickString(d.city, d.region, d.country_name),
    countryCode: pickCountryCode(d.country_code, d.country_code_iso3, d.country_name),
    org: pickString(d.org),
    asn: pickString(d.asn),
  }
}

/** ipwho.is：latitude/longitude/city/country_code，connection.{org,isp,asn} */
const fromIpwhois: Provider = async (ip, _template, signal) => {
  const { ok, data: d } = await fetchJsonWithTimeout(`https://ipwho.is/${normalizeIpPath(ip)}`, signal)
  if (!ok || !d || d.success === false)
    return null
  const lat = toFinite(d.latitude)
  const lng = toFinite(d.longitude)
  if (lat === null || lng === null)
    return null
  const conn = (d.connection ?? {}) as Record<string, unknown>
  return {
    lat,
    lng,
    city: pickString(d.city, d.region, d.country),
    countryCode: pickCountryCode(d.country_code, d.country),
    org: pickString(conn.org, conn.isp),
    asn: typeof conn.asn === 'number' ? `AS${conn.asn}` : pickString(conn.asn),
  }
}

const PROVIDERS: ProviderEntry[] = [
  { id: 'ipinfo.io', lookup: fromIpinfo },
  { id: 'ipwho.is', lookup: fromIpwhois },
  { id: 'ipapi.co', lookup: fromIpapiCo },
  { id: 'ip.sb', lookup: fromIpSb },
]

/** URL 模板 → 内置解析器；自定义地址走通用解析。 */
const BUILTIN_BY_URL = new Map<string, ProviderEntry>([
  ['https://ipinfo.io/{ip}/json', PROVIDERS[0]!],
  ['https://ipwho.is/{ip}', PROVIDERS[1]!],
  ['https://ipapi.co/{ip}/json/', PROVIDERS[2]!],
  ['https://api.ip.sb/geoip/{ip}', PROVIDERS[3]!],
])

/**
 * 通用解析：兼容常见 geo 接口字段名。管理员自建接口只要返回下列任一组合即可，
 * 无需主题侧再做适配。
 */
const fromGenericJson: Provider = async (ip, template, signal) => {
  const { ok, data: d } = await fetchJsonWithTimeout(fillIpPlaceholder(template, ip), signal)
  if (!ok || !d)
    return null

  const loc = typeof d.loc === 'string' ? d.loc.split(',') : []
  const lat = toFinite(d.latitude) ?? toFinite(d.lat) ?? toFinite(loc[0])
  const lng = toFinite(d.longitude) ?? toFinite(d.lon) ?? toFinite(d.lng) ?? toFinite(loc[1])
  if (lat === null || lng === null)
    return null

  const conn = (d.connection ?? {}) as Record<string, unknown>
  const rawAsn = typeof d.asn === 'number' ? `AS${d.asn}` : d.asn
  return {
    lat,
    lng,
    city: pickString(d.city, d.region, d.country_name, d.country),
    countryCode: pickCountryCode(
      d.country_code,
      d.countryCode,
      d.country_code_iso2,
      d.country_code_iso3,
      d.iso_code,
      d.country,
      d.country_name,
    ),
    org: pickString(d.org, d.organization, d.isp, conn.org, conn.isp),
    asn: pickString(rawAsn, conn.asn),
  }
}

/** 当前生效的 URL 回退链；空数组表示只用后台 region。 */
let activeProviderUrls: string[] = [...DEFAULT_IP_GEO_PROVIDER_URLS]

const memoryGeoCache = new Map<string, IpGeo>()

export function setIpGeoProviderUrls(urls: string[] | null): void {
  const next = urls === null ? [...DEFAULT_IP_GEO_PROVIDER_URLS] : [...urls]
  if (JSON.stringify(next) !== JSON.stringify(activeProviderUrls))
    memoryGeoCache.clear()
  activeProviderUrls = next
}

const providerStates = new Map<string, ProviderState>()

interface ResolvedProvider extends ProviderEntry {
  template: string
}

function orderedProviders(urls: string[]): ResolvedProvider[] {
  // 配置为空时表示「只用后台 region」，不发起任何在线查询。
  if (!urls.length)
    return []
  const providers = urls
    .map(url => ({ ...(BUILTIN_BY_URL.get(url) ?? { id: url, lookup: fromGenericJson }), template: url }))
  const now = Date.now()
  // 全部在退避中就返回空：宁可本轮回落 region，也不打穿退避硬查。
  return providers.filter(provider => (providerStates.get(provider.id)?.blockedUntil ?? 0) <= now)
}

function markProviderSuccess(id: string): void {
  providerStates.delete(id)
}

function markProviderFailure(id: string): void {
  const current = providerStates.get(id)
  // 同一波并发失败只算一次：已在退避中不再叠加延长，避免一次故障被
  // 多节点并发失败瞬间顶到最大退避。
  if (current && current.blockedUntil > Date.now())
    return
  const failures = (current?.failures ?? 0) + 1
  const backoff = Math.min(PROVIDER_BACKOFF_BASE_MS * 2 ** Math.min(failures - 1, 5), PROVIDER_BACKOFF_MAX_MS)
  providerStates.set(id, { failures, blockedUntil: Date.now() + backoff })
}

interface LookupOutcome {
  /** 按首个调用方的 region 校验后采用的结果。 */
  geo: IpGeo | null
  /** 竞速期间收到的全部有效结果，供同 IP 不同 region 的并发调用方各自校验。 */
  candidates: IpGeo[]
  /** 首个调用方的有效对照国家（EU/UN 等非国家已折叠为 null）。 */
  primaryExpected: string | null
}

interface RaceStats {
  attempted: boolean
  blockedSkipped: boolean
  allSettled: boolean
}

// 同一 IP 的并发查询去重：只按 IP + 配置去重，region 不同也共享同一次竞速，
// 各调用方再用 candidates 按自己的 region 校验，不重复打服务。
const inflight = new Map<string, Promise<LookupOutcome>>()

function memoryKey(ip: string, configuration: string): string {
  return `${configuration}:${ip}`
}

/**
 * 同步读取已缓存的 IP 地理位置（内存优先，其次 localStorage），供搜索过滤等同步路径使用。
 */
export function getCachedIpGeo(ip: string | undefined): IpGeo | null {
  const normalizedIp = ip?.trim()
  if (!normalizedIp)
    return null

  const urls = [...activeProviderUrls]
  // 配置为空表示只用后台 region，缓存里的在线结果也不再使用。
  if (!urls.length)
    return null
  const configuration = JSON.stringify(urls)
  const mem = memoryGeoCache.get(memoryKey(normalizedIp, configuration))
  if (mem)
    return mem

  const cached = readCache(normalizedIp, configuration)
  if (cached && !cached.negative && cached.geo) {
    const geo = normalizeGeo(cached.geo)
    memoryGeoCache.set(memoryKey(normalizedIp, configuration), geo)
    return geo
  }
  return null
}

/**
 * 查询某个 IP 的地理坐标（含缓存与多服务回退）。失败返回 null。
 */
export async function lookupIpGeo(
  ip: string,
  options: { bypassNegativeCache?: boolean, expectedCountryCode?: string | null } = {},
): Promise<IpGeo | null> {
  const normalizedIp = ip.trim()
  const urls = [...activeProviderUrls]
  if (!isPublicIp(normalizedIp) || !urls.length)
    return null
  // EU/UN 等非国家 region 无可对照国家，按无 region 处理（直接接受在线结果）。
  const expectedCode = normalizeCountryCode(options.expectedCountryCode)
  const expected = expectedCode && !isNonCountryRegionCode(expectedCode) ? expectedCode : null

  const configuration = JSON.stringify(urls)
  const key = cacheKey(normalizedIp, configuration)
  const cached = readCache(normalizedIp, configuration)
  const cachedGeo = cached && !cached.negative && cached.geo ? normalizeGeo(cached.geo) : null
  const positiveGeo = cachedGeo ?? memoryGeoCache.get(memoryKey(normalizedIp, configuration)) ?? null
  if (positiveGeo && isGeoConsistentWithRegion(expected, positiveGeo)) {
    memoryGeoCache.set(memoryKey(normalizedIp, configuration), positiveGeo)
    return positiveGeo
  }
  if (!positiveGeo && cached?.negative && !options.bypassNegativeCache)
    return null
  // 已有正缓存但与当前 region 冲突（region 变更/旧结果错国家）：重新竞速，
  // 但竞速无果时保留正缓存，不被负缓存或不一致结果覆盖。
  const hasPositiveCache = positiveGeo !== null

  let task = inflight.get(key)
  if (!task) {
    task = runLookup(normalizedIp, urls, configuration, expected, hasPositiveCache)
    inflight.set(key, task)
    void task.finally(() => {
      if (inflight.get(key) === task)
        inflight.delete(key)
    })
  }
  const outcome = await task
  if (outcome.primaryExpected === expected)
    return outcome.geo

  // 同 IP 不同 region 的并发调用方：用共享竞速的候选结果按自己的 region 校验，
  // 精确一致优先，其次国家未知但坐标合理；全不一致则回落，不再发起第二次竞速。
  const exact = outcome.candidates.find(geo => classifyCountryMatch(expected, geo.countryCode) === 'match' && geo.countryCode)
  const accepted = exact ?? outcome.candidates.find(geo => isGeoConsistentWithRegion(expected, geo)) ?? null
  if (accepted && accepted !== outcome.geo && !hasPositiveCache) {
    memoryGeoCache.set(memoryKey(normalizedIp, configuration), accepted)
    writeCache(normalizedIp, configuration, accepted)
  }
  return accepted
}

async function runLookup(
  normalizedIp: string,
  urls: string[],
  configuration: string,
  expected: string | null,
  hasPositiveCache: boolean,
): Promise<LookupOutcome> {
  const stats: RaceStats = { attempted: false, blockedSkipped: false, allSettled: false }
  const candidates: IpGeo[] = []
  const providers = orderedProviders(urls)
  if (!providers.length) {
    // 全部服务在退避中：本轮不查、不写负缓存，等退避结束自然重试。
    return { geo: null, candidates, primaryExpected: expected }
  }

  // 并行竞速：配置列表决定参与的服务（顺序/自定义模板语义不变），
  // 全局信号量限并发；被取消的不算失败、不进退避。
  const controllers = providers.map(() => new AbortController())
  const tokens: SlotToken[] = providers.map(() => ({}))
  interface RaceResult { provider: ResolvedProvider, geo: IpGeo, index: number }
  const attempts = providers.map(async (provider, index): Promise<RaceResult | null> => {
    const signal = controllers[index]!.signal
    const token = tokens[index]!
    if (index > 0) {
      // 错峰：首选服务先发，排后面的服务短暂等待再入队。首选快速返回一致
      // 结果时其余服务直接被取消、根本不发请求；扣下不一致结果时 boost
      // 会立即唤醒它们，不影响等正确结果的速度。
      await new Promise<void>((resolve) => {
        const timer = window.setTimeout(resolve, index * PROVIDER_STAGGER_MS)
        token.boost = () => {
          token.boosted = true
          window.clearTimeout(timer)
          resolve()
        }
        signal.addEventListener('abort', () => {
          window.clearTimeout(timer)
          resolve()
        }, { once: true })
      })
      if (signal.aborted)
        return null
    }
    const acquired = await acquireSlot(signal, token, index)
    if (!acquired)
      return null
    try {
      if (signal.aborted)
        return null
      // 排队期间该服务进了退避：跳过，不打穿退避，也不算它失败。
      if ((providerStates.get(provider.id)?.blockedUntil ?? 0) > Date.now()) {
        stats.blockedSkipped = true
        return null
      }
      stats.attempted = true
      const geo = await provider.lookup(normalizedIp, provider.template, signal)
      if (geo && isValidGeo(geo)) {
        // 服务给出了有效坐标即算它可用（哪怕国家与 region 不一致），清退避。
        markProviderSuccess(provider.id)
        return { provider, geo: normalizeGeo(geo), index }
      }
      if (!signal.aborted)
        markProviderFailure(provider.id)
    }
    catch {
      if (!signal.aborted)
        markProviderFailure(provider.id)
    }
    finally {
      releaseSlot()
    }
    return null
  })

  const winner = await new Promise<RaceResult | null>((resolve) => {
    let pending = attempts.length
    let settled = false
    // 无 region 时扣下的最优结果；有 region 时扣下的「国家未知但坐标合理」结果。
    let held: RaceResult | null = null
    let timer: number | undefined
    const finish = (result: RaceResult | null) => {
      if (settled)
        return
      settled = true
      stats.allSettled = pending === 0
      window.clearTimeout(timer)
      resolve(result)
    }
    const boostRemaining = () => {
      for (const token of tokens)
        token.boost?.()
    }
    const heldScore = (result: RaceResult) =>
      // 已知国家优先于未知国家，其次配置顺序靠前优先。
      (result.geo.countryCode ? 0 : 100) + result.index

    for (const attempt of attempts) {
      void attempt.then((result) => {
        pending -= 1
        if (settled)
          return
        if (result) {
          candidates.push(result.geo)
          if (expected) {
            const verdict = classifyCountryMatch(expected, result.geo.countryCode)
            if (verdict === 'match') {
              finish(result)
              return
            }
            if (verdict === 'unknown' && isCoordPlausibleForCountry(expected, result.geo.lat, result.geo.lng)) {
              // 没给国家（或名称识别不了）：降权扣下，等其他家给明确一致的结果；
              // 全部完成/超时仍无一致结果才采用它。坐标离 region 太远的连扣都不扣。
              if (!held || heldScore(result) < heldScore(held))
                held = result
            }
            // 不一致/未知但坐标离谱：只进 candidates 供其他 region 调用方校验，
            // 本调用方继续等；剩余尝试插队，正确结果尽快回来。
            boostRemaining()
            // 闭包读取当前 held，不能把 held 作为 timer 参数提前求值。
            timer ??= window.setTimeout(finish, MISMATCH_WAIT_MS, held)
          }
          else if (result.index === 0 && result.geo.countryCode) {
            finish(result)
            return
          }
          else {
            // 无 region 对照：排后面的先到，给排前面的短暂宽限；
            // 已知国家的结果优先于空国家结果。闭包读当前 held，
            // 宽限内换上的更优结果不会被 timer 参数提前求值吞掉。
            if (!held || heldScore(result) < heldScore(held))
              held = result
            timer ??= window.setTimeout(finish, PRIORITY_GRACE_MS, held)
          }
        }
        if (pending === 0)
          finish(held)
      })
    }
  })

  for (const controller of controllers)
    controller.abort()

  if (winner) {
    memoryGeoCache.set(memoryKey(normalizedIp, configuration), winner.geo)
    writeCache(normalizedIp, configuration, winner.geo)
    return { geo: winner.geo, candidates, primaryExpected: expected }
  }
  // 负缓存只在「真查了、全部完成、一个有效结果都没有」时写：
  // 全部不一致（candidates 非空）不写，免得把慢的正确结果/其他 region 锁死；
  // 有服务因退避被跳过、或等待超时未跑完，也不写；已有正缓存永不被负缓存覆盖。
  if (!candidates.length && stats.allSettled && stats.attempted && !stats.blockedSkipped && !hasPositiveCache)
    writeNegativeCache(normalizedIp, configuration)
  return { geo: null, candidates, primaryExpected: expected }
}
