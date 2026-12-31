<script setup lang="ts">
import { CheckCircle2 } from '@lucide/vue'
import { onBeforeUnmount, watch } from 'vue'

interface Props {
  modelValue: string | null
  duration?: number
}

const props = withDefaults(defineProps<Props>(), {
  duration: 3500,
})

const emit = defineEmits<{
  'update:modelValue': [value: string | null]
}>()

let dismissTimer: ReturnType<typeof setTimeout> | null = null

function clearDismissTimer(): void {
  if (dismissTimer !== null) {
    clearTimeout(dismissTimer)
    dismissTimer = null
  }
}

watch(
  () => props.modelValue,
  (message) => {
    clearDismissTimer()
    if (message && props.duration > 0) {
      dismissTimer = setTimeout(() => {
        emit('update:modelValue', null)
      }, props.duration)
    }
  },
  { immediate: true },
)

onBeforeUnmount(() => {
  clearDismissTimer()
})
</script>

<template>
  <Transition
    enter-active-class="transition-all duration-250 ease-out"
    enter-from-class="-translate-y-2 opacity-0 scale-95"
    enter-to-class="translate-y-0 opacity-100 scale-100"
    leave-active-class="transition-all duration-150 ease-in"
    leave-from-class="translate-y-0 opacity-100 scale-100"
    leave-to-class="-translate-y-2 opacity-0 scale-95"
  >
    <div
      v-if="props.modelValue"
      role="status"
      aria-live="polite"
      class="inline-flex items-center gap-2 rounded-2xl bg-[#D8F3E5] px-4 py-2.5 text-sm font-semibold text-[#0A3622] shadow-xs"
    >
      <CheckCircle2 class="size-4 shrink-0" aria-hidden="true" />
      <span>{{ props.modelValue }}</span>
    </div>
  </Transition>
</template>
