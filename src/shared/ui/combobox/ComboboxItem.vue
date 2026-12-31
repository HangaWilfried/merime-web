<script setup lang="ts">
import type { ComboboxItemProps } from 'reka-ui'
import type { HTMLAttributes } from 'vue'
import { Check } from '@lucide/vue'
import { ComboboxItem, ComboboxItemIndicator, useForwardProps } from 'reka-ui'
import { cn } from '@/shared/lib/utils'

const props = defineProps<ComboboxItemProps & { class?: HTMLAttributes['class'] }>()

const forwardedProps = useForwardProps(props)
</script>

<template>
  <ComboboxItem
    data-slot="combobox-item"
    v-bind="forwardedProps"
    :class="
      cn(
        'relative flex w-full cursor-default select-none items-center justify-between rounded-xl px-3 py-2.5 text-sm outline-none data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground data-[disabled]:pointer-events-none data-[disabled]:opacity-50',
        props.class,
      )
    "
  >
    <slot />
    <ComboboxItemIndicator>
      <Check class="size-4 text-primary" aria-hidden="true" />
    </ComboboxItemIndicator>
  </ComboboxItem>
</template>
