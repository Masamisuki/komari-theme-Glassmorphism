import { t } from '@/i18n'

export interface ProviderInfo {
  name: string
  icon: string
}

export type ProviderMatchSource = 'custom-alias' | 'metadata' | 'asn' | 'org' | 'fallback-org'

export interface ProviderMatch extends ProviderInfo {
  source: ProviderMatchSource
  matched?: string
}

export interface ProviderResolveResult {
  primary: ProviderInfo
  seller?: ProviderMatch
  network?: ProviderMatch
  displayName: string
  tooltipLines: string[]
}

interface ProviderEntry extends ProviderInfo {
  keywords: string[]
  // 原始文本前缀（如 skyline-）：归一化会抹掉连字符，无法用 keywords 表达
  rawPrefixes?: string[]
}

interface ProviderResolveInput {
  metadata?: string
  org?: string
  asn?: string
  customAliases?: string
}

const COMPANY_SUFFIX_REGEX = /\b(?:llc|ltd|limited|inc|incorporated|gmbh|sas|bv|bhd|co|corp|corporation|company|pte|plc|sa|srl|sro|oy|ab|ag|kg|pte\s*ltd|co\s*ltd)\b/g
const ASN_PREFIX_REGEX = /^AS\d+\s*/i
const NON_ALNUM_REGEX = /[^a-z0-9\p{Script=Han}]+/gu
const SPACE_REGEX = /\s+/g
const ASN_DIGITS_REGEX = /\d+/
const CUSTOM_ALIAS_GROUP_SEPARATOR_REGEX = /[;\n]+/
const TAG_SEPARATOR_REGEX = /[;,\s]+/

