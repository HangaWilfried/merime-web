<script setup lang="ts">
import type { ComboboxInputProps } from 'reka-ui'
import type { HTMLAttributes } from 'vue'
import { ChevronsUpDown } from '@lucide/vue'
import { ComboboxAnchor, ComboboxInput, ComboboxTrigger, useForwardProps } from 'reka-ui'
import { cn } from '@/shared/lib/utils'

defineOptions({
  inheritAttrs: false,
})

const props = defineProps<ComboboxInputProps & { class?: HTMLAttributes['class'] }>()

const forwardedProps = useForwardProps(props)
</script>

<template>
  <ComboboxAnchor
    data-slot="combobox-anchor"
    class="relative flex min-h-14 w-full items-center rounded-2xl border border-input bg-card focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20"
  >
    <ComboboxInput
      data-slot="combobox-input"
      v-bind="{ ...forwardedProps, ...$attrs }"
      :class="
        cn(
          'min-w-0 flex-1 rounded-2xl border-0 bg-transparent px-4 py-3 text-base text-foreground placeholder:text-muted-foreground focus:outline-none disabled:cursor-not-allowed disabled:opacity-50',
          props.class,
        )
      "
    />
    <ComboboxTrigger class="mr-2 inline-flex size-10 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:text-foreground">
      <ChevronsUpDown class="size-4" aria-hidden="true" />
    </ComboboxTrigger>
  </ComboboxAnchor>
</template>
