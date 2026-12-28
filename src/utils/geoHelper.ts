import { emojiToRegionMap } from '@/utils/regionHelper'

/** 国家/地区 ISO 代码 → [lat, lng] */
export const COORD_MAP: Record<string, [number, number]> = {
  CN: [35.8617, 104.1954],
  HK: [22.3193, 114.1694],
  MO: [22.1987, 113.5439],
  TW: [23.6978, 120.9605],
  JP: [36.2048, 138.2529],
  KR: [35.9078, 127.7669],
  KP: [40.3399, 127.5101],
  MN: [46.8625, 103.8467],
  SG: [1.3521, 103.8198],
  MY: [4.2105, 101.9758],
  TH: [15.87, 100.9925],
  VN: [14.0583, 108.2772],
  PH: [12.8797, 121.774],
  ID: [-0.7893, 113.9213],
  MM: [21.9162, 95.956],
  KH: [12.5657, 104.991],
  LA: [19.8562, 102.4955],
  TL: [-8.8742, 125.7275],
  BN: [4.5353, 114.7277],
  IN: [20.5937, 78.9629],
  BD: [23.685, 90.3563],
  PK: [30.3753, 69.3451],
  LK: [7.8731, 80.7718],
  NP: [28.3949, 84.124],
  BT: [27.5142, 90.4336],
  MV: [3.2028, 73.2207],
  KG: [41.2044, 74.7661],
  TJ: [38.861, 71.2761],
  KZ: [48.0196, 66.9237],
  UZ: [41.3775, 64.5853],
  TM: [38.9697, 69.454],
  AF: [33.9391, 67.7099],
  IR: [32.4279, 53.688],
  IQ: [33.2232, 43.6793],
  SY: [34.8021, 38.9968],
  LB: [33.8547, 35.8623],
  JO: [30.5852, 36.2384],
  PS: [31.9522, 35.2332],
  IL: [31.0461, 34.8516],
  SA: [23.8859, 45.0792],
  AE: [23.4241, 53.8478],
  QA: [25.3548, 51.1839],
  KW: [29.3117, 47.4818],
  OM: [21.4735, 55.9754],
  BH: [25.9304, 50.6378],
  YE: [15.5527, 48.5164],
  TR: [38.9637, 35.2433],
  CY: [35.1264, 33.4299],
  AZ: [40.1431, 47.5769],
  GE: [42.3154, 43.3569],
  AM: [40.0691, 45.0382],
  GB: [55.3781, -3.436],
  FR: [46.2276, 2.2137],
  DE: [51.1657, 10.4515],
  NL: [52.1326, 5.2913],
  BE: [50.5039, 4.4699],
  LU: [49.8153, 6.1296],
  CH: [46.8182, 8.2275],
  AT: [47.5162, 14.5501],
  IE: [53.4129, -8.2439],
  MC: [43.7384, 7.4246],
  LI: [47.166, 9.5554],
  IT: [41.8719, 12.5674],
  ES: [40.4637, -3.7492],
  PT: [39.3999, -8.2245],
  GR: [39.0742, 21.8243],
  MT: [35.9375, 14.3754],
  SM: [43.9424, 12.4578],
  VA: [41.9029, 12.4534],
  AD: [42.5063, 1.5218],
  HR: [45.1, 15.2],
  BA: [43.9159, 17.6791],
  ME: [42.7087, 19.3744],
  MK: [41.6086, 21.7453],
  AL: [41.1533, 20.1683],
  SI: [46.1512, 14.9955],
  RS: [44.0165, 21.0059],
  SE: [60.1282, 18.6435],
  NO: [60.472, 8.4689],
  DK: [56.2639, 9.5018],
  FI: [61.9241, 25.7482],
  IS: [64.9631, -19.0208],
  FO: [62.01, -6.78],
  SJ: [77.55, 23.6],
  AX: [60.1785, 19.9156],
  RU: [61.524, 105.3188],
  UA: [48.3794, 31.1656],
  BY: [53.7098, 27.9534],
  MD: [47.4116, 28.3699],
  PL: [51.9194, 19.1451],
  CZ: [49.8175, 15.473],
  SK: [48.669, 19.699],
  HU: [47.1625, 19.5033],
  RO: [45.9432, 24.9668],
  BG: [42.7339, 25.4858],
  LT: [55.1694, 23.8813],
  LV: [56.8796, 24.6032],
  EE: [58.5953, 25.0136],
  IM: [54.2361, -4.5481],
  GI: [36.1378, -5.3453],
  JE: [49.2144, -2.1312],
  GG: [49.4657, -2.5853],
  US: [37.0902, -95.7129],
  CA: [56.1304, -106.3468],
  MX: [23.6345, -102.5528],
  GL: [71.7069, -42.6043],
  PR: [18.2208, -66.5901],
  CU: [21.5218, -77.7812],
  DO: [18.7357, -70.1627],
  HT: [18.9712, -72.2852],
  JM: [18.1096, -77.2975],
  BS: [25.0343, -77.3963],
  BB: [13.1939, -59.5432],
  TT: [10.6918, -61.2225],
  LC: [13.9094, -60.9789],
  DM: [15.415, -61.371],
  GD: [12.1165, -61.679],
  AG: [17.0608, -61.7964],
  KN: [17.3578, -62.783],
  VC: [13.25, -61.2],
  AI: [18.2206, -63.0686],
  AW: [12.5211, -69.9683],
  BM: [32.3214, -64.7574],
  BQ: [12.1784, -68.2385],
  CW: [12.1696, -68.99],
  KY: [19.3133, -81.2546],
  GP: [16.265, -61.551],
  MQ: [14.6415, -61.0242],
  MS: [16.742, -62.1874],
  SX: [18.0425, -63.0548],
  TC: [21.694, -71.7979],
  VG: [18.4207, -64.6399],
  VI: [18.3358, -64.8963],
  BL: [17.9, -62.8333],
  MF: [18.0708, -63.0784],
  PM: [46.8852, -56.3159],
  AS: [-14.271, -170.132],
  CR: [9.7489, -83.7534],
  PA: [8.538, -80.7821],
  GT: [15.7835, -90.2308],
  HN: [15.1999, -86.2419],
  SV: [13.7942, -88.8965],
  NI: [12.8654, -85.2072],
  BZ: [17.1899, -88.4976],
  BR: [-14.235, -51.9253],
  AR: [-38.4161, -63.6167],
  CL: [-35.6751, -71.543],
  CO: [4.5709, -74.2973],
  PE: [-9.19, -75.0152],
  VE: [6.4238, -66.5897],
  EC: [-1.8312, -78.1834],
  BO: [-16.2902, -63.5887],
  PY: [-23.4425, -58.4438],
  UY: [-32.5228, -55.7658],
  GF: [3.9339, -53.1258],
  SR: [3.9193, -56.0278],
  GY: [4.8604, -58.9302],
  FK: [-51.7963, -59.5236],
  EG: [26.8206, 30.8025],
  MA: [31.7917, -7.0926],
  DZ: [28.0339, 1.6596],
  TN: [33.8869, 9.5375],
  LY: [26.3351, 17.2283],
  EH: [24.2155, -12.8858],
  NG: [9.082, 8.6753],
  GH: [7.9465, -1.0232],
  SN: [14.4974, -14.4524],
  ML: [17.5707, -3.9962],
  NE: [17.6078, 8.0817],
  MR: [21.0079, -10.9408],
  SL: [8.4606, -11.7799],
  LR: [6.4281, -9.4295],
  GW: [11.8037, -15.1802],
  CV: [15.1481, -23.7135],
  BF: [12.2383, -1.8641],
  CI: [7.54, -5.5471],
  TG: [8.6195, 0.8248],
  BJ: [9.3077, 2.3158],
  GM: [13.4432, -15.3101],
  GN: [9.9456, -9.6966],
  CM: [7.3697, 12.3547],
  CF: [6.6111, 20.9394],
  GA: [-0.228, 11.6055],
  CG: [-0.228, 15.8277],
  CD: [-4.0383, 21.7587],
  AO: [-11.2027, 17.8739],
  TD: [15.4542, 18.7322],
  GQ: [1.6571, 10.2679],
  ST: [0.1864, 6.6131],
  KE: [-0.0236, 37.9062],
  ET: [9.145, 40.4897],
  TZ: [-6.369, 34.8888],
  UG: [1.3733, 32.2903],
  SD: [12.8628, 30.2176],
  SS: [6.877, 31.307],
  RW: [-1.9403, 29.8739],
  BI: [-3.3731, 29.9189],
  SO: [5.1521, 46.1996],
  ER: [15.1794, 39.7823],
  DJ: [11.8251, 42.5903],
  KM: [-11.6455, 43.3333],
  SC: [-4.6796, 55.492],
  MU: [-20.3484, 57.5522],
  RE: [-21.1151, 55.5364],
  YT: [-12.8275, 45.1662],
  MG: [-18.7669, 46.8691],
  ZA: [-30.5595, 22.9375],
  ZM: [-13.1339, 27.8493],
  ZW: [-19.0154, 29.1549],
  MW: [-13.2543, 34.3015],
  MZ: [-18.6657, 35.5296],
  NA: [-22.9576, 18.4904],
  BW: [-22.3285, 24.6849],
  LS: [-29.61, 28.2336],
  SZ: [-26.5225, 31.4659],
  SH: [-7.9467, -14.3776],
  AU: [-25.2744, 133.7751],
  NZ: [-40.9006, 174.886],
  FJ: [-17.7134, 178.065],
  PG: [-6.31499, 143.9555],
  SB: [-8.45, 157.0],
  VU: [-15.3767, 166.9592],
  NC: [-20.9043, 165.618],
  PF: [-17.6797, -149.4068],
  NR: [-0.5228, 166.9315],
  TV: [-7.1095, 177.6493],
  WS: [-13.759, -172.1046],
  TO: [-20.429, -174.8655],
  KI: [1.8856, -157.5562],
  MH: [7.1315, 171.1899],
  FM: [7.4256, 150.5508],
  PW: [7.515, 134.5825],
  MP: [15.2097, 145.7269],
  GU: [13.4443, 144.7937],
  WF: [-13.7687, -177.156],
  NU: [-19.0544, -169.8672],
  TK: [-9.2, -171.5],
  CK: [-21.2367, -159.777],
  PN: [-25.07, -130.1],
  NF: [-29.0408, 167.9547],
  AQ: [-75.2509, -0.0713],
  IO: [-6.3432, 71.8765],
  TF: [-49.2804, 69.3486],
  GS: [-54.4296, -36.5879],
  HM: [-53.0818, 73.5042],
  UM: [19.2823, 166.647],
  BV: [-54.4208, 3.3464],
  CC: [-12.1642, 96.871],
  CX: [-10.4475, 105.6904],
  DG: [-7.3, 72.4],
  XK: [42.6026, 20.903],
}

