<script setup lang="ts">
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { ArrowLeft, Check, ChevronRight, Plus, Trash2, X } from '@lucide/vue'
import { computed, reactive, ref, watch, watchEffect } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { setPostAuthRedirect } from '@/features/auth'
import type { CreatePharmacyScheduleDto } from '@/shared/api/generated/types.gen'
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/shared/ui/alert-dialog'
import { Badge } from '@/shared/ui/badge'
import { Button } from '@/shared/ui/button'
import { Card } from '@/shared/ui/card'
import { Label } from '@/shared/ui/label'
import { StatusToast } from '@/shared/ui/toast'
import { TimePicker } from '@/shared/ui/time-picker'
import {
  getPharmacySchedules,
  PharmacyError,
  updatePharmacySchedules,
} from '../services/pharmacy-api'

type DayOfWeek = CreatePharmacyScheduleDto['dayOfWeek']

interface TimeSlot {
  openTime: string
  closeTime: string
}

interface DayState {
  enabled: boolean
  slots: TimeSlot[]
}

const DAYS_ORDER: readonly DayOfWeek[] = [
  'MONDAY',
  'TUESDAY',
  'WEDNESDAY',
  'THURSDAY',
  'FRIDAY',
  'SATURDAY',
  'SUNDAY',
]

const WEEKDAYS: readonly DayOfWeek[] = [
  'MONDAY',
  'TUESDAY',
  'WEDNESDAY',
  'THURSDAY',
  'FRIDAY',
]

const DEFAULT_SLOT: TimeSlot = { openTime: '08:00', closeTime: '20:00' }

function getTodayDayOfWeek(): DayOfWeek {
  const name = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Africa/Douala',
    weekday: 'long',
  }).format(new Date())
  const map: Record<string, DayOfWeek> = {
    Monday: 'MONDAY',
    Tuesday: 'TUESDAY',
    Wednesday: 'WEDNESDAY',
    Thursday: 'THURSDAY',
    Friday: 'FRIDAY',
    Saturday: 'SATURDAY',
    Sunday: 'SUNDAY',
  }
  return map[name] ?? 'MONDAY'
}

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const queryClient = useQueryClient()

const pharmacyId = computed(() =>
  typeof route.params.pharmacyId === 'string' ? route.params.pharmacyId : '',
)

const schedulesQuery = useQuery({
  queryKey: computed(() => ['pharmacy-schedules', pharmacyId.value]),
  queryFn: () => getPharmacySchedules(pharmacyId.value),
  enabled: computed(() => pharmacyId.value.length > 0),
  retry: false,
})

watchEffect(() => {
  const err = schedulesQuery.error.value
  if (err instanceof PharmacyError && err.reason === 'unauthenticated') {
    setPostAuthRedirect(route.fullPath)
    void router.replace({ name: 'login' })
  }
})

const daysState = reactive<Record<DayOfWeek, DayState>>({
  MONDAY: { enabled: false, slots: [{ ...DEFAULT_SLOT }] },
  TUESDAY: { enabled: false, slots: [{ ...DEFAULT_SLOT }] },
  WEDNESDAY: { enabled: false, slots: [{ ...DEFAULT_SLOT }] },
  THURSDAY: { enabled: false, slots: [{ ...DEFAULT_SLOT }] },
  FRIDAY: { enabled: false, slots: [{ ...DEFAULT_SLOT }] },
  SATURDAY: { enabled: false, slots: [{ ...DEFAULT_SLOT }] },
  SUNDAY: { enabled: false, slots: [{ ...DEFAULT_SLOT }] },
})

const guardSlots = ref<Array<{ dayOfWeek: DayOfWeek; openTime: string; closeTime: string }>>([])

