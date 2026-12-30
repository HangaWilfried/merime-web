<script setup lang="ts">
import { VueDatePicker, type TimeModel } from '@vuepic/vue-datepicker'
import '@vuepic/vue-datepicker/dist/main.css'
import { computed } from 'vue'
import { cn } from '@/shared/lib/utils'

defineOptions({
  name: 'TimePicker',
})

const props = withDefaults(
  defineProps<{
    id?: string
    modelValue: string
    disabled?: boolean
    class?: string
  }>(),
  {
    id: undefined,
    disabled: false,
    class: undefined,
  },
)

const emit = defineEmits<{
  'update:modelValue': [value: string]
}>()

function parseTime(value: string): TimeModel {
  const [rawHours, rawMinutes] = value.split(':')
  const hours = Number(rawHours)
  const minutes = Number(rawMinutes)
  return {
    hours: Number.isFinite(hours) ? hours : 8,
    minutes: Number.isFinite(minutes) ? minutes : 0,
  }
}

function formatTime(value: TimeModel | null | undefined): string {
  if (!value) {
    return '08:00'
  }
  const hours = String(Number(value.hours)).padStart(2, '0')
  const minutes = String(Number(value.minutes)).padStart(2, '0')
  return `${hours}:${minutes}`
}

const timeModel = computed<TimeModel>({
  get: () => parseTime(props.modelValue),
  set: (value: TimeModel) => {
    emit('update:modelValue', formatTime(value))
  },
})
</script>

<template>
  <div :class="cn('merime-time-picker w-full', props.class)">
    <VueDatePicker
      v-model="timeModel"
      time-picker
      auto-apply
      :clearable="false"
      :disabled="props.disabled"
      :time-config="{ is24: true, enableSeconds: false }"
      :input-attrs="{ id: props.id }"
    />
  </div>
</template>

<style scoped>
.merime-time-picker {
  --dp-font-family: inherit;
  --dp-border-radius: 12px;
  --dp-input-padding: 11px 12px;
  --dp-font-size: 0.875rem;
  --dp-primary-color: #006b5e;
  --dp-primary-text-color: #ffffff;
  --dp-background-color: var(--color-card, #ffffff);
  --dp-text-color: var(--color-foreground, #111c19);
  --dp-border-color: var(--color-border, #cfd9d6);
  --dp-border-color-hover: var(--color-primary, #006b5e);
  --dp-border-color-focus: var(--color-primary, #006b5e);
}

.merime-time-picker :deep(.dp__input) {
  min-height: 48px;
  font-variant-numeric: tabular-nums;
  font-weight: 600;
}
</style>