const ISO_CODE_REGEX = /^[A-Z]{2}$/
/** 文本中任意位置的国旗 emoji（两个区域指示符）。 */
const FLAG_EMOJI_REGEX = /[\u{1F1E0}-\u{1F1FF}]{2}/u
/** 独立成词的 2 字母代码，如 "HK 香港" / "香港 HK" / "HK-01"。 */
const ISO_TOKEN_REGEX = /(?:^|[^A-Z])([A-Z]{2})(?=$|[^A-Z])/gi

/**
 * 非国家 region：欧盟 / 联合国 / 亚太 / 未知等。它们没有可对照的单一国家，
 * 在线结果不应按国家一致性校验（否则 EU 节点在德国会被误杀回落）。
 * 展示层仍可保留该代码（如 EU 旗帜），只是不参与校验与坐标回落。
 */
const NON_COUNTRY_REGION_CODES = new Set(['EU', 'UN', 'AP', 'ZZ', 'XX', 'A1', 'A2'])

export function isNonCountryRegionCode(code: string | null | undefined): boolean {
  return !!code && NON_COUNTRY_REGION_CODES.has(code.trim().toUpperCase())
}

/**
 * 国家等价组：服务商对同一 IP 常在组内互报（如香港 IP 报 CN、台湾 IP 报 CN），
 * 组内互认不算定位错国家。GB/UK 由 normalizeCountryCode 直接归一，不在此列。
 */
