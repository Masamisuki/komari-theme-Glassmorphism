/**
 * Iconify 图标离线子集
 *
 * 主题用到的图标（146 个）已打包进 src/assets/iconify-subset.json 并在启动时
 * 注册，首屏不再向 https://api.iconify.design 发请求——出口被限流时图标 CDN
 * 会和面板接口抢连接、拖慢整页。子集外的图标仍走 @iconify/vue 默认 CDN 回退。
 * 新增图标后需重新生成子集（按 prefix 调 api.iconify.design/{prefix}.json?icons=...）。
 */
import { addCollection } from '@iconify/vue'
import iconifySubset from '@/assets/iconify-subset.json'

export async function setupIconify(): Promise<void> {
  for (const collection of Object.values(iconifySubset))
    addCollection(collection as Parameters<typeof addCollection>[0])
}
