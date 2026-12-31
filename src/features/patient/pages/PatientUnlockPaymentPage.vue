<script setup lang="ts">
import { ArrowLeft } from '@lucide/vue'
import { useMutation } from '@tanstack/vue-query'
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { Button, FormField, PhoneInput } from '@/shared/ui'
import { initiateUnlockPayment } from '../services/patient-api'

type PaymentMethod = 'MTN_MOMO' | 'ORANGE_MONEY'

const { t } = useI18n()
const route = useRoute()
const router = useRouter()

const method = ref<PaymentMethod>('MTN_MOMO')
const nationalNumber = ref('')
const phoneError = ref('')
const submitError = ref('')

const searchQuery = typeof route.query.q === 'string' ? route.query.q : undefined
const searchCity = typeof route.query.city === 'string' ? route.query.city : undefined
const searchNeighborhood =
  typeof route.query.neighborhood === 'string' ? route.query.neighborhood : undefined

const payMutation = useMutation({
  mutationFn: async () => {
    const digits = nationalNumber.value.replace(/\D/g, '')
    if (!/^6\d{8}$/.test(digits)) {
      throw new Error(t('patient.payment.phoneRequired'))
    }

    const idempotencyKey =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `unlock-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`

    return initiateUnlockPayment({
      method: method.value,
      phone: `+237${digits}`,
      idempotencyKey,
      searchContext:
        searchQuery || searchCity || searchNeighborhood
          ? {
              q: searchQuery,
              city: searchCity,
              neighborhood: searchNeighborhood,
            }
          : undefined,
    })
  },
  onSuccess: async (payment) => {
    submitError.value = ''
    await router.replace({
      name: 'patient-payment-status',
      params: { paymentId: payment.paymentId },
      query: route.query,
    })
  },
  onError: (error) => {
    const message = error instanceof Error ? error.message : ''
    if (message === t('patient.payment.phoneRequired')) {
      phoneError.value = message
      return
    }
    submitError.value = t('patient.payment.initFailed')
  },
})

const isSubmitting = computed(() => payMutation.isPending.value)

function handleSubmit() {
  phoneError.value = ''
  submitError.value = ''
  payMutation.mutate()
}
</script>

<template>
  <div class="mx-auto flex min-h-screen w-full max-w-[390px] flex-col bg-background lg:max-w-md">
    <header class="sticky top-0 z-20 flex items-center gap-2 bg-surface px-4 py-3 border-b border-border">
      <Button
        type="button"
        variant="ghost"
        size="icon"
        :aria-label="t('patient.payment.back')"
        class="-ml-2 size-12 rounded-full text-foreground"
        @click="router.back()"
      >
        <ArrowLeft class="size-6" aria-hidden="true" />
      </Button>
      <h1 class="font-display text-lg font-bold text-foreground truncate">
        {{ t('patient.payment.title') }}
      </h1>
    </header>

    <main class="flex flex-1 flex-col justify-between gap-6 px-4 py-5">
      <form id="mobile-money-form" class="flex flex-col gap-6" novalidate @submit.prevent="handleSubmit">
        <section
          class="flex flex-col gap-2.5"
          role="radiogroup"
          :aria-label="t('patient.payment.methodGroupLabel')"
        >
          <h2 class="text-sm font-semibold text-muted-foreground">
            {{ t('patient.payment.methodGroupLabel') }}
          </h2>

          <Button
            type="button"
            role="radio"
            variant="outline"
            :aria-checked="method === 'MTN_MOMO'"
            :class="[
              'h-auto min-h-14 w-full justify-between rounded-2xl px-4 py-2.5 text-left',
              method === 'MTN_MOMO'
                ? 'border-primary bg-primary-container text-on-primary-container'
                : 'border-border bg-surface text-foreground',
            ]"
            @click="method = 'MTN_MOMO'"
          >
            <span class="flex items-center gap-3">
              <span class="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-warning-container text-xs font-bold text-on-warning-container">
                MTN
              </span>
              <span class="text-sm font-semibold">{{ t('patient.payment.mtnLabel') }}</span>
            </span>
            <span
              :class="[
                'size-4 rounded-full border-2',
                method === 'MTN_MOMO' ? 'border-primary bg-primary' : 'border-muted-foreground',
              ]"
              aria-hidden="true"
            />
          </Button>

          <Button
            type="button"
            role="radio"
            variant="outline"
            :aria-checked="method === 'ORANGE_MONEY'"
            :class="[
              'h-auto min-h-14 w-full justify-between rounded-2xl px-4 py-2.5 text-left',
              method === 'ORANGE_MONEY'
                ? 'border-primary bg-primary-container text-on-primary-container'
                : 'border-border bg-surface text-foreground',
            ]"
            @click="method = 'ORANGE_MONEY'"
          >
            <span class="flex items-center gap-3">
              <span class="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-bold text-foreground">
                OM
              </span>
              <span class="text-sm font-semibold">{{ t('patient.payment.orangeLabel') }}</span>
            </span>
            <span
              :class="[
                'size-4 rounded-full border-2',
                method === 'ORANGE_MONEY' ? 'border-primary bg-primary' : 'border-muted-foreground',
              ]"
              aria-hidden="true"
            />
          </Button>
        </section>

        <FormField
          id="payment-phone"
          error-id="payment-phone-error"
          :label="t('patient.payment.phoneLabel')"
          :error="phoneError"
        >
          <template #default="{ errorId, hasError }">
            <PhoneInput
              id="payment-phone"
              v-model="nationalNumber"
              :placeholder="t('patient.payment.phonePlaceholder')"
              :maxlength="11"
              :invalid="hasError"
              :described-by="errorId"
            />
          </template>
        </FormField>

        <p v-if="submitError" class="text-sm text-destructive" role="alert">
          {{ submitError }}
        </p>
      </form>

      <div class="pt-4">
        <Button
          type="submit"
          form="mobile-money-form"
          size="lg"
          :disabled="isSubmitting"
          class="min-h-12 w-full rounded-full text-sm font-semibold tabular-nums"
        >
          {{ isSubmitting ? t('patient.payment.submitting') : t('patient.payment.submitButton') }}
        </Button>
      </div>
    </main>
  </div>
</template>