const COUNTRY_EQUIVALENCE_GROUPS: string[][] = [
  ['CN', 'HK', 'MO', 'TW'],
]

/** 常见三字母代码（自定义接口可能回 HKG / CHN / USA 而非两字母）。 */
const ALPHA3_TO_ALPHA2: Record<string, string> = {
  CHN: 'CN',
  HKG: 'HK',
  MAC: 'MO',
  TWN: 'TW',
  JPN: 'JP',
  KOR: 'KR',
  PRK: 'KP',
  SGP: 'SG',
  MYS: 'MY',
  THA: 'TH',
  VNM: 'VN',
  PHL: 'PH',
  IDN: 'ID',
  IND: 'IN',
  AUS: 'AU',
  NZL: 'NZ',
  USA: 'US',
  CAN: 'CA',
  MEX: 'MX',
  BRA: 'BR',
  ARG: 'AR',
  GBR: 'GB',
  IRL: 'IE',
  FRA: 'FR',
  DEU: 'DE',
  NLD: 'NL',
  BEL: 'BE',
  LUX: 'LU',
  CHE: 'CH',
  AUT: 'AT',
  ITA: 'IT',
  ESP: 'ES',
  PRT: 'PT',
  GRC: 'GR',
  POL: 'PL',
  CZE: 'CZ',
  SVK: 'SK',
  HUN: 'HU',
  ROU: 'RO',
  BGR: 'BG',
  HRV: 'HR',
  SVN: 'SI',
  SWE: 'SE',
  NOR: 'NO',
  DNK: 'DK',
  FIN: 'FI',
  ISL: 'IS',
  EST: 'EE',
  LVA: 'LV',
  LTU: 'LT',
  RUS: 'RU',
  UKR: 'UA',
  BLR: 'BY',
  TUR: 'TR',
  ARE: 'AE',
  SAU: 'SA',
  QAT: 'QA',
  KWT: 'KW',
  ISR: 'IL',
  EGY: 'EG',
  ZAF: 'ZA',
  NGA: 'NG',
  KEN: 'KE',
  PAK: 'PK',
  BGD: 'BD',
  LKA: 'LK',
  NPL: 'NP',
  KHM: 'KH',
  LAO: 'LA',
  MMR: 'MM',
  BRN: 'BN',
  MNG: 'MN',
  KAZ: 'KZ',
  UZB: 'UZ',
  GEO: 'GE',
  ARM: 'AM',
  AZE: 'AZ',
  CHL: 'CL',
  COL: 'CO',
  PER: 'PE',
  VEN: 'VE',
  ECU: 'EC',
  URY: 'UY',
  PRY: 'PY',
  BOL: 'BO',
  CRI: 'CR',
  PAN: 'PA',
  GTM: 'GT',
  DOM: 'DO',
  CUB: 'CU',
  JAM: 'JM',
  MAR: 'MA',
  DZA: 'DZ',
  TUN: 'TN',
  LBY: 'LY',
  GHA: 'GH',
  ETH: 'ET',
  TZA: 'TZ',
  AGO: 'AO',
  MOZ: 'MZ',
  MDG: 'MG',
  CMR: 'CM',
  CIV: 'CI',
  SEN: 'SN',
  MLT: 'MT',
  CYP: 'CY',
  MCO: 'MC',
  LIE: 'LI',
  AND: 'AD',
  SMR: 'SM',
  VAT: 'VA',
  FJI: 'FJ',
  PNG: 'PG',
  GUM: 'GU',
  PRI: 'PR',
  VIR: 'VI',
  BMU: 'BM',
  CYM: 'KY',
  BHS: 'BS',
  TTO: 'TT',
  BRB: 'BB',
  ABW: 'AW',
  CUW: 'CW',
  GRL: 'GL',
  FRO: 'FO',
  GIB: 'GI',
  IMN: 'IM',
  JEY: 'JE',
  GGY: 'GG',
  XKX: 'XK',
}

