import { languageMeta } from '../i18n'

const ID_SEPARATOR = /[\s,，;；]+/u
const UUID_PATTERN = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i
const CARRIER_PATTERN = /电信|telecom|\bct\b|联通|unicom|\bcu\b|移动|mobile|cmcc|\bcm\b|教育|cernet/i
const IP_VERSION = /(?:ipv|v)([46])\b/i
const TASK_SEPARATOR = /[-_/|：:\s]+/

export function parsePingTaskIds(value: unknown): number[] {
  if (typeof value === 'string' && value.trim().startsWith('[')) {
    try {
      return parsePingTaskIds(JSON.parse(value))
    }
    catch { return [] }
  }
  const values = Array.isArray(value) ? value : typeof value === 'string' ? value.split(ID_SEPARATOR) : []
  return [...new Set(values.filter(item => typeof item === 'number' || (typeof item === 'string' && item.trim())).map(Number).filter(id => Number.isSafeInteger(id) && id > 0))]
}

// Carrier tasks keep their full configured name (e.g. 广西电信);
// an IPv6/IPv4 marker in the name is shortened to a V6/V4 suffix
// (广西电信 IPv6 -> 广西电信 V6). Other tasks keep the short label.
export function shortenPingTaskName(name: string, fallback: string): string {
  const trimmed = name.trim()
  if (!trimmed)
    return fallback
  const version = trimmed.match(IP_VERSION)
  const space = languageMeta.value.wordSeparator
  const suffix = version ? ` V${version[1]}` : ''
  const normalized = trimmed.replace(IP_VERSION, '').trim()
  const parts = normalized.split(TASK_SEPARATOR).filter(Boolean)
  if (CARRIER_PATTERN.test(normalized)) {
    const fullName = parts.join(space)
    return `${fullName || fallback}${suffix}`
  }
  const tail = parts.at(-1)
  const label = tail && tail.length <= 12 ? tail : normalized.length > 12 ? `${normalized.slice(0, 12)}…` : normalized
  return `${label || fallback}${suffix}`
}

export function parseNodePingBindings(value: unknown): Record<string, number[]> {
  const result: Record<string, number[]> = Object.create(null)
  try {
    const parsed = typeof value === 'string' ? JSON.parse(value) : value
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed))
      return result
    for (const [uuid, ids] of Object.entries(parsed)) {
      if (UUID_PATTERN.test(uuid))
        result[uuid] = parsePingTaskIds(ids)
    }
  }
  catch { /* Malformed optional configuration falls back to global bindings. */ }
  return result
}