watch(
  () => schedulesQuery.data.value,
  (data) => {
    if (!data) return
    for (const day of DAYS_ORDER) {
      const regularForDay = data.schedules
        .filter((s) => s.type === 'REGULAR' && s.dayOfWeek === day)
        .map((s) => ({ openTime: s.openTime, closeTime: s.closeTime }))
      daysState[day] = {
        enabled: regularForDay.length > 0,
        slots: regularForDay.length > 0 ? regularForDay : [{ ...DEFAULT_SLOT }],
      }
    }
    guardSlots.value = data.schedules
      .filter((s) => s.type === 'GUARD')
      .map((s) => ({
        dayOfWeek: s.dayOfWeek,
        openTime: s.openTime,
        closeTime: s.closeTime,
      }))
  },
  { immediate: true },
)

const todayDay = getTodayDayOfWeek()
const isGuardActive = computed(() => guardSlots.value.length > 0)
const primaryGuardSlot = computed(() => guardSlots.value[0] ?? null)

function hasGuardOnDay(day: DayOfWeek): boolean {
  return guardSlots.value.some((s) => s.dayOfWeek === day)
}

function toggleGuardService() {
  if (isGuardActive.value) {
    guardSlots.value = []
  } else {
    guardSlots.value = [{ dayOfWeek: todayDay, openTime: '20:00', closeTime: '08:00' }]
  }
}

function toggleDay(day: DayOfWeek) {
  const current = daysState[day]
  current.enabled = !current.enabled
  if (current.enabled && current.slots.length === 0) {
    current.slots = [{ ...DEFAULT_SLOT }]
  }
}

// Bottom sheet state
const sheetOpen = ref(false)
const editingDay = ref<DayOfWeek>('MONDAY')
const draftSlots = ref<TimeSlot[]>([{ ...DEFAULT_SLOT }])
const applyToWeekdays = ref(false)
const sheetError = ref<string | null>(null)

function openDayEditor(day: DayOfWeek) {
  if (!daysState[day].enabled) return
  editingDay.value = day
  draftSlots.value = daysState[day].slots.map((s) => ({ ...s }))
  applyToWeekdays.value = false
  sheetError.value = null
  sheetOpen.value = true
}

function addDraftSlot() {
  if (draftSlots.value.length >= 3) return
  draftSlots.value.push({ openTime: '14:00', closeTime: '18:00' })
}

function removeDraftSlot(index: number) {
  if (draftSlots.value.length <= 1) return
  draftSlots.value.splice(index, 1)
}

function saveDraftDay() {
  const invalid = draftSlots.value.some((s) => !s.openTime || !s.closeTime || s.openTime === s.closeTime)
  if (invalid) {
    sheetError.value = t('pharmacy.schedules.errors.invalidTimes')
    return
  }
  const cloned = draftSlots.value.map((s) => ({ ...s }))
  if (applyToWeekdays.value) {
    for (const day of WEEKDAYS) {
      daysState[day].enabled = true
      daysState[day].slots = cloned.map((s) => ({ ...s }))
    }
  } else {
    daysState[editingDay.value].slots = cloned
  }
  sheetOpen.value = false
}

const saveError = ref<string | null>(null)
const toastMessage = ref('')

const errorMessage = computed(() => {
  const err = schedulesQuery.error.value
  if (!err) return null
  if (err instanceof PharmacyError && (err.reason === 'forbidden' || err.reason === 'not-found')) {
    return t('pharmacy.schedules.forbiddenError')
  }
  return t('pharmacy.schedules.unavailableError')
})