/** 名称别名里没有、但接口常回的写法。键为 foldCountryName 后的形式。 */
const COUNTRY_NAME_OVERRIDES: Record<string, string> = {
  'uk': 'GB',
  'great britain': 'GB',
  'united kingdom of great britain and northern ireland': 'GB',
  'usa': 'US',
  'u s a': 'US',
  'united states of america': 'US',
  'prc': 'CN',
  'peoples republic of china': 'CN',
  'people s republic of china': 'CN',
  'hong kong sar': 'HK',
  'hong kong special administrative region': 'HK',
  'macao': 'MO',
  'macao sar': 'MO',
  'republic of china': 'TW',
  'chinese taipei': 'TW',
  'taiwan province of china': 'TW',
  'uae': 'AE',
  'united arab emirates': 'AE',
  'south korea': 'KR',
  'republic of korea': 'KR',
  'korea republic of': 'KR',
  'north korea': 'KP',
  'democratic peoples republic of korea': 'KP',
  'russian federation': 'RU',
  'viet nam': 'VN',
  'iran islamic republic of': 'IR',
  'islamic republic of iran': 'IR',
  'syrian arab republic': 'SY',
  'lao peoples democratic republic': 'LA',
  'bolivia plurinational state of': 'BO',
  'venezuela bolivarian republic of': 'VE',
  'moldova republic of': 'MD',
  'tanzania united republic of': 'TZ',
  'czech republic': 'CZ',
  'slovak republic': 'SK',
  'holland': 'NL',
  'european union': 'EU',
  'united nations': 'UN',
  'asia pacific': 'AP',
  'unknown': 'ZZ',
}

