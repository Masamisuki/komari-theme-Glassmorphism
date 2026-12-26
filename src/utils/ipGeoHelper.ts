/**
 * 根据 IP 在线查询地理坐标与城市，用于地球的城市级定位。
 *
 * 多个 HTTPS 服务并行竞速（默认 ipinfo.io / ipwho.is / ipapi.co / ip.sb，可在主题设置里改），
 * 避免单个服务被限流时串行干等；但竞速赢家不一定准（曾有香港 IP 被某家定位到拉脱维亚），
 * 因此结果要校验：与后台 region 国家一致的立即采用，不一致的等其他家（上限见下），
 * 全部不一致则放弃在线结果、回落国家级定位；无 region 可对照时给排前面的服务短暂宽限。
 * 结果按 IP 缓存到 localStorage（带版本与过期时间），避免重复请求与频率限制。
 * 全部失败时写入短期负缓存，调用方应回落到国家级定位。
 */

import { isPublicIp } from '@/utils/ipAddress'
import { DEFAULT_IP_GEO_PROVIDER_URLS } from '@/utils/ipGeoProviders'

export interface IpGeo {
  lat: number
  lng: number
  city?: string
  countryCode?: string
  /** ASN 组织 / ISP 名称（用于识别厂商） */
  org?: string
  /** AS 号，如 "AS401115" */
  asn?: string
}

const CACHE_PREFIX = 'komari-theme-emerald:ipgeo'
// v7：竞速首版可能把错国家的结果缓存 30 天，升版清掉重查。
const CACHE_VERSION = 7
/** 无 region 对照时，非首选服务先到也要等首选服务这么久。 */
const PRIORITY_GRACE_MS = 400
/** 与 region 不一致的结果先到时，最多再等其他家这么久。 */
const MISMATCH_WAIT_MS = 1500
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

async function safeJson(response: Response): Promise<Record<string, unknown> | null> {
  try {
    const data = await response.json()
    return data && typeof data === 'object' ? data as Record<string, unknown> : null
  }
  catch {
    return null
  }
}

async function fetchWithTimeout(url: string, signal?: AbortSignal, timeoutMs = IP_GEO_TIMEOUT_MS): Promise<Response> {
  const controller = new AbortController()
  const timeoutId = window.setTimeout(() => controller.abort(), timeoutMs)
  const onAbort = () => controller.abort()
  if (signal?.aborted)
    controller.abort()
  else
    signal?.addEventListener('abort', onAbort, { once: true })
  try {
    return await fetch(url, { signal: controller.signal })
  }
  finally {
    window.clearTimeout(timeoutId)
    signal?.removeEventListener('abort', onAbort)
  }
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
  const res = await fetchWithTimeout(`https://api.ip.sb/geoip/${normalizeIpPath(ip)}`, signal)
  if (!res.ok)
    return null
  const d = await safeJson(res)
  if (!d)
    return null
  const lat = toFinite(d.latitude)
  const lng = toFinite(d.longitude)
  if (lat === null || lng === null)
    return null
  return {
    lat,
    lng,
    city: pickString(d.city, d.region, d.country),
    countryCode: typeof d.country_code === 'string' ? d.country_code : undefined,
    org: pickString(d.organization, d.asn_organization, d.isp),
    asn: typeof d.asn === 'number' ? `AS${d.asn}` : pickString(d.asn),
  }
}

/** ipinfo.io：loc = "lat,lng"，city，country，org = "AS#### 组织名" */
const fromIpinfo: Provider = async (ip, _template, signal) => {
  const res = await fetchWithTimeout(`https://ipinfo.io/${normalizeIpPath(ip)}/json`, signal)
  if (!res.ok)
    return null
  const d = await safeJson(res)
  if (!d || typeof d.loc !== 'string')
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
    countryCode: typeof d.country === 'string' ? d.country : undefined,
    org,
    asn: org?.match(ASN_ORG_PREFIX_REGEX)?.[0],
  }
}

/** ipapi.co：latitude / longitude / city / country_code */
const fromIpapiCo: Provider = async (ip, _template, signal) => {
  const res = await fetchWithTimeout(`https://ipapi.co/${normalizeIpPath(ip)}/json/`, signal)
  if (!res.ok)
    return null
  const d = await safeJson(res)
  if (!d)
    return null
  const lat = toFinite(d.latitude)
  const lng = toFinite(d.longitude)
  if (lat === null || lng === null)
    return null
  return {
    lat,
    lng,
    city: pickString(d.city, d.region, d.country_name),
    countryCode: typeof d.country_code === 'string' ? d.country_code : undefined,
    org: pickString(d.org),
    asn: pickString(d.asn),
  }
}

/** ipwho.is：latitude/longitude/city/country_code，connection.{org,isp,asn} */
const fromIpwhois: Provider = async (ip, _template, signal) => {
  const res = await fetchWithTimeout(`https://ipwho.is/${normalizeIpPath(ip)}`, signal)
  if (!res.ok)
    return null
  const d = await safeJson(res)
  if (!d || d.success === false)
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
    countryCode: typeof d.country_code === 'string' ? d.country_code : undefined,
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
  const res = await fetchWithTimeout(fillIpPlaceholder(template, ip), signal)
  if (!res.ok)
    return null
  const d = await safeJson(res)
  if (!d)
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
    countryCode: pickString(d.country_code, d.country),
    org: pickString(d.org, d.organization, d.isp, conn.org, conn.isp),
    asn: pickString(rawAsn, conn.asn),
  }
}