const saveMutation = useMutation({
  mutationFn: async () => {
    const schedules: CreatePharmacyScheduleDto[] = []
    for (const day of DAYS_ORDER) {
      if (daysState[day].enabled) {
        for (const slot of daysState[day].slots) {
          schedules.push({
            type: 'REGULAR',
            dayOfWeek: day,
            openTime: slot.openTime,
            closeTime: slot.closeTime,
          })
        }
      }
    }
    for (const guard of guardSlots.value) {
      schedules.push({
        type: 'GUARD',
        dayOfWeek: guard.dayOfWeek,
        openTime: guard.openTime,
        closeTime: guard.closeTime,
      })
    }
    return updatePharmacySchedules(pharmacyId.value, { schedules })
  },
  onSuccess: async (updated) => {
    queryClient.setQueryData(['pharmacy-schedules', pharmacyId.value], updated)
    await queryClient.invalidateQueries({ queryKey: ['pharmacy-workspace', pharmacyId.value] })
    saveError.value = null
    toastMessage.value = t('pharmacy.schedules.savedSuccess')
  },
  onError: (err) => {
    if (err instanceof PharmacyError && err.reason === 'unauthenticated') {
      setPostAuthRedirect(route.fullPath)
      void router.replace({ name: 'login' })
      return
    }
    saveError.value = t('pharmacy.schedules.errors.saveFailed')
  },
})

function saveAllSchedules() {
  saveError.value = null
  const hasEnabledDay = DAYS_ORDER.some((day) => daysState[day].enabled)
  if (!hasEnabledDay) {
    saveError.value = t('pharmacy.schedules.errors.regularRequired')
    return
  }
  saveMutation.mutate()
}
</script>