const COMBINING_MARKS_REGEX = /[\u0300-\u036F]/g
const NON_NAME_CHARS_REGEX = /[^a-z0-9\u4E00-\u9FFF]+/g
const WHITESPACE_REGEX = /\s+/g
const HAN_REGEX = /[\u4E00-\u9FFF]/
const ALPHA3_REGEX = /^[A-Z]{3}$/

/** 折叠大小写 / 重音 / 标点，使 "Côte d'Ivoire" 与别名表可比。 */
function foldCountryName(value: string): string {
  return value
    .normalize('NFKD')
    .replace(COMBINING_MARKS_REGEX, '')
    .toLowerCase()
    .replace(NON_NAME_CHARS_REGEX, ' ')
    .trim()
    .replace(WHITESPACE_REGEX, ' ')
}

interface CountryNameEntry { folded: string, code: string, isHan: boolean }

let countryNameIndex: { exact: Map<string, string>, substring: CountryNameEntry[] } | null = null

function buildCountryNameIndex(): NonNullable<typeof countryNameIndex> {
  if (countryNameIndex)
    return countryNameIndex
  const exact = new Map<string, string>()
  const substring: CountryNameEntry[] = []
  const seenSubstring = new Set<string>()
  for (const info of Object.values(emojiToRegionMap)) {
    // UK 在个别条目里可能以别名出现，统一归一到 GB；EU/UN 保留原码供展示。
    const code = info.code === 'UK' ? 'GB' : info.code
    for (const name of [info.en, info.zh, ...info.aliases]) {
      const folded = foldCountryName(name)
      if (!folded)
        continue
      // 先到先得：别名表里靠前的条目通常是该别名的主归属（如 korea→KR）。
      if (!exact.has(folded))
        exact.set(folded, code)
      const isHan = HAN_REGEX.test(folded)
      // 子串匹配只收足够长的名字，避免 2 字母代码在词内误命中（如 "us" in "australia"）。
      if ((isHan && folded.length >= 2) || (!isHan && folded.length >= 4)) {
        const key = `${folded}:${code}`
        if (!seenSubstring.has(key)) {
          seenSubstring.add(key)
          substring.push({ folded, code, isHan })
        }
      }
    }
  }
  for (const [name, code] of Object.entries(COUNTRY_NAME_OVERRIDES))
    exact.set(name, code)
  // 长别名优先："north korea" 胜过 "korea"，"nigeria" 胜过 "niger"。
  substring.sort((a, b) => b.folded.length - a.folded.length)
  countryNameIndex = { exact, substring }
  return countryNameIndex
}