/** 当前生效的 URL 回退链；空数组表示只用后台 region。 */
let activeProviderUrls: string[] = [...DEFAULT_IP_GEO_PROVIDER_URLS]

export function setIpGeoProviderUrls(urls: string[] | null): void {
  activeProviderUrls = urls === null ? [...DEFAULT_IP_GEO_PROVIDER_URLS] : [...urls]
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
  const available = providers.filter(provider => (providerStates.get(provider.id)?.blockedUntil ?? 0) <= now)
  return available.length > 0 ? available : providers
}

function markProviderSuccess(id: string): void {
  providerStates.delete(id)
}

function markProviderFailure(id: string): void {
  const current = providerStates.get(id) ?? { failures: 0, blockedUntil: 0 }
  const failures = current.failures + 1
  const backoff = Math.min(PROVIDER_BACKOFF_BASE_MS * 2 ** Math.min(failures - 1, 5), PROVIDER_BACKOFF_MAX_MS)
  providerStates.set(id, { failures, blockedUntil: Date.now() + backoff })
}

// 同一 IP 的并发查询去重
const inflight = new Map<string, Promise<IpGeo | null>>()
const memoryGeoCache = new Map<string, IpGeo>()

/**
 * 同步读取已缓存的 IP 地理位置（内存优先，其次 localStorage），供搜索过滤等同步路径使用。
 */
export function getCachedIpGeo(ip: string | undefined): IpGeo | null {
  const normalizedIp = ip?.trim()
  if (!normalizedIp)
    return null

  const mem = memoryGeoCache.get(normalizedIp)
  if (mem)
    return mem

  const urls = [...activeProviderUrls]
  if (!urls.length)
    return null
  const cached = readCache(normalizedIp, JSON.stringify(urls))
  if (cached && !cached.negative && cached.geo) {
    memoryGeoCache.set(normalizedIp, cached.geo)
    return cached.geo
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
  const expected = options.expectedCountryCode?.trim().toUpperCase() || null
  const matchesExpected = (geo: IpGeo) =>
    !expected || !geo.countryCode || geo.countryCode.toUpperCase() === expected

  const configuration = JSON.stringify(urls)
  const key = cacheKey(normalizedIp, configuration)
  const cached = readCache(normalizedIp, configuration)
  if (cached && (!cached.negative || !options.bypassNegativeCache)) {
    // 缓存结果与后台 region 国家冲突时不采信，重新竞速校验。
    if (!cached.geo || matchesExpected(cached.geo)) {
      if (cached.geo)
        memoryGeoCache.set(normalizedIp, cached.geo)
      return cached.geo
    }
  }

  const inflightKey = `${key}:${expected ?? ''}`
  const existing = inflight.get(inflightKey)
  if (existing)
    return existing

  const task = (async () => {
    // 并行竞速：配置列表决定参与的服务（顺序/自定义模板语义不变），
    // 谁先返回有效坐标用谁，其余立即 abort；被取消的不算失败、不进退避。
    const providers = orderedProviders(urls)
    const controllers = providers.map(() => new AbortController())
    const attempts = providers.map(async (provider, index) => {
      try {
        const geo = await provider.lookup(normalizedIp, provider.template, controllers[index]!.signal)
        if (geo && isValidGeo(geo))
          return { provider, geo, index }
        if (!controllers[index]!.signal.aborted)
          markProviderFailure(provider.id)
      }
      catch {
        if (!controllers[index]!.signal.aborted)
          markProviderFailure(provider.id)
      }
      return null
    })

    interface RaceResult { provider: ResolvedProvider, geo: IpGeo, index: number }
    const winner = await new Promise<RaceResult | null>((resolve) => {
      let pending = attempts.length
      let settled = false
      let held: RaceResult | null = null
      let graceTimer: number | undefined
      const finish = (result: RaceResult | null) => {
        if (settled)
          return
        settled = true
        window.clearTimeout(graceTimer)
        resolve(result)
      }
      if (!pending) {
        finish(null)
        return
      }
      for (const attempt of attempts) {
        void attempt.then((result) => {
          pending -= 1
          if (settled)
            return
          if (result) {
            if (expected) {
              // 与后台 region 一致（或服务没给国家）立即采用；
              // 不一致的先扣下，等其他家给出一致结果。
              if (matchesExpected(result.geo)) {
                finish(result)
                return
              }
              held ??= result
              graceTimer ??= window.setTimeout(finish, MISMATCH_WAIT_MS, null)
            }
            else if (result.index === 0) {
              finish(result)
              return
            }
            else {
              // 无 region 对照：排后面的先到，给排前面的短暂宽限，
              // 宽限内有更高优先序结果就换它，否则用先到的保速度。
              if (!held || result.index < held.index)
                held = result
              graceTimer ??= window.setTimeout(finish, PRIORITY_GRACE_MS, held)
            }
          }
          if (pending === 0)
            finish(expected ? null : held)
        })
      }
    })

    for (const controller of controllers)
      controller.abort()

    if (winner) {
      markProviderSuccess(winner.provider.id)
      memoryGeoCache.set(normalizedIp, winner.geo)
      writeCache(normalizedIp, configuration, winner.geo)
      return winner.geo
    }
    writeNegativeCache(normalizedIp, configuration)
    return null
  })()

  inflight.set(inflightKey, task)
  try {
    return await task
  }
  finally {
    inflight.delete(inflightKey)
  }
}