const PROVIDER_DB: ProviderEntry[] = [
  { keywords: ['wawo'], name: 'WAWO', icon: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAFAAAABQCAMAAAC5zwKfAAAAclBMVEUJQbP////Y4fMyYMDc5PT09/wUSbYNRLQkVrsRR7Wsv+UpWr3z9vsuXb74+v3r8Pi0xehJcsbi6fYcULng5/WAndiOqNuluePE0e03ZcFjh89EbsTu8vqGotq6yepZfsqasd9Aa8N2lNTM1/BsjdFQeMnjjNZGAAACQklEQVRYhe3YzbaCIBAA4EA0tVLMH5TKyvL9X/GalomgjOniLpylnr4DMwyQm80aa/zXsK8uJjjnh6U8Rn2E0D5n2TJegkz0ChOxJcYY3tA38nA7G7xSs/W8lFuzQXrujHBPd7NBjLpBjNkgEcBoPrj4CFdQCToZ5/wULgVaduCanply21kE3J5cr3npB5DG1IHbE2t7Cd/ng07AOr2ZAja4cdAK3H33/UU/6VGw8kzhfaIv9RhY1UP0UK6f8wjoBO5Z9CBJHAYt2fNu+v1yEJTyV+dQv6MPgZXnSd6Ra70h0FGN71wA+lkNKupRtV5yAPSeErRKcT2/vezXXrZKKs/3eIHtlQrQCqiiHkBPATqBYnx+At3LJdApqaoeBmh3lcGw8uR6VPMFX3pEEB/uivwRaP4k0IsKpqrHlGseln4v5W/K+ABglT9oPUDglHpAQBJPvSaPg9GkeujBafXVg5PzpwGj+AdvBJxej3Ewqr2tFdq2HU5YiUPge//bcfp4PG4l/P/LAFjV95W/E01fe6NPXXse2Mx3k1HU7BUmSqCiEsRN/uy08wxwTxoESVzfOMLn47uX7WkJW0MK8Bg356+Rds+W8w1Wahn8eJv7UXiewypN+h4pPus5E8EUBvZHiIv2xvbbCHtn5rsedRh59/zzgTnkwqkexbtvLUPerbIL+pfS++YgeP11CO2+9qtI5RW9G6/htp1yAffe57sNIoxLN+g7a3rZZXDv/WWJ4HinyLrxTDHB7ArsuzXWWGONOv4AkRsgG323xZYAAAAASUVORK5CYII=' },
  { keywords: ['newnb', 'nobrand', 'nnb'], name: 'NewNB', icon: 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCA2NCA2NCI+PHJlY3Qgd2lkdGg9IjY0IiBoZWlnaHQ9IjY0IiByeD0iMTQiIGZpbGw9IiMxMTEiLz48dGV4dCB4PSIzMiIgeT0iNDMiIGZvbnQtZmFtaWx5PSJBcmlhbCxIZWx2ZXRpY2Esc2Fucy1zZXJpZiIgZm9udC1zaXplPSIzNCIgZm9udC13ZWlnaHQ9IjcwMCIgZmlsbD0iI2ZmZiIgdGV4dC1hbmNob3I9Im1pZGRsZSI+TjwvdGV4dD48L3N2Zz4K' },
  { keywords: ['nexroute'], name: 'NexRoute', icon: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAIAAAACACAMAAAD04JH5AAAAKlBMVEVHcEyPpv7K1f7///9wkP7///8hUv4lV/8cTv3///8ERf1PdP7r8P+6x//gPTm5AAAABnRSTlMA54kn/kncPoCNAAAHdklEQVR4nO1biY7qOgwdoHVMCv//u69pNm/ZYHSlJ42B2cTg4+NjJ02Tn58/+7M/+3/Y4wP7Nd/7fr/fb8t2/tN9/xrGYz9db9txuMOt2nEc2y2A+Mp78A3nY8ni2+G0E8V2v38GIbg/1lxDekLBHEAEHj6AsN+3BdarS4EiIEC3DuERol836jwxUCDsi+GvkA/O1fgZA+UbnlqYJ2FfCr+4r64TBZDMRRLukyQ8zuwvyr7ioAigCOH6BY+5NJz+Vx1DoYCQwJyvIFj0ryko8edXKoZJBJ/GD4IAHn9UAk4g2D+Nn3jMTl2Nv0A4bv1aWNO/EX39VThP3/DoVuPjvqJ/KF+c5p0gyCjia7t3BfDJsANXx9MKZAoo5joy2G9rvoH9XNNBua8MpL90knAmYC1+x8MW/ZcWILOtRcFKBQClgHZfnn8nwk/dwKZgRIApD9b8Ickhq94K/wSADQq6BJw95PBoEaD5B4+H86jTXyiwVdAjwL+fp9285kJRcPoPb34daMZ/ITApeHRKwL+el729ZIA6TwTkNx9oxh8pMDPQ7AFweybbkBNg+X/nN/sWA85ZMuxkIMd0GrCphzXw+GdFaxNg5+DRGQXqZz5fnhDAyi+7qm++NVVg5aBXAwTAJUStAFL6yABYxYhmHXQkQFNwastigODAEQMYJohaBN0ipACenvjj7ed6KgYsCPgNgFiLTH203AYMYGAAvFJhT4MCwFWLVH2s9UsATvqPOTg0gLZ/CeBptD/XSIEpgfOlymAJQKxFkK5NBjT/GMvgGwBBBlmCZMgdMpD4B6sRrAEIMpA9MDPQbkQIhYCvAZSWrKcchAFjMEiYvgcQZFDGH5aEFgBMFRh18DWAODcg/nMG2gwU7/AbKQjDvbwGjOZNAEn/8GsaeF7DPZ3/50yYDOAXDAAF8CYA3p7OfKsvAwCSEgzxf66B90YQbJ4pIOXB1kBuwenLPIBL6QSApxywaW+mQWsASQbgiv9zDbw9nZy8PJU/tMoQWRbWRAhSAx4OJYPahi0Gau0X99MA8tyHAnD+RhBsfMS1NYB5AMg1+BUDoijrNXCGwRnAIv3SA+YZKJM/DgCRAHh5QsGVCiVC6jw+5xlIIy4H4JDKIHlxdhUwAhArBWMA0GQAgNXiIaaeDQaQPhY1AAwAsD888xVY6QQWA7wCJmdEhQLeiJLoCIBUi00GyERsmgG++MMBxG4jW3KjCvIkoApwOgV0/VcyIGXg6NzLGo6RCXAMgLCvNJCzLVpyAwBaDxwAoPzHqadIQWx4siUPGGAiXGBAjYZl+NEtucUA8h40YkAIUGmgeqK1iNhkAGkLmmKA6q/NAKAtA4MBKYAeACgMQKGgwYDZkhUDSoDzVVAvfQwGoi/ZkjUAKb6RBvIFN62BlgZCEogMchLsMqwQehqA+oKqAIOBgkC2ZKaMm6fdj1NgAeDrn3Thp8WAbsnIGVD6gz4DVXbsKRmgployZ0Drv8MAoYDnANoMGLXYYqAUwAwDLAO9FOiWrBkg7WdSAxxGnwEQLdkrEVb+qQx7DABVQFz06AGQLdnUAJHfZb7HAEUBuhGpHAgZWGUoSqDXB0CuwPXLUMvgZjAgvQ87IV3+H6dAtmSlAe2+owEwMjBigMvgRQHUBjylAeG9XHmPACBryVIDqwyU0aCufwwZAL/ZAABFG+gBUP2nUDAGwGVAGCCOYQyg9F9gGZgAwGuRAmADcbGmBmofLAqcYwD8YQEA6XmYAuZ+ngEQLZkzMK2B3AZq9PHLFAA2PbI0MJUCWYFp2WcGACgZEA0oGG0GgK69raRAy2BJAz9h9whpRFCQzAI4QxW1WDVgpEDdOo3bV1j1FQwzAC4/XAY9Deh7t5EBzn+55B8DSB/sJhkw7hvu6cY460Iw3YiS0lhLJmOBNOPOaW0EpADSGuAQQNE6k8Hb296tKrzuXILwX9edRqMhEbvnAKaLIIgA6a0XtvJWwrLuQ6X4y+JLAbC1GbD2cOx1v0HVX+KjaMv2XxeBwodntK+mf3TWLpaQgzoJoijqFZi1MYVc/KVaTAhc078lgZCDjew6qRZvhbn36/VGy79egPLb6/lqKjD83d7JFOqASoAj8ac14ierIMnH9eZVAqIMlWOnnbL4rcvfgTU3k+236pvfB2r6RyqBCQi+R0BUAe3BI/dqAYYvw7QIaG8ovJrRFPUaAJv09CD43pbKfSMCmItfXP+asw/mv7ut9XHPd6GcAQEtAKUDjeQXy8L3dnReCDqb4LR/Qb45/RTW3dP6c+3rbe9/6ud/XIE+CGC0xz4isCJuhM+vfwcK6O8qFhxI/4QCmf+hCC4BeD/jv8kB0h8/qb8Z/lsIYvCZApJ1tv7UF4F382cswgkPrjiaAD3+iUVIMwFn/S+c8QhnXJBkHJDzoFZ/O+H7FP7aKZfrlA+DkAnQ8Y/z73Ep/ETCfosQctzxB6J91Ygb3n04YbMWPoHgYmyZgMX4fSi9M/pPz5vlw2ad+JqkB9/orvNun0RPMYTzdscntt2+O2xXMMQTh8u2f3/a8M/+7M/+hf0HpKxMLdzhu4cAAAAASUVORK5CYII=' },
  { keywords: ['ppflight'], name: 'PPFlight', icon: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAIAAAACACAMAAAD04JH5AAAAJ1BMVEVHcEwRExkSFBoaHSIRFBkRFBr+/v4AAAG1tbfu7u/S09SCg4VTVVjywauLAAAABXRSTlMAJeb9oxYlmA0AAALtSURBVHic7Vtrk4MgDGyLigL///eefdiKLC9D4s3ofurMzXXXTUICxdvtwoULF0Lcu0fPgEd3L6LvOMgX5DWw0r8kpPlZvPfxSJhw56d/Iq5Ahj+uQMD/Dw7Kvx9gJgolwBsoCIIGzKVwYAa+EVogagDKAmEBYQxk+UElHi1AtAifCLLwaAGHOyAiQCUECIZAQQHnCAFVgKYiJSCfA1rZ0UwUjGsFtQ5oNQ5ETBQHtKXSD4NKCkg70ILfefx1DrTgtz5/pQN0/m8CLqthjQOanH+D0dsvrXFAk/mngL/GgQYZsCqAWAgSDtAj4EIDRAUg/qoQEAWsC/A3Ecg5MAbPrwQcmMw4LR8BO5sDM+9onXs17kXAeg1YzWRNHXjxWrcMDP3MqM3vz9tVuJ0D7wdWYN5Y86NliOiAT5z/l2brQJY4ItnvRNVT8fx1UxlxhB/GoKodFxLH+IcBLEV8GxOUsyAJ2PYFsGYKBDRx4BkoWLNgJaA6oINtSq+cc98FOCLgVwa1Y/kGamaz1o4zjDGYtZ0DPt2UpduVA6wT0aA2/osL+BpwxEAyoKFcdCTD/VhUANs8UIhPM1ziv6cb0tCffCwHJaAkHYADoaADxmtDCQFMDoTbokWJjAC4I8ACOEIwpuZIdgeMDei9NCAKmEwK8wy/naK3OUgNgak4FcY2EB1ADbYcaCGqdqCSL8ChDiABnA48kU1CGQfanZDUCUBJIB2C/y9Asgrg3vBUDkABQg7Eh1JuB9p3QxK7tACEU7VjiLOW4SWgmQCw5ZIVkNhz7RRQWQVkfqIDdANoAugjKU0AsQTIp2QN/K8U8DomX+DKfzxqJaAv3fiSBBx+oVFAgD8XbfkFb7a/1QQCZO4Vf10ILzYLXygEt9tFYxBGIG8BPGjZRd5H3rEQvF2ObvfPiD9js6f/APPz5WH2pLxMQRMbognwUcBQCmr1Af9snctE7xdXMjKvemEJ7VD2wt296x4M6Apf97tw4cLZ8AcqHgJBrOhimwAAAABJRU5ErkJggg==' },
  { keywords: ['cloudnium'], name: 'Cloudnium', icon: 'data:image/png;base64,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' },
  { keywords: ['skyline-connect', 'skylineconnect', 'cyberverse'], rawPrefixes: ['skyline-', 'skyline_'], name: 'Skyline Connect', icon: 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9Ii0yMy40IC02LjM4IDUyLjcgNTIuNyIgZmlsbD0ibm9uZSI+PHN0eWxlPi5ve2ZpbGw6IzhhNzZjMjtzdHJva2U6IzhhNzZjMn08L3N0eWxlPjxwYXRoIGNsYXNzPSJvIiBkPSJNLTEgMy44M0wxOS40IC0zLjI2TDIyIDEwLjA4TDE1LjQgOS43M0wxNC4yIDcuNjNMNy42IDEwTDcuNiAyNy44NUwxMi40IDI2Ljc0TDExLjQgMjIuNTZMMjUgMjIuNjVMMTguNiAzOC40TDE2LjkgMzQuMjFMLTEgMzguODVaTTIyLjEgLTAuMzZMMjQuNyAxMi45OEwyMiAxMC4wOEwxOS40IC0zLjI2Wk0yNC43IDEyLjk4TDE4LjEgMTIuNjNMMTUuNCA5LjczTDIyIDEwLjA4Wk0xNi45IDEwLjUzTDEwLjMgMTIuOUw3LjYgMTBMMTQuMiA3LjYzWk0xMC4zIDEyLjlMMTAuMyAzMC43NUw3LjYgMjcuODVMNy42IDEwWk0yNy43IDI1LjU1TDIxLjMgNDEuM0wxOC42IDM4LjRMMjUgMjIuNjVaTTE5LjYgMzcuMTFMMS43IDQxLjc1TC0xIDM4Ljg1TDE2LjkgMzQuMjFaTS0yMC40IDAuOTNMMC44IDMuMUwwIDE1Ljg0TC01LjYgMTMuMDFMLTYuNiAxMC43NEwtMTMuNCAxMC4xOUwtMTIuOSAxNC43M0wyLjYgMjAuNTJMMS40IDQwLjNMLTE4LjYgMzMuOThMLTIxLjggMTkuOThMLTE0LjYgMjMuNjlMLTEzLjQgMjYuOTZMLTYuNCAyOC4xM0wtNi43IDIzLjk4TC0yMC44IDE4LjE4Wk0zLjUgNkwyLjcgMTguNzRMMCAxNS44NEwwLjggMy4xWk0yLjcgMTguNzRMLTIuOSAxNS45MUwtNS42IDEzLjAxTDAgMTUuODRaTS0zLjkgMTMuNjRMLTEwLjcgMTMuMDlMLTEzLjQgMTAuMTlMLTYuNiAxMC43NFpNLTEwLjcgMTMuMDlMLTEwLjIgMTcuNjNMLTEyLjkgMTQuNzNMLTEzLjQgMTAuMTlaTTUuMyAyMy40Mkw0LjEgNDMuMkwxLjQgNDAuM0wyLjYgMjAuNTJaTTQuMSA0My4yTC0xNS45IDM2Ljg4TC0xOC42IDMzLjk4TDEuNCA0MC4zWk0tMTEuOSAyNi41OUwtMTAuNyAyOS44NkwtMTMuNCAyNi45NkwtMTQuNiAyMy42OVpNLTQgMjYuODhMLTE4LjEgMjEuMDhMLTIwLjggMTguMThMLTYuNyAyMy45OFpNLTE2IDcuMDRMLTAuOCAxMC41NUwtMC44IDI0LjgzTC00LjggMjMuOTFMLTQuOCAzMS4zOUwtMTYgMjguOFoiIHN0cm9rZS13aWR0aD0iMy4yIiBzdHJva2UtbGluZWpvaW49InJvdW5kIi8+PHBhdGggZD0iTS0xIDMuODNMMTkuNCAtMy4yNkwyMiAxMC4wOEwxNS40IDkuNzNMMTQuMiA3LjYzTDcuNiAxMEw3LjYgMjcuODVMMTIuNCAyNi43NEwxMS40IDIyLjU2TDI1IDIyLjY1TDE4LjYgMzguNEwxNi45IDM0LjIxTC0xIDM4Ljg1WiIgZmlsbD0iIzk0NzRmZiIgc3Ryb2tlPSIjOTQ3NGZmIiBzdHJva2Utd2lkdGg9IjAuNiIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIiBzdHJva2UtbGluZWpvaW49InJvdW5kIi8+PHBhdGggY2xhc3M9Im8iIGQ9Ik0tMjAuNCAwLjkzTDAuOCAzLjFMMCAxNS44NEwtNS42IDEzLjAxTC02LjYgMTAuNzRMLTEzLjQgMTAuMTlMLTEyLjkgMTQuNzNMMi42IDIwLjUyTDEuNCA0MC4zTC0xOC42IDMzLjk4TC0yMS44IDE5Ljk4TC0xNC42IDIzLjY5TC0xMy40IDI2Ljk2TC02LjQgMjguMTNMLTYuNyAyMy45OEwtMjAuOCAxOC4xOFpNLTE2IDcuMDRMLTAuOCAxMC41NUwtMC44IDI0LjgzTC00LjggMjMuOTFMLTQuOCAzMS4zOUwtMTYgMjguOFoiIHN0cm9rZS13aWR0aD0iMyIgc3Ryb2tlLWxpbmVqb2luPSJyb3VuZCIvPjxwYXRoIGQ9Ik0tMjAuNCAwLjkzTDAuOCAzLjFMMCAxNS44NEwtNS42IDEzLjAxTC02LjYgMTAuNzRMLTEzLjQgMTAuMTlMLTEyLjkgMTQuNzNMMi42IDIwLjUyTDEuNCA0MC4zTC0xOC42IDMzLjk4TC0yMS44IDE5Ljk4TC0xNC42IDIzLjY5TC0xMy40IDI2Ljk2TC02LjQgMjguMTNMLTYuNyAyMy45OEwtMjAuOCAxOC4xOFoiIGZpbGw9IiM1YTJlZTYiIHN0cm9rZT0iIzVhMmVlNiIgc3Ryb2tlLXdpZHRoPSIwLjYiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIgc3Ryb2tlLWxpbmVqb2luPSJyb3VuZCIvPjwvc3ZnPgo=' },
  { keywords: ['nuyek'], name: 'Nuyek', icon: 'data:image/png;base64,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' },
  { keywords: ['vultr', 'choopa', 'constant'], name: 'Vultr', icon: 'simple-icons:vultr' },
  { keywords: ['linode', 'akamai'], name: 'Akamai (Linode)', icon: 'simple-icons:akamai' },
  { keywords: ['digitalocean', 'digital ocean'], name: 'DigitalOcean', icon: 'simple-icons:digitalocean' },
  { keywords: ['amazon', 'aws', 'amazon web services'], name: 'Amazon AWS', icon: 'simple-icons:amazonaws' },
  { keywords: ['google cloud', 'google', 'gcp'], name: 'Google Cloud', icon: 'simple-icons:googlecloud' },
  { keywords: ['microsoft', 'azure'], name: 'Microsoft Azure', icon: 'simple-icons:microsoftazure' },
  { keywords: ['cloudflare'], name: 'Cloudflare', icon: 'simple-icons:cloudflare' },
  { keywords: ['hetzner'], name: 'Hetzner', icon: 'simple-icons:hetzner' },
  { keywords: ['ovh', 'ovhcloud'], name: 'OVHcloud', icon: 'simple-icons:ovh' },
  { keywords: ['contabo'], name: 'Contabo', icon: 'tabler:server' },
  { keywords: ['oracle'], name: 'Oracle Cloud', icon: 'simple-icons:oracle' },
  { keywords: ['ibm', 'softlayer'], name: 'IBM Cloud', icon: 'simple-icons:ibmcloud' },
  { keywords: ['scaleway', 'iliad', 'online sas'], name: 'Scaleway', icon: 'simple-icons:scaleway' },
  { keywords: ['tencent', 'qcloud', '腾讯云'], name: '腾讯云', icon: 'simple-icons:tencentqq' },
  { keywords: ['alibaba', 'aliyun', '阿里云'], name: '阿里云', icon: 'data:image/svg+xml;base64,PHN2ZyBoZWlnaHQ9IjFlbSIgc3R5bGU9ImZsZXg6bm9uZTtsaW5lLWhlaWdodDoxIiB2aWV3Qm94PSIwIDAgMjQgMjQiIHdpZHRoPSIxZW0iIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PHRpdGxlPkFsaWJhYmFDbG91ZDwvdGl0bGU+PHBhdGggZD0iTTE0Ljc1MiA0LjY0aDUuMjc0QzIyLjI0MiA0LjY0IDI0IDYuNDc1IDI0IDguNjkxVjE1LjhhMy45NDcgMy45NDcgMCAwMS0zLjk3NCAzLjk3NWgtNS4yNzRsMS4yOTktMS44MzUgMy44MjItMS4yMjJjLjY4OC0uMjMgMS4xNDYtLjkxOCAxLjE0Ni0xLjYwNXYtNS44MWMwLS42ODctLjQ1OC0xLjM3NS0xLjE0Ni0xLjYwNUwxNi4wNSA2LjQ3NWwtMS4zLTEuODM1ek0yLjk4IDE1LjExMWMwIC42ODguNDYgMS4zNzYgMS4xNDcgMS42MDZsMy44MjIgMS4xNDYgMS4zIDEuODM1SDMuOTc0QTMuOTQ3IDMuOTQ3IDAgMDEwIDE1LjcyM1Y4LjY5YzAtMi4yMTYgMS43NTgtNC4wNSAzLjk3NS00LjA1aDUuMjczTDcuOTUgNi40NzQgNC4xMjcgNy42OTdjLS42ODguMjMtMS4xNDYuOTE4LTEuMTQ2IDEuNjA2djUuODA4eiIgZmlsbD0iI0ZGNkEwMCI+PC9wYXRoPjxwYXRoIGQ9Ik0xNi4wNTEgMTEuMjEzSDguMDI1djEuODM1aDguMDI2di0xLjgzNXoiIGZpbGw9IiNGRjZBMDAiPjwvcGF0aD48L3N2Zz4=' },
  { keywords: ['huawei', '华为云'], name: '华为云', icon: 'simple-icons:huawei' },
  { keywords: ['china mobile', 'cmi'], name: 'China Mobile (CMI)', icon: 'tabler:server' },
  { keywords: ['china unicom', 'unicom', 'cuii'], name: 'China Unicom', icon: 'tabler:server' },
  { keywords: ['china telecom', 'chinanet', 'ctg'], name: 'China Telecom', icon: 'tabler:server' },

  { keywords: ['racknerd', 'rack nerd'], name: 'RackNerd', icon: 'tabler:server' },
  { keywords: ['greencloud', 'green cloud', 'greencloudvps'], name: 'GreenCloudVPS', icon: 'tabler:server' },
  { keywords: ['hosthatch', 'host hatch'], name: 'HostHatch', icon: 'tabler:server' },
  { keywords: ['hostdare', 'host dare'], name: 'HostDare', icon: 'tabler:server' },
  { keywords: ['virmach', 'vir mach'], name: 'VirMach', icon: 'tabler:server' },
  { keywords: ['servarica'], name: 'Servarica', icon: 'tabler:server' },
  { keywords: ['bytevirt', 'byte virt'], name: 'ByteVirt', icon: 'tabler:server' },
  { keywords: ['spartanhost', 'spartan host'], name: 'SpartanHost', icon: 'tabler:server' },
  { keywords: ['lightnode', 'light node'], name: 'LightNode', icon: 'tabler:server' },
  { keywords: ['netcup'], name: 'Netcup', icon: 'tabler:server' },
  { keywords: ['time4vps', 'time 4 vps'], name: 'Time4VPS', icon: 'tabler:server' },
  { keywords: ['aeza'], name: 'Aeza', icon: 'tabler:server' },
  { keywords: ['pq.hosting', 'pqhosting', 'pq hosting'], name: 'PQ.Hosting', icon: 'tabler:server' },
  { keywords: ['xtom', 'x tom', 'v.ps', 'vps.hosting'], name: 'V.PS (xTom)', icon: 'tabler:server' },
  { keywords: ['dmit'], name: 'DMIT', icon: 'tabler:server' },
  { keywords: ['akile'], name: 'Akile', icon: 'tabler:server' },
  { keywords: ['misaka'], name: 'Misaka', icon: 'tabler:server' },
  { keywords: ['cloudie'], name: 'Cloudie', icon: 'tabler:server' },
  { keywords: ['gigsgigscloud', 'gigsgigs', 'gigs gigs cloud'], name: 'GigsGigsCloud', icon: 'tabler:server' },
  { keywords: ['evolution host', 'evolutionhost'], name: 'Evolution Host', icon: 'tabler:server' },
  { keywords: ['nexusbytes', 'nexus bytes'], name: 'NexusBytes', icon: 'tabler:server' },
  { keywords: ['hostslick', 'host slick'], name: 'HostSlick', icon: 'tabler:server' },
  { keywords: ['frantech', 'buyvm', 'buy vm'], name: 'BuyVM', icon: 'tabler:server' },
  { keywords: ['bandwagonhost', 'bandwagon host', 'it7'], name: 'BandwagonHost', icon: 'tabler:server' },
  { keywords: ['colocrossing', 'colo crossing'], name: 'ColoCrossing', icon: 'tabler:server' },
  { keywords: ['path.net', 'pathnet'], name: 'Path.net', icon: 'tabler:server' },
  { keywords: ['alice networks', 'alice'], name: 'Alice Networks', icon: 'tabler:server' },
  { keywords: ['psychz'], name: 'Psychz Networks', icon: 'tabler:server' },
  { keywords: ['m247'], name: 'M247', icon: 'tabler:server' },
  { keywords: ['zenlayer'], name: 'Zenlayer', icon: 'tabler:server' },
  { keywords: ['leaseweb'], name: 'Leaseweb', icon: 'tabler:server' },
  { keywords: ['g-core', 'gcore'], name: 'Gcore', icon: 'tabler:server' },
  { keywords: ['kamatera'], name: 'Kamatera', icon: 'tabler:server' },
  { keywords: ['clouvider'], name: 'Clouvider', icon: 'tabler:server' },
  { keywords: ['interserver', 'inter server'], name: 'InterServer', icon: 'tabler:server' },
  { keywords: ['cloudcone', 'cloud cone'], name: 'CloudCone', icon: 'tabler:server' },
  { keywords: ['crunchbits', 'crunch bits'], name: 'Crunchbits', icon: 'tabler:server' },
  { keywords: ['alphavps', 'alpha vps'], name: 'AlphaVPS', icon: 'tabler:server' },
  { keywords: ['webhorizon', 'web horizon'], name: 'WebHorizon', icon: 'tabler:server' },
  { keywords: ['terrahost', 'terra host'], name: 'TerraHost', icon: 'tabler:server' },
  { keywords: ['advin', 'advin servers'], name: 'Advin Servers', icon: 'tabler:server' },
  { keywords: ['datapacket', 'data packet'], name: 'DataPacket', icon: 'tabler:server' },
  { keywords: ['hivelocity', 'hive velocity'], name: 'Hivelocity', icon: 'tabler:server' },
  { keywords: ['worldstream', 'world stream'], name: 'WorldStream', icon: 'tabler:server' },
  { keywords: ['hostpapa'], name: 'HostPapa', icon: 'tabler:server' },
  { keywords: ['hytron', 'hinet'], name: 'Hytron', icon: 'tabler:server' },
  { keywords: ['hurricane electric', 'he.net'], name: 'Hurricane Electric', icon: 'tabler:server' },
]

const ASN_PROVIDER_DB: Record<string, ProviderInfo> = {
  AS36352: { name: 'ColoCrossing', icon: 'tabler:server' },
  AS53667: { name: 'FranTech (BuyVM)', icon: 'tabler:server' },
  AS20473: { name: 'Vultr (Choopa)', icon: 'simple-icons:vultr' },
  AS14061: { name: 'DigitalOcean', icon: 'simple-icons:digitalocean' },
  AS24940: { name: 'Hetzner', icon: 'simple-icons:hetzner' },
  AS16276: { name: 'OVHcloud', icon: 'simple-icons:ovh' },
  AS63949: { name: 'Akamai (Linode)', icon: 'simple-icons:akamai' },
  AS13335: { name: 'Cloudflare', icon: 'simple-icons:cloudflare' },
  AS51167: { name: 'Contabo', icon: 'tabler:server' },
  AS9009: { name: 'M247', icon: 'tabler:server' },
  AS8100: { name: 'ColoCrossing', icon: 'tabler:server' },
  AS35916: { name: 'Multacom', icon: 'tabler:server' },
  AS60068: { name: 'Datacamp', icon: 'tabler:server' },
  AS62240: { name: 'Clouvider', icon: 'tabler:server' },
  AS47890: { name: 'UNMANAGED LTD', icon: 'tabler:server' },
  AS212027: { name: 'YxVM', icon: 'tabler:server' },
}

const SOURCE_LABELS = {
  'custom-alias': 'home.aliasSource',
  'metadata': 'home.metadataSource',
  'asn': 'home.asnSource',
  'org': 'home.orgSource',
  'fallback-org': 'home.originalOrg',
} as const

function providerName(match: ProviderMatch): string {
  if (match.source === 'metadata' || match.source === 'org') {
    switch (match.name) {
      case '腾讯云': return t('home.tencentCloud')
      case '阿里云': return t('home.alibabaCloud')
      case '华为云': return t('home.huaweiCloud')
    }
  }
  return match.name
}

interface NormalizedText {
  spaced: string
  compact: string
}

const NORMALIZED_TEXT_CACHE_LIMIT = 1000
const RESOLVE_CACHE_LIMIT = 800
const normalizedTextCache = new Map<string, NormalizedText>()
const customAliasCache = new Map<string, ProviderEntry[]>()
const resolveCache = new Map<string, ProviderResolveResult | null>()

function setBoundedCacheValue<K, V>(cache: Map<K, V>, key: K, value: V, limit: number): void {
  if (cache.size >= limit) {
    const firstKey = cache.keys().next().value as K | undefined
    if (firstKey !== undefined)
      cache.delete(firstKey)
  }
  cache.set(key, value)
}

function normalizeText(value: string): NormalizedText {
  const cached = normalizedTextCache.get(value)
  if (cached)
    return cached

  const spaced = value
    .normalize('NFKC')
    .replace(ASN_PREFIX_REGEX, '')
    .toLowerCase()
    .replace(NON_ALNUM_REGEX, ' ')
    .replace(COMPANY_SUFFIX_REGEX, ' ')
    .replace(SPACE_REGEX, ' ')
    .trim()
  const normalized = { spaced, compact: spaced.replace(SPACE_REGEX, '') }
  setBoundedCacheValue(normalizedTextCache, value, normalized, NORMALIZED_TEXT_CACHE_LIMIT)
  return normalized
}

function matchesKeyword(text: NormalizedText, keyword: string): boolean {
  const normalizedKeyword = normalizeText(keyword)
  return Boolean(
    (normalizedKeyword.spaced && text.spaced.includes(normalizedKeyword.spaced))
    || (normalizedKeyword.compact && text.compact.includes(normalizedKeyword.compact)),
  )
}

function normalizeAsn(asn?: string): string {
  const digits = asn?.match(ASN_DIGITS_REGEX)?.[0]
  return digits ? `AS${digits}` : ''
}

function isSameProvider(a?: ProviderInfo | null, b?: ProviderInfo | null): boolean {
  if (!a || !b)
    return false
  return normalizeText(a.name).compact === normalizeText(b.name).compact
}

function providerFromName(name: string): ProviderInfo {
  const normalizedName = normalizeText(name)
  const matched = PROVIDER_DB.find(provider => normalizeText(provider.name).compact === normalizedName.compact)
  return matched ? { name: matched.name, icon: matched.icon } : { name: name.trim(), icon: 'tabler:server' }
}

function parseCustomAliases(config?: string): ProviderEntry[] {
  const key = config?.trim() ?? ''
  if (!key)
    return []

  const cached = customAliasCache.get(key)
  if (cached)
    return cached

  const entries = key
    .split(CUSTOM_ALIAS_GROUP_SEPARATOR_REGEX)
    .map((group) => {
      const [rawName, rawAliases] = group.split(':')
      const name = rawName?.trim()
      if (!name)
        return null
      const provider = providerFromName(name)
      const aliases = rawAliases?.split(',').map(alias => alias.trim()).filter(Boolean) ?? []
      return { ...provider, keywords: [name, ...aliases] }
    })
    .filter((entry): entry is ProviderEntry => Boolean(entry))

  customAliasCache.set(key, entries)
  return entries
}

const REGEX_ESCAPE_REGEX = /[.*+?^${}()|[\]\\]/g

function matchesRawPrefix(text: string, provider: ProviderEntry): string | null {
  if (!provider.rawPrefixes?.length)
    return null
  const lower = text.toLowerCase()
  return provider.rawPrefixes.find(prefix =>
    new RegExp(`(?:^|[^a-z0-9])${prefix.replace(REGEX_ESCAPE_REGEX, '\\$&')}`).test(lower),
  ) ?? null
}

function detectProviderInEntries(text: string, entries: ProviderEntry[], source: ProviderMatchSource): ProviderMatch | null {
  if (!text.trim())
    return null

  const normalized = normalizeText(text)
  if (!normalized.spaced)
    return null

  for (const provider of entries) {
    const matched = provider.keywords.find(keyword => matchesKeyword(normalized, keyword)) ?? matchesRawPrefix(text, provider)
    if (matched)
      return { name: provider.name, icon: provider.icon, source, matched }
  }

  return null
}

export function detectProvider(text: string): ProviderMatch | null {
  return detectProviderInEntries(text, PROVIDER_DB, 'metadata')
}

export function detectProviderByAsn(asn?: string): ProviderMatch | null {
  const key = normalizeAsn(asn)
  const provider = key ? ASN_PROVIDER_DB[key] : null
  return provider ? { ...provider, source: 'asn', matched: key } : null
}

export function cleanProviderOrg(org: string): string {
  return org.replace(ASN_PREFIX_REGEX, '').trim()
}

export function providerSourceLabel(source: ProviderMatchSource): string {
  return t(SOURCE_LABELS[source])
}

export function resolveProviderInfo(input: ProviderResolveInput): ProviderResolveResult | null {
  const cacheKey = [input.metadata ?? '', input.org ?? '', input.asn ?? '', input.customAliases ?? ''].join('')
  if (resolveCache.has(cacheKey))
    return resolveCache.get(cacheKey) ?? null

  const customEntries = parseCustomAliases(input.customAliases)
  const seller = input.metadata
    ? detectProviderInEntries(input.metadata, customEntries, 'custom-alias') ?? detectProvider(input.metadata)
    : null
  const byAsn = detectProviderByAsn(input.asn)
  const byOrg = input.org ? detectProviderInEntries(input.org, PROVIDER_DB, 'org') : null
  const fallbackOrg = input.org
    ? (() => {
        const orgName = cleanProviderOrg(input.org ?? '')
        return orgName ? { name: orgName, icon: 'tabler:server', source: 'fallback-org' as const } : null
      })()
    : null
  const network = byAsn ?? byOrg ?? fallbackOrg
  const primary = seller ?? network

  if (!primary) {
    setBoundedCacheValue(resolveCache, cacheKey, null, RESOLVE_CACHE_LIMIT)
    return null
  }

  const shouldShowNetwork = seller && network && !isSameProvider(seller, network)
  const cleanedOrg = input.org ? cleanProviderOrg(input.org) : ''
  // Keep the cached match independent of language and localize only the displayed fields.
  const result = {
    primary,
    seller: seller ?? undefined,
    network: network ?? undefined,
    get displayName() {
      return shouldShowNetwork ? `${providerName(seller)} / ${providerName(network)}` : providerName(primary)
    },
    get tooltipLines() {
      const lines: string[] = []
      if (seller) {
        lines.push(t('home.provider', { name: providerName(seller) }))
        const match = seller.matched ? t('home.match', { match: seller.matched }) : ''
        lines.push(t('home.source', { source: providerSourceLabel(seller.source) + match }))
      }
      if (network && (!seller || shouldShowNetwork))
        lines.push(t('home.network', { name: providerName(network) }))
      if (input.asn)
        lines.push(t('home.asn', { asn: input.asn }))
      if (cleanedOrg)
        lines.push(t('home.org', { org: cleanedOrg }))
      return lines
    },
  }
  setBoundedCacheValue(resolveCache, cacheKey, result, RESOLVE_CACHE_LIMIT)
  return result
}

// 首页卡片厂商图标：节点标签 provider:<厂商> 手动指定（provider:none 隐藏），
// 未指定时按节点名自动匹配厂商库。
export function resolveNodeProviderIcon(name: string, tags?: string): ProviderInfo | null {
  const manual = tags?.split(TAG_SEPARATOR_REGEX).find(tag => tag.toLowerCase().startsWith('provider:'))
  if (manual) {
    const key = manual.slice('provider:'.length).toLowerCase()
    if (key === 'none' || key === 'off')
      return null
    const compactKey = normalizeText(key).compact
    const matched = PROVIDER_DB.find(provider =>
      provider.keywords.some(keyword => normalizeText(keyword).compact === compactKey)
      || normalizeText(provider.name).compact === compactKey)
    if (matched)
      return { name: matched.name, icon: matched.icon }
  }
  const normalized = normalizeText(name)
  const matched = PROVIDER_DB.find(provider =>
    provider.keywords.some(keyword => matchesKeyword(normalized, keyword)) || matchesRawPrefix(name, provider))
  return matched ? { name: matched.name, icon: matched.icon } : null
}