/**
 * 把任意国家写法归一为 ISO 2 字母代码：代码本身、UK→GB、三字母代码、
 * 英文/中文国家名（含 "Hong Kong SAR" 这类带后缀写法）。
 * 无法识别返回 null（调用方应降权处理，而不是当作定位错国家直接拒绝）。
 * EU/UN 等非国家代码原样返回，是否参与校验由 isNonCountryRegionCode 决定。
 */
export function normalizeCountryCode(value: string | null | undefined): string | null {
  if (!value)
    return null
  const trimmed = value.trim()
  if (!trimmed)
    return null

  const upper = trimmed.toUpperCase()
  if (upper === 'UK')
    return 'GB'
  if (ISO_CODE_REGEX.test(upper) && (upper in COORD_MAP || NON_COUNTRY_REGION_CODES.has(upper)))
    return upper
  if (ALPHA3_REGEX.test(upper) && ALPHA3_TO_ALPHA2[upper])
    return ALPHA3_TO_ALPHA2[upper]!

  const folded = foldCountryName(trimmed)
  if (!folded)
    return null
  const { exact, substring } = buildCountryNameIndex()
  const exactHit = exact.get(folded)
  if (exactHit)
    return exactHit
  // 带后缀/前缀的名称："Hong Kong SAR, China"、"香港特别行政区"。
  const padded = ` ${folded} `
  for (const entry of substring) {
    if (entry.isHan ? folded.includes(entry.folded) : padded.includes(` ${entry.folded} `))
      return entry.code
  }
  return null
}

/** 两国家代码是否等价（归一后相同，或同属等价组）。非国家代码不与任何国家等价。 */
export function countryCodesEquivalent(a: string | null | undefined, b: string | null | undefined): boolean {
  const codeA = normalizeCountryCode(a)
  const codeB = normalizeCountryCode(b)
  if (!codeA || !codeB || isNonCountryRegionCode(codeA) || isNonCountryRegionCode(codeB))
    return false
  if (codeA === codeB)
    return true
  return COUNTRY_EQUIVALENCE_GROUPS.some(group => group.includes(codeA) && group.includes(codeB))
}

export type CountryMatch = 'match' | 'mismatch' | 'unknown'

/**
 * 在线结果国家与后台 region 的对照结论：
 * - region 缺失或为 EU/UN 等非国家代码：无可对照，直接 match（接受在线结果）；
 * - 在线结果没给国家或给了无法识别的名称：unknown（降权/守卫，不直接拒绝）；
 * - 等价组内互认：match；其余明确不同：mismatch。
 */
export function classifyCountryMatch(
  expected: string | null | undefined,
  actual: string | null | undefined,
): CountryMatch {
  const expectedCode = normalizeCountryCode(expected)
  if (!expectedCode || isNonCountryRegionCode(expectedCode))
    return 'match'
  const actualCode = normalizeCountryCode(actual)
  if (!actualCode || isNonCountryRegionCode(actualCode))
    return 'unknown'
  return countryCodesEquivalent(expectedCode, actualCode) ? 'match' : 'mismatch'
}

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => deg * Math.PI / 180
  const dLat = toRad(lat2 - lat1)
  const dLng = toRad(lng2 - lng1)
  const a = Math.sin(dLat / 2) ** 2
    + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2
  return 6371 * 2 * Math.asin(Math.min(1, Math.sqrt(a)))
}

