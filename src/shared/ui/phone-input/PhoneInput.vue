<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { cn } from '@/shared/lib/utils'
import { Input } from '@/shared/ui/input'

const props = withDefaults(
  defineProps<{
    id?: string
    name?: string
    countryCode?: string
    countryCodeLabel?: string
    placeholder?: string
    maxlength?: number
    invalid?: boolean
    describedBy?: string
    class?: HTMLAttributes['class']
  }>(),
  {
    id: undefined,
    name: 'phone',
    countryCode: '+237',
    countryCodeLabel: undefined,
    placeholder: undefined,
    maxlength: 12,
    invalid: false,
    describedBy: undefined,
    class: undefined,
  },
)

const modelValue = defineModel<string>({ default: '' })
</script>

<template>
  <div
    data-slot="phone-input"
    :class="
      cn(
        'flex min-h-14 items-center overflow-hidden rounded-2xl border border-input bg-card focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20',
        props.invalid && 'border-destructive',
        props.class,
      )
    "
  >
    <span v-if="props.countryCodeLabel" class="sr-only">{{ props.countryCodeLabel }}</span>
    <span class="shrink-0 px-4 text-sm font-semibold tabular-nums">{{ props.countryCode }}</span>
    <span class="h-6 w-px shrink-0 bg-border" aria-hidden="true"></span>
    <Input
      :id="props.id"
      v-model="modelValue"
      :name="props.name"
      type="tel"
      inputmode="numeric"
      autocomplete="tel-national"
      :maxlength="props.maxlength"
      :placeholder="props.placeholder"
      :aria-invalid="props.invalid"
      :aria-describedby="props.describedBy"
      class="min-h-0 flex-1 rounded-none border-0 bg-transparent px-3 py-4 text-sm tabular-nums focus-visible:ring-0"
    />
  </div>
</template>
