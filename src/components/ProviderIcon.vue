<script setup lang="ts">
import { Icon } from '@iconify/vue'
import { computed } from 'vue'
import { resolveNodeProviderIcon } from '@/utils/providerInfo'

const props = withDefaults(defineProps<{
  name: string
  tags?: string
  size?: number
}>(), { size: 16 })

const provider = computed(() => resolveNodeProviderIcon(props.name, props.tags))
</script>

<template>
  <Icon
    v-if="provider && !provider.icon.startsWith('data:')"
    :icon="provider.icon"
    :width="size"
    :height="size"
    class="shrink-0"
    :title="provider.name"
  />
  <img
    v-else-if="provider"
    :src="provider.icon"
    :alt="provider.name"
    :title="provider.name"
    :style="{ width: `${size}px`, height: `${size}px` }"
    class="shrink-0 rounded-[3px] object-contain"
    loading="lazy"
  >
</template>