/** 大国质心到边境城市可达数千公里，守卫半径需放宽，否则正确坐标会被误拒。 */
const LARGE_COUNTRY_CODES = new Set([
  'RU',
  'US',
  'CA',
  'CN',
  'AU',
  'BR',
  'KZ',
  'DZ',
  'CD',
  'SA',
  'MX',
  'ID',
  'SD',
  'LY',
  'IR',
  'MN',
  'PE',
  'TD',
  'NE',
  'AO',
  'ML',
  'ZA',
  'CO',
  'ET',
  'BO',
  'MR',
  'EG',
  'TZ',
  'NG',
  'VE',
  'PK',
  'TR',
  'CL',
  'AR',
  'GL',
  'MM',
  'AF',
  'SO',
  'UA',
  'MG',
  'KE',
  'YE',
  'TH',
  'ES',
  'TM',
  'CM',
  'PG',
  'SE',
  'NO',
  'FI',
  'JP',
  'VN',
  'MY',
  'PH',
  'IT',
  'NZ',
  'UZ',
  'MA',
  'IQ',
  'PY',
  'ZW',
  'DE',
  'PL',
  'OM',
])

/**
 * 无国家信息时坐标是否落在 region 国家的合理半径内。
 * 用于守卫空 countryCode 的结果：香港节点被定位到拉脱维亚时坐标离 HK 质心
 * 七千多公里，应拒绝；正常城市坐标在半径内放行。无对照国家时不守卫。
 */
export function isCoordPlausibleForCountry(
  code: string | null | undefined,
  lat: number,
  lng: number,
): boolean {
  const normalized = normalizeCountryCode(code)
  if (!normalized || isNonCountryRegionCode(normalized))
    return true
  const centroid = COORD_MAP[normalized]
  if (!centroid)
    return true
  // 等价组内任一质心都算数：region=CN 时香港坐标离 CN 质心近、离 HK 更近。
  const candidates = COUNTRY_EQUIVALENCE_GROUPS.find(group => group.includes(normalized)) ?? [normalized]
  const radiusKm = LARGE_COUNTRY_CODES.has(normalized) ? 4500 : 2500
  return candidates.some((candidate) => {
    const coord = COORD_MAP[candidate]
    return coord ? haversineKm(lat, lng, coord[0], coord[1]) <= radiusKm : false
  })
}

/**
 * 一份在线 geo 是否可与该 region 一起展示（落点/国旗一致）：
 * 国家明确冲突不可用；国家未知时坐标须落在合理半径内。
 */
export function isGeoConsistentWithRegion(
  regionCode: string | null | undefined,
  geo: { lat: number, lng: number, countryCode?: string },
): boolean {
  const verdict = classifyCountryMatch(regionCode, geo.countryCode)
  if (verdict === 'match')
    return true
  if (verdict === 'mismatch')
    return false
  return isCoordPlausibleForCountry(regionCode, geo.lat, geo.lng)
}

/**
 * 从节点 region 字段提取 ISO 2 字母代码。
 * 支持：emoji 国旗（可带后缀，如 "🇭🇰 香港"）、ISO 代码（可带后缀，如 "HK 香港"）、
 * UK→GB、EU/UN 等非国家代码、国家名（"香港" / "Hong Kong"）。
 */
export function getCountryCodeFromRegion(region: string | undefined | null): string | null {
  if (!region)
    return null
  const trimmed = region.trim()
  if (!trimmed)
    return null

  // 国旗 emoji 出现在任意位置都算数，后缀文字不影响提取。
  const flag = trimmed.match(FLAG_EMOJI_REGEX)?.[0]
  if (flag) {
    const info = emojiToRegionMap[flag]
    if (info)
      return info.code === 'UK' ? 'GB' : info.code
  }

  const exact = normalizeCountryCode(trimmed)
  if (exact)
    return exact

  // 带后缀的代码："HK 香港" / "香港 HK" / "EU West"。
  for (const match of trimmed.matchAll(ISO_TOKEN_REGEX)) {
    const token = match[1]!.toUpperCase()
    if (token === 'UK')
      return 'GB'
    if (token in COORD_MAP || NON_COUNTRY_REGION_CODES.has(token))
      return token
  }

  return null
}

/**
 * 按 ISO 代码取坐标，返回 null 表示无法定位。
 */
export function getCoordByCode(code: string | null | undefined): [number, number] | null {
  const normalized = normalizeCountryCode(code)
  if (!normalized || isNonCountryRegionCode(normalized))
    return null
  return COORD_MAP[normalized] ?? null
}
