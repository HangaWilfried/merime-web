<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { computed } from 'vue'
import { cn } from '@/shared/lib/utils'
import { Label } from '@/shared/ui/label'

const props = defineProps<{
  id: string
  label: string
  error?: string
  errorId?: string
  class?: HTMLAttributes['class']
}>()

const resolvedErrorId = computed(() => props.errorId ?? `${props.id}-error`)
</script>

<template>
  <div data-slot="form-field" :class="cn('flex flex-col gap-1', props.class)">
    <Label :for="props.id">{{ props.label }}</Label>
    <slot :error-id="props.error ? resolvedErrorId : undefined" :has-error="Boolean(props.error)" />
    <p v-if="props.error" :id="resolvedErrorId" class="text-sm text-error" role="alert">
      {{ props.error }}
    </p>
    <slot name="hint" />
  </div>
</template>
