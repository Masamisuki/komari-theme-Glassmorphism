<script setup lang="ts">
import type { NodeData } from '@/stores/nodes'
import { computed, defineAsyncComponent, onBeforeUnmount, onErrorCaptured, onMounted, ref, useAttrs, watch } from 'vue'
import { useAppStore } from '@/stores/app'
import { supportsGlobeRenderer } from '@/utils/globeCapability'

const props = defineProps<{
  nodes?: NodeData[]
}>()
const emit = defineEmits<{ rendererChange: [renderer: 'realistic' | 'cobe' | 'tiled'] }>()

const attrs = useAttrs()
const appStore = useAppStore()
const failed = ref(false)
watch(() => appStore.earthRenderer, () => {
  failed.value = false
})
onErrorCaptured(() => {
  if (appStore.earthRenderer === 'tiled' || failed.value)
    return
  failed.value = true
  return false
})

const NodeEarthCobeGlobe = defineAsyncComponent(() => import('@/components/NodeEarthCobeGlobe.vue'))
const NodeEarthRealisticGlobe = defineAsyncComponent(() => import('@/components/NodeEarthRealisticGlobe.vue'))
const NodeEarthTiledMap = defineAsyncComponent(() => import('@/components/NodeEarthTiledMap.vue'))

const effectiveRenderer = computed(() => {
  const renderer = appStore.earthRenderer
  if (renderer !== 'tiled' && (failed.value || !supportsGlobeRenderer(renderer)))
    return 'tiled'
  return renderer
})
watch(effectiveRenderer, renderer => emit('rendererChange', renderer), { immediate: true })
const components = { realistic: NodeEarthRealisticGlobe, cobe: NodeEarthCobeGlobe, tiled: NodeEarthTiledMap }
const earthComponent = computed(() => components[effectiveRenderer.value])

// 地球渲染包（three/globe.gl 约 2MB）延后加载，先让节点卡片与延迟面板拿到带宽。
// 轻量 tiled 模式无重包，不延后（含重渲染器失败回退到 tiled 的情况）。
const globeReady = ref(false)
let globeDelayTimer: number | null = null
onMounted(() => {
  globeDelayTimer = window.setTimeout(() => {
    globeReady.value = true
    globeDelayTimer = null
  }, 600)
})
onBeforeUnmount(() => {
  if (globeDelayTimer != null)
    window.clearTimeout(globeDelayTimer)
})
const showEarth = computed(() => globeReady.value || effectiveRenderer.value === 'tiled')
</script>

<template>
  <component :is="earthComponent" v-if="showEarth" v-bind="attrs" :nodes="props.nodes" @render-error="failed = true" />
  <!-- 占位与 cobe/realistic 地球等高（aspect-square + max-w-md），避免延后挂载时布局跳动 -->
  <div v-else v-bind="attrs" class="aspect-square w-full max-w-md mx-auto" aria-hidden="true" />
</template>
