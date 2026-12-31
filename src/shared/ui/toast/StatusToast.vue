<script setup lang="ts">
import { CheckCircle2, X } from '@lucide/vue'
import { onBeforeUnmount, watch } from 'vue'
import { Button } from '@/shared/ui/button'

interface Props {
  modelValue: string | null
  duration?: number
  closeLabel?: string
}

const props = withDefaults(defineProps<Props>(), {
  duration: 3500,
  closeLabel: 'Fermer la notification',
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

function closeToast(): void {
  clearDismissTimer()
  emit('update:modelValue', null)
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
    enter-from-class="translate-y-2 opacity-0 scale-95"
    enter-to-class="translate-y-0 opacity-100 scale-100"
    leave-active-class="transition-all duration-150 ease-in"
    leave-from-class="translate-y-0 opacity-100 scale-100"
    leave-to-class="translate-y-2 opacity-0 scale-95"
  >
    <div
      v-if="props.modelValue"
      role="status"
      aria-live="polite"
      class="fixed inset-x-0 bottom-[84px] z-50 mx-auto w-full max-w-md px-4 pointer-events-none"
    >
      <div
        class="pointer-events-auto flex min-h-12 items-center justify-between gap-3 rounded-xl bg-[#111C19] py-1 pl-4 pr-2 text-[#F8FAF9] shadow-md"
      >
        <div class="flex min-w-0 items-center gap-2">
          <CheckCircle2 class="size-5 shrink-0 text-[#D6F0EB]" aria-hidden="true" />
          <span class="text-sm font-normal text-[#F8FAF9]">{{ props.modelValue }}</span>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          :aria-label="props.closeLabel"
          class="size-11 shrink-0 rounded-full text-[#F8FAF9]/80 hover:bg-white/10 hover:text-[#F8FAF9] focus-visible:ring-2 focus-visible:ring-[#D6F0EB]"
          @click="closeToast"
        >
          <X class="size-5" aria-hidden="true" />
        </Button>
      </div>
    </div>
  </Transition>
</template>
