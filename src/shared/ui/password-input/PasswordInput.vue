<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Eye, EyeOff } from '@lucide/vue'
import { ref } from 'vue'
import { cn } from '@/shared/lib/utils'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'

const props = withDefaults(
  defineProps<{
    id?: string
    name?: string
    autocomplete?: string
    placeholder?: string
    showLabel: string
    hideLabel: string
    invalid?: boolean
    describedBy?: string
    class?: HTMLAttributes['class']
  }>(),
  {
    id: undefined,
    name: 'password',
    autocomplete: 'current-password',
    placeholder: undefined,
    invalid: false,
    describedBy: undefined,
    class: undefined,
  },
)

const modelValue = defineModel<string>({ default: '' })
const showPassword = ref(false)
</script>

<template>
  <div
    data-slot="password-input"
    :class="
      cn(
        'flex min-h-14 items-center overflow-hidden rounded-2xl border border-input bg-card focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20',
        props.invalid && 'border-destructive',
        props.class,
      )
    "
  >
    <Input
      :id="props.id"
      v-model="modelValue"
      :name="props.name"
      :type="showPassword ? 'text' : 'password'"
      :autocomplete="props.autocomplete"
      :placeholder="props.placeholder"
      :aria-invalid="props.invalid"
      :aria-describedby="props.describedBy"
      class="min-h-0 flex-1 rounded-none border-0 bg-transparent py-4 pl-4 pr-1 text-base focus-visible:ring-0"
    />
    <Button
      type="button"
      variant="ghost"
      size="icon"
      :aria-label="showPassword ? props.hideLabel : props.showLabel"
      :aria-pressed="showPassword"
      class="mr-1 size-12 shrink-0 rounded-full text-muted-foreground hover:text-foreground"
      @click="showPassword = !showPassword"
    >
      <EyeOff v-if="showPassword" class="size-5" aria-hidden="true" />
      <Eye v-else class="size-5" aria-hidden="true" />
    </Button>
  </div>
</template>
