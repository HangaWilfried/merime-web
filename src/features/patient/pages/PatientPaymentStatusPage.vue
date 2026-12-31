<script setup lang="ts">
import { CheckCircle2, Clock, X, XCircle } from '@lucide/vue'
import { useQuery, useQueryClient } from '@tanstack/vue-query'
import { computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { Button, Card } from '@/shared/ui'
import {
  getUnlockPaymentStatus,
  setStoredUnlockToken,
} from '../services/patient-api'

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const queryClient = useQueryClient()

const paymentId = computed(() => String(route.params.paymentId ?? ''))

const statusQuery = useQuery({
  queryKey: computed(() => ['patient-payment-status', paymentId.value]),
  queryFn: () => getUnlockPaymentStatus(paymentId.value),
  enabled: computed(() => paymentId.value.length > 0),
  refetchInterval: (query) => {
    const status = query.state.data?.status
    return status === 'PENDING' || status === 'CREATED' ? 4000 : false
  },
})

watch(
  () => statusQuery.data.value,
  (payment) => {
    if (payment?.status === 'COMPLETED' && payment.unlockToken) {
      setStoredUnlockToken(payment.unlockToken)
      void queryClient.invalidateQueries({ queryKey: ['patient-medicines'] })
    }
  },
  { immediate: true },
)

const isCompleted = computed(() => statusQuery.data.value?.status === 'COMPLETED')
const isFailed = computed(
  () =>
    statusQuery.data.value?.status === 'FAILED' ||
    statusQuery.data.value?.status === 'CANCELLED',
)

const operatorLabel = computed(() =>
  statusQuery.data.value?.method === 'ORANGE_MONEY'
    ? t('patient.payment.orangeLabel')
    : t('patient.payment.mtnLabel'),
)

async function goToResults() {
  await router.replace({
    name: 'patient-home',
    query: route.query,
  })
}

async function retryPayment() {
  await router.replace({
    name: 'patient-unlock-payment',
    query: route.query,
  })
}
</script>

<template>
  <div class="mx-auto flex min-h-screen w-full max-w-[390px] flex-col bg-background lg:max-w-md">
    <header class="sticky top-0 z-20 flex items-center gap-2 bg-surface px-4 py-3 border-b border-border">
      <Button
        type="button"
        variant="ghost"
        size="icon"
        :aria-label="t('patient.payment.close')"
        class="-ml-2 size-12 rounded-full text-foreground"
        @click="goToResults"
      >
        <X class="size-6" aria-hidden="true" />
      </Button>
      <h1 class="font-display text-lg font-bold text-foreground truncate">
        {{ t('patient.payment.statusTitle') }}
      </h1>
    </header>

    <main class="flex flex-1 flex-col justify-between gap-6 px-4 py-6">
      <Card v-if="statusQuery.data.value" class="p-6 space-y-6">
        <div class="flex flex-col items-center text-center gap-3">
          <span
            v-if="isCompleted"
            class="inline-flex size-14 items-center justify-center rounded-full bg-success-container text-on-success-container"
          >
            <CheckCircle2 class="size-7" aria-hidden="true" />
          </span>
          <span
            v-else-if="isFailed"
            class="inline-flex size-14 items-center justify-center rounded-full bg-destructive/15 text-destructive"
          >
            <XCircle class="size-7" aria-hidden="true" />
          </span>
          <span
            v-else
            class="inline-flex size-14 items-center justify-center rounded-full bg-warning-container text-on-warning-container"
          >
            <Clock class="size-7" aria-hidden="true" />
          </span>

          <div class="space-y-1">
            <h2 class="font-display text-lg font-bold text-foreground">
              {{
                isCompleted
                  ? t('patient.payment.confirmedTitle')
                  : isFailed
                    ? t('patient.payment.failedTitle')
                    : t('patient.payment.pendingTitle')
              }}
            </h2>
            <p class="text-sm text-muted-foreground">
              {{
                isCompleted
                  ? t('patient.payment.confirmedDescription')
                  : isFailed
                    ? t('patient.payment.failedDescription')
                    : t('patient.payment.pendingDescription')
              }}
            </p>
            <p
              v-if="!isCompleted && !isFailed && statusQuery.data.value.ussdCode"
              class="text-xs font-semibold text-primary tabular-nums pt-1"
            >
              {{ t('patient.payment.ussdHint', { code: statusQuery.data.value.ussdCode }) }}
            </p>
          </div>
        </div>

        <dl class="rounded-2xl bg-secondary/50 p-4 space-y-3 text-sm">
          <div class="flex items-center justify-between gap-4">
            <dt class="text-muted-foreground">{{ t('patient.payment.amountPaidLabel') }}</dt>
            <dd class="font-semibold text-foreground tabular-nums">
              {{ t('patient.payment.amountValue', { amount: statusQuery.data.value.amountFcfa }) }}
            </dd>
          </div>
          <div class="flex items-center justify-between gap-4">
            <dt class="text-muted-foreground">{{ t('patient.payment.operatorLabel') }}</dt>
            <dd class="font-semibold text-foreground">{{ operatorLabel }}</dd>
          </div>
          <div class="flex items-center justify-between gap-4">
            <dt class="text-muted-foreground">{{ t('patient.payment.phoneSummaryLabel') }}</dt>
            <dd class="font-semibold text-foreground tabular-nums">
              {{ statusQuery.data.value.payerPhone }}
            </dd>
          </div>
          <div v-if="statusQuery.data.value.externalReference" class="flex items-center justify-between gap-4">
            <dt class="text-muted-foreground">{{ t('patient.payment.referenceLabel') }}</dt>
            <dd class="font-mono text-xs font-semibold text-foreground tabular-nums">
              {{ statusQuery.data.value.externalReference }}
            </dd>
          </div>
        </dl>
      </Card>

      <div class="pt-2">
        <Button
          v-if="isCompleted"
          type="button"
          size="lg"
          class="min-h-12 w-full rounded-full text-sm font-semibold"
          @click="goToResults"
        >
          {{ t('patient.payment.viewPharmacies') }}
        </Button>
        <Button
          v-else-if="isFailed"
          type="button"
          size="lg"
          class="min-h-12 w-full rounded-full text-sm font-semibold"
          @click="retryPayment"
        >
          {{ t('patient.payment.retryPayment') }}
        </Button>
        <Button
          v-else
          type="button"
          variant="outline"
          size="lg"
          class="min-h-12 w-full rounded-full text-sm font-semibold"
          :disabled="statusQuery.isFetching.value"
          @click="statusQuery.refetch()"
        >
          {{
            statusQuery.isFetching.value
              ? t('patient.payment.checking')
              : t('patient.payment.refreshStatus')
          }}
        </Button>
      </div>
    </main>
  </div>
</template>