<template>
  <div class="min-h-screen w-full max-w-[390px] lg:max-w-3xl mx-auto bg-surface text-foreground flex flex-col">
    <!-- Top App Bar sticky opaque -->
    <header class="sticky top-0 z-20 bg-surface px-4 py-3 border-b border-outline flex items-center gap-2">
      <RouterLink
        :to="pharmacyId ? { name: 'pharmacy-workspace', params: { pharmacyId } } : { name: 'profile' }"
        :aria-label="t('pharmacy.schedules.backToWorkspace')"
        class="inline-flex items-center justify-center min-h-12 min-w-12 -ml-2 rounded-full text-foreground hover:bg-secondary focus-visible:outline-2 focus-visible:outline-primary shrink-0"
      >
        <ArrowLeft class="size-6" aria-hidden="true" />
      </RouterLink>
      <h1 class="text-base font-semibold text-foreground truncate">
        {{ t('pharmacy.schedules.title') }}
      </h1>
    </header>

    <main class="flex-1 px-4 py-4 flex flex-col gap-4">
      <div
        v-if="schedulesQuery.isPending.value"
        class="py-12 text-center text-sm text-muted-foreground"
        role="status"
      >
        {{ t('pharmacy.schedules.loading') }}
      </div>

      <Card v-else-if="errorMessage" class="p-4 flex flex-col gap-3 items-start">
        <p class="text-sm text-error" role="alert">
          {{ errorMessage }}
        </p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          class="rounded-full"
          @click="schedulesQuery.refetch()"
        >
          {{ t('pharmacy.schedules.retry') }}
        </Button>
      </Card>

      <template v-else>
        <StatusToast v-model="toastMessage" />

        <p v-if="saveError" class="rounded-xl bg-error-container px-4 py-2.5 text-xs text-error" role="alert">
          {{ saveError }}
        </p>

        <!-- Service de garde -->
        <section
          :aria-label="t('pharmacy.schedules.guardTitle')"
          class="px-4 py-3 rounded-2xl bg-card border border-outline flex items-center justify-between gap-3"
        >
          <div class="flex flex-col min-w-0">
            <span class="text-sm font-semibold text-foreground">
              {{ t('pharmacy.schedules.guardTitle') }}
            </span>
            <span
              class="text-xs tabular-nums"
              :class="isGuardActive ? 'text-primary' : 'text-muted-foreground'"
            >
              {{
                primaryGuardSlot
                  ? t('pharmacy.schedules.guardActiveSubtitle', {
                      open: primaryGuardSlot.openTime,
                      close: primaryGuardSlot.closeTime,
                    })
                  : t('pharmacy.schedules.guardInactiveSubtitle')
              }}
            </span>
          </div>
          <Button
            type="button"
            variant="ghost"
            role="switch"
            :aria-checked="isGuardActive"
            :aria-label="t('pharmacy.schedules.guardTitle')"
            class="relative h-7 w-12 rounded-full p-0 transition-colors shrink-0"
            :class="isGuardActive ? 'bg-primary hover:bg-primary/90' : 'bg-secondary border border-outline hover:bg-secondary'"
            @click="toggleGuardService"
          >
            <span
              class="inline-block size-5 rounded-full transition-transform"
              :class="isGuardActive ? 'translate-x-2.5 bg-primary-foreground' : '-translate-x-2.5 bg-muted-foreground'"
            />
          </Button>
        </section>

        <!-- Horaires habituels -->
        <section :aria-label="t('pharmacy.schedules.regularTitle')" class="flex flex-col gap-2">
          <h2 class="text-xs font-semibold text-muted-foreground px-1">
            {{ t('pharmacy.schedules.regularTitle') }}
          </h2>

          <div class="rounded-2xl bg-card border border-outline divide-y divide-outline overflow-hidden">
            <div
              v-for="day in DAYS_ORDER"
              :key="day"
              class="min-h-14 px-4 py-2 flex items-center justify-between gap-3"
            >
              <div class="flex items-center gap-2 min-w-0">
                <span class="text-base text-foreground">
                  {{ t(`pharmacy.register.dayNames.${day}`) }}
                </span>
                <Badge v-if="hasGuardOnDay(day)" variant="secondary" class="bg-primary-container text-primary shrink-0">
                  {{ t('pharmacy.schedules.guardBadge') }}
                </Badge>
              </div>

              <div class="flex items-center gap-2 shrink-0">
                <Button
                  type="button"
                  variant="ghost"
                  :disabled="!daysState[day].enabled"
                  class="h-auto px-2 py-1 text-right tabular-nums hover:bg-secondary"
                  @click="openDayEditor(day)"
                >
                  <template v-if="daysState[day].enabled">
                    <span class="flex flex-col items-end leading-tight text-sm font-semibold text-foreground">
                      <span
                        v-for="(slot, idx) in daysState[day].slots"
                        :key="idx"
                        :class="idx > 0 ? 'text-xs text-muted-foreground' : ''"
                      >
                        {{ slot.openTime }} – {{ slot.closeTime }}
                      </span>
                    </span>
                    <ChevronRight class="size-[18px] text-muted-foreground" aria-hidden="true" />
                  </template>
                  <span v-else class="text-sm text-muted-foreground">
                    {{ t('pharmacy.schedules.closedLabel') }}
                  </span>
                </Button>

                <Button
                  type="button"
                  variant="ghost"
                  role="switch"
                  :aria-checked="daysState[day].enabled"
                  :aria-label="t('pharmacy.schedules.dayOpenSwitchAria', { day: t(`pharmacy.register.dayNames.${day}`) })"
                  class="relative h-6 w-11 rounded-full p-0 transition-colors shrink-0"
                  :class="daysState[day].enabled ? 'bg-primary hover:bg-primary/90' : 'bg-secondary border border-outline hover:bg-secondary'"
                  @click="toggleDay(day)"
                >
                  <span
                    class="inline-block size-4 rounded-full transition-transform"
                    :class="daysState[day].enabled ? 'translate-x-2.5 bg-primary-foreground' : '-translate-x-2.5 bg-muted-foreground'"
                  />
                </Button>
              </div>
            </div>
          </div>
        </section>
      </template>
    </main>

    <!-- Bouton pilule fixe en bas (opaque) -->
    <footer
      v-if="!schedulesQuery.isPending.value && !errorMessage"
      class="sticky bottom-0 z-20 bg-surface px-4 py-3 border-t border-outline"
    >
      <Button
        type="button"
        size="lg"
        class="w-full min-h-12 rounded-full font-semibold"
        :disabled="saveMutation.isPending.value"
        @click="saveAllSchedules"
      >
        {{
          saveMutation.isPending.value
            ? t('pharmacy.schedules.saving')
            : t('pharmacy.schedules.save')
        }}
      </Button>
    </footer>

    <!-- Modale / Bottom Sheet : Modifier l'horaire -->
    <AlertDialog v-model:open="sheetOpen">
      <AlertDialogContent class="max-w-md rounded-3xl p-6">
        <AlertDialogHeader>
          <div class="flex items-center justify-between gap-2">
            <AlertDialogTitle class="text-lg font-semibold">
              {{ t(`pharmacy.register.dayNames.${editingDay}`) }}
            </AlertDialogTitle>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              :aria-label="t('pharmacy.schedules.sheetClose')"
              class="rounded-full"
              @click="sheetOpen = false"
            >
              <X class="size-5" aria-hidden="true" />
            </Button>
          </div>
          <AlertDialogDescription class="sr-only">
            {{ t('pharmacy.schedules.regularTitle') }}
          </AlertDialogDescription>
        </AlertDialogHeader>

        <div class="flex flex-col gap-3">
          <div
            v-for="(slot, idx) in draftSlots"
            :key="idx"
            class="flex items-end gap-2"
          >
            <div class="flex-1 grid grid-cols-2 gap-2">
              <div class="flex flex-col gap-1">
                <Label :for="`slot-${idx}-start`">
                  {{ t('pharmacy.schedules.sheetStartLabel') }}
                </Label>
                <TimePicker :id="`slot-${idx}-start`" v-model="slot.openTime" />
              </div>
              <div class="flex flex-col gap-1">
                <Label :for="`slot-${idx}-end`">
                  {{ t('pharmacy.schedules.sheetEndLabel') }}
                </Label>
                <TimePicker :id="`slot-${idx}-end`" v-model="slot.closeTime" />
              </div>
            </div>

            <Button
              v-if="draftSlots.length > 1"
              type="button"
              variant="ghost"
              size="icon"
              :aria-label="t('pharmacy.schedules.sheetRemoveSlot')"
              class="min-h-12 min-w-12 rounded-full text-muted-foreground hover:text-error shrink-0"
              @click="removeDraftSlot(idx)"
            >
              <Trash2 class="size-5" aria-hidden="true" />
            </Button>
          </div>

          <Button
            v-if="draftSlots.length < 3"
            type="button"
            variant="outline"
            class="w-full min-h-12 rounded-full gap-1.5 text-primary"
            @click="addDraftSlot"
          >
            <Plus class="size-5" aria-hidden="true" />
            <span>{{ t('pharmacy.schedules.sheetAddSlot') }}</span>
          </Button>

          <Button
            type="button"
            variant="ghost"
            role="checkbox"
            :aria-checked="applyToWeekdays"
            class="w-full h-auto min-h-12 px-3 rounded-2xl bg-surface border border-outline justify-between gap-3 font-semibold text-foreground hover:bg-secondary"
            @click="applyToWeekdays = !applyToWeekdays"
          >
            <span class="text-sm font-semibold text-foreground">
              {{ t('pharmacy.schedules.sheetApplyWeekdays') }}
            </span>
            <span
              class="inline-flex size-5 items-center justify-center rounded border transition-colors shrink-0"
              :class="
                applyToWeekdays
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-outline bg-card'
              "
              aria-hidden="true"
            >
              <Check v-if="applyToWeekdays" class="size-3.5" />
            </span>
          </Button>

          <p v-if="sheetError" class="text-xs text-error" role="alert">
            {{ sheetError }}
          </p>
        </div>

        <AlertDialogFooter class="gap-2 sm:gap-2">
          <Button
            type="button"
            variant="secondary"
            class="flex-1 min-h-12 rounded-full"
            @click="sheetOpen = false"
          >
            {{ t('pharmacy.schedules.sheetCancel') }}
          </Button>
          <Button
            type="button"
            class="flex-1 min-h-12 rounded-full"
            @click="saveDraftDay"
          >
            {{ t('pharmacy.schedules.sheetSave') }}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </div>
</template>
