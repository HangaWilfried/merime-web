<script setup lang="ts">
import {
  AlertCircle,
  ArrowLeft,
  Ban,
  FileText,
  Loader2,
  Minus,
  Navigation,
  Package,
  Phone,
  Plus,
  Share2,
  X,
} from '@lucide/vue'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { getSession, setPostAuthRedirect } from '@/features/auth'
import { Button, Card, StatusToast } from '@/shared/ui'
import {
  createPatientReservation,
  getPublicPharmacyDetail,
  PatientError,
} from '../services/patient-api'

const { t, locale } = useI18n()
const route = useRoute()
const router = useRouter()
const queryClient = useQueryClient()

const pharmacyId = computed(() => String(route.params.pharmacyId ?? ''))
const initialItemId = computed(() => (typeof route.query.item === 'string' ? route.query.item : ''))

const selectedItemId = ref('')
const quantity = ref(1)
const showConfirmSheet = ref(false)
const showLoginSheet = ref(false)
const sheetError = ref<'stock' | 'generic' | null>(null)
const toastMessage = ref<string | null>(null)

const sessionQuery = useQuery({
  queryKey: ['auth-session'],
  queryFn: getSession,
  retry: false,
})

const detailQuery = useQuery({
  queryKey: computed(() => ['patient-pharmacy-detail', pharmacyId.value]),
  queryFn: () => getPublicPharmacyDetail(pharmacyId.value),
  enabled: computed(() => pharmacyId.value.length > 0),
})

watch(
  () => [detailQuery.data.value?.products, initialItemId.value] as const,
  ([products, queryItemId]) => {
    if (!products || products.length === 0) {
      selectedItemId.value = ''
      return
    }
    if (queryItemId && products.some((item) => item.inventoryItemId === queryItemId)) {
      selectedItemId.value = queryItemId
      return
    }
    if (!selectedItemId.value || !products.some((item) => item.inventoryItemId === selectedItemId.value)) {
      selectedItemId.value = products[0]?.inventoryItemId ?? ''
    }
  },
  { immediate: true },
)

const selectedProduct = computed(() =>
  detailQuery.data.value?.products.find((item) => item.inventoryItemId === selectedItemId.value) ?? null,
)

const otherProducts = computed(() =>
  (detailQuery.data.value?.products ?? []).filter(
    (item) => item.inventoryItemId !== selectedProduct.value?.inventoryItemId,
  ),
)

const isPharmacyOpen = computed(
  () => Boolean(detailQuery.data.value?.isOpenNow || detailQuery.data.value?.isOnGuardNow),
)

const canReserve = computed(
  () =>
    Boolean(selectedProduct.value) &&
    (selectedProduct.value?.quantityAvailable ?? 0) > 0 &&
    isPharmacyOpen.value,
)

const totalFcfa = computed(() => {
  if (!selectedProduct.value) return 0
  return selectedProduct.value.priceFcfa * quantity.value
})

const isAuthenticated = computed(() => Boolean(sessionQuery.data.value))

const reserveMutation = useMutation({
  mutationFn: async () => {
    if (!selectedProduct.value) {
      throw new PatientError('unavailable')
    }
    return createPatientReservation({
      pharmacyId: pharmacyId.value,
      inventoryItemId: selectedProduct.value.inventoryItemId,
      quantity: quantity.value,
    })
  },
  onSuccess: async (created) => {
    sheetError.value = null
    showConfirmSheet.value = false
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['patient-reservations'] }),
      queryClient.invalidateQueries({ queryKey: ['patient-medicines'] }),
      queryClient.invalidateQueries({ queryKey: ['patient-pharmacy-detail', pharmacyId.value] }),
    ])
    await router.replace({
      name: 'patient-pickup-code',
      params: { reservationId: created.id },
    })
  },
  onError: (error) => {
    if (error instanceof PatientError) {
      if (error.reason === 'unauthenticated') {
        showConfirmSheet.value = false
        showLoginSheet.value = true
        return
      }
      if (error.reason === 'conflict') {
        sheetError.value = 'stock'
        return
      }
    }
    sheetError.value = 'generic'
  },
})

function selectProduct(inventoryItemId: string) {
  selectedItemId.value = inventoryItemId
  quantity.value = 1
}

function decreaseQuantity() {
  if (quantity.value > 1) {
    quantity.value -= 1
  }
}

function increaseQuantity() {
  const max = selectedProduct.value?.quantityAvailable ?? 1
  if (quantity.value < max) {
    quantity.value += 1
  }
}

function handleOpenReserve() {
  sheetError.value = null
  if (!isAuthenticated.value) {
    showLoginSheet.value = true
    return
  }
  showConfirmSheet.value = true
}

function goToLogin() {
  setPostAuthRedirect(route.fullPath)
  void router.push({ name: 'login' })
}

function goToRegister() {
  setPostAuthRedirect(route.fullPath)
  void router.push({ name: 'register' })
}

async function sharePharmacy() {
  const pharmacy = detailQuery.data.value
  if (!pharmacy) return
  const url = typeof window !== 'undefined' ? window.location.href : ''
  if (typeof navigator !== 'undefined' && navigator.share) {
    try {
      await navigator.share({ title: pharmacy.name, url })
      return
    } catch {
      // fallback to clipboard
    }
  }
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(url).catch(() => {})
    toastMessage.value = t('patient.pharmacyDetail.shareCopied')
  }
}

function buildDirectionsUrl(name: string, neighborhood: string, city: string): string {
  const query = encodeURIComponent(`${name}, ${neighborhood}, ${city}`)
  return `https://www.google.com/maps/search/?api=1&query=${query}`
}

function formatPrice(value: number): string {
  const numberLocale = locale.value === 'en' ? 'en-US' : 'fr-FR'
  return t('patient.home.priceValue', {
    price: new Intl.NumberFormat(numberLocale).format(value),
  })
}
</script>

<template>
  <div class="mx-auto flex min-h-screen w-full max-w-[390px] flex-col bg-background lg:max-w-2xl">
    <!-- Barre supérieure Stitch -->
    <header class="sticky top-0 z-20 flex items-center justify-between gap-2 bg-background/95 px-4 py-2">
      <RouterLink
        :to="{ name: 'patient-home' }"
        :aria-label="t('patient.pharmacyDetail.backToHome')"
        class="-ml-2 inline-flex min-h-12 min-w-12 shrink-0 items-center justify-center rounded-full text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        <ArrowLeft class="size-6" aria-hidden="true" />
      </RouterLink>

      <h1 class="flex-1 truncate text-xl font-semibold text-foreground">
        {{ detailQuery.data.value?.name ?? t('patient.brand') }}
      </h1>

      <Button
        type="button"
        variant="ghost"
        size="icon"
        :aria-label="t('patient.pharmacyDetail.shareLabel')"
        class="-mr-2 min-h-12 min-w-12 shrink-0 rounded-full text-foreground hover:bg-secondary"
        @click="sharePharmacy"
      >
        <Share2 class="size-5" aria-hidden="true" />
      </Button>
    </header>

    <!-- Contenu principal -->
    <main class="flex flex-1 flex-col gap-5 px-4 pb-8 pt-1">
      <!-- Loading skeleton -->
      <section
        v-if="detailQuery.isPending.value"
        :aria-label="t('patient.pharmacyDetail.loading')"
        class="flex flex-col gap-5"
      >
        <div
          role="progressbar"
          aria-busy="true"
          class="flex animate-pulse flex-col gap-3 rounded-2xl border border-border bg-card p-4"
        >
          <div class="h-6 w-2/3 rounded-full bg-secondary" />
          <div class="h-4 w-1/2 rounded-full bg-secondary" />
          <div class="grid grid-cols-2 gap-2 pt-2">
            <div class="h-12 rounded-full bg-secondary" />
            <div class="h-12 rounded-full bg-secondary" />
          </div>
        </div>
        <div
          role="progressbar"
          aria-busy="true"
          class="flex animate-pulse flex-col gap-3 rounded-2xl border border-border bg-card p-4"
        >
          <div class="h-5 w-3/4 rounded-full bg-secondary" />
          <div class="h-4 w-1/3 rounded-full bg-secondary" />
          <div class="h-14 rounded-2xl bg-secondary" />
        </div>
      </section>

      <!-- Error -->
      <Card
        v-else-if="detailQuery.isError.value || !detailQuery.data.value"
        class="flex flex-col items-center gap-3 rounded-2xl border border-border bg-card p-6 text-center shadow-none"
      >
        <span class="inline-flex size-12 items-center justify-center rounded-full bg-destructive/15 text-destructive">
          <AlertCircle class="size-6" aria-hidden="true" />
        </span>
        <p class="text-sm text-muted-foreground">{{ t('patient.pharmacyDetail.notFound') }}</p>
        <Button type="button" class="min-h-12 rounded-full px-6" @click="detailQuery.refetch()">
          {{ t('patient.pharmacyDetail.retry') }}
        </Button>
      </Card>

      <!-- Contenu nominal -->
      <template v-else>
        <!-- 1. Pharmacie -->
        <div class="flex flex-col gap-2">
          <span class="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {{ t('patient.pharmacyDetail.sectionPharmacy') }}
          </span>
          <section
            :aria-label="t('patient.pharmacyDetail.sectionPharmacy')"
            class="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4"
          >
            <div class="flex flex-wrap items-center justify-between gap-2">
              <span
                v-if="detailQuery.data.value.isOnGuardNow"
                class="inline-flex items-center rounded-full bg-primary-container px-2.5 py-1 text-xs font-semibold text-on-primary-container"
              >
                {{ t('patient.guard.onGuardNow') }}
              </span>
              <span
                v-else-if="detailQuery.data.value.isOpenNow"
                class="inline-flex items-center rounded-full bg-success-container px-2.5 py-1 text-xs font-semibold text-on-success-container"
              >
                {{ t('patient.home.openNow') }}
              </span>
              <span
                v-else
                class="inline-flex items-center rounded-full bg-destructive/15 px-2.5 py-1 text-xs font-semibold text-destructive"
              >
                {{ t('patient.home.closedNow') }}
              </span>
            </div>

            <p class="text-sm text-muted-foreground">
              {{ detailQuery.data.value.landmark ? `${detailQuery.data.value.landmark}, ` : '' }}{{ detailQuery.data.value.neighborhood }}, {{ detailQuery.data.value.city }}
            </p>

            <div class="grid grid-cols-2 gap-2">
              <a
                :href="
                  buildDirectionsUrl(
                    detailQuery.data.value.name,
                    detailQuery.data.value.neighborhood,
                    detailQuery.data.value.city,
                  )
                "
                target="_blank"
                rel="noopener noreferrer"
                class="inline-flex min-h-12 items-center justify-center gap-1.5 rounded-full bg-secondary px-3 text-xs font-semibold text-primary transition-colors hover:bg-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <Navigation class="size-4 text-primary" aria-hidden="true" />
                <span>{{ t('patient.pharmacyDetail.directions') }}</span>
              </a>
              <a
                :href="`tel:${detailQuery.data.value.counterPhone}`"
                class="inline-flex min-h-12 items-center justify-center gap-1.5 rounded-full bg-secondary px-3 text-xs font-semibold text-primary transition-colors hover:bg-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <Phone class="size-4 text-primary" aria-hidden="true" />
                <span>{{ t('patient.pharmacyDetail.call') }}</span>
              </a>
            </div>
          </section>
        </div>

        <!-- 2. Médicament -->
        <div class="flex flex-col gap-2">
          <span class="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {{ t('patient.pharmacyDetail.sectionMedicine') }}
          </span>

          <!-- Empty products -->
          <Card
            v-if="!selectedProduct"
            class="flex flex-col items-center gap-3 rounded-2xl border border-border bg-card p-6 text-center shadow-none"
          >
            <span class="inline-flex size-12 items-center justify-center rounded-full bg-secondary text-muted-foreground">
              <Package class="size-6" aria-hidden="true" />
            </span>
            <div>
              <h2 class="text-base font-semibold text-foreground">
                {{ t('patient.pharmacyDetail.emptyTitle') }}
              </h2>
              <p class="mt-1 text-xs text-muted-foreground">
                {{ t('patient.pharmacyDetail.emptyProducts') }}
              </p>
            </div>
          </Card>

          <!-- Selected medication card -->
          <section
            v-else
            :aria-label="t('patient.pharmacyDetail.sectionMedicine')"
            class="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4"
          >
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 flex-1">
                <h2 class="text-base font-semibold text-foreground">
                  {{ selectedProduct.brandName }}
                </h2>
                <p class="mt-0.5 text-xs text-muted-foreground">
                  {{ selectedProduct.packaging }}
                </p>
              </div>
              <span
                v-if="selectedProduct.quantityAvailable > 3"
                class="inline-flex shrink-0 items-center rounded-full bg-success-container px-2.5 py-0.5 text-xs font-semibold text-on-success-container"
              >
                {{ t('patient.home.inStock') }}
              </span>
              <span
                v-else
                class="inline-flex shrink-0 items-center rounded-full bg-warning-container px-2.5 py-0.5 text-xs font-semibold text-on-warning-container"
              >
                {{ t('patient.home.lowStock') }}
              </span>
            </div>

            <div
              v-if="selectedProduct.requiresPrescription"
              class="flex items-center gap-2 rounded-xl bg-warning-container/60 px-3 py-2 text-xs font-medium text-on-warning-container"
            >
              <FileText class="size-4 shrink-0" aria-hidden="true" />
              <span>{{ t('patient.pickupCode.prescriptionBadge') }}</span>
            </div>

            <!-- Sélecteur de quantité M3 -->
            <div class="flex flex-col items-center gap-2 border-t border-border pt-3">
              <span class="text-sm font-semibold text-foreground">
                {{ t('patient.pharmacyDetail.quantityTitle') }}
              </span>
              <div
                class="inline-flex items-center gap-1 rounded-full bg-secondary p-1"
                role="group"
                :aria-label="selectedProduct.brandName"
              >
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  :disabled="quantity <= 1"
                  :aria-label="t('patient.pharmacyDetail.decreaseQuantity')"
                  class="min-h-12 min-w-12 rounded-full bg-card text-foreground hover:bg-primary-container"
                  @click="decreaseQuantity"
                >
                  <Minus class="size-5" aria-hidden="true" />
                </Button>
                <span class="w-8 text-center text-base font-semibold text-foreground tabular-nums">
                  {{ quantity }}
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  :disabled="quantity >= selectedProduct.quantityAvailable"
                  :aria-label="t('patient.pharmacyDetail.increaseQuantity')"
                  class="min-h-12 min-w-12 rounded-full bg-card text-foreground hover:bg-primary-container"
                  @click="increaseQuantity"
                >
                  <Plus class="size-5" aria-hidden="true" />
                </Button>
              </div>
            </div>
          </section>

          <!-- Disabled notice if closed -->
          <div
            v-if="selectedProduct && !canReserve"
            class="flex items-center gap-3 rounded-2xl border border-border bg-secondary p-4"
          >
            <Ban class="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
            <p class="text-xs text-muted-foreground">
              {{ t('patient.pharmacyDetail.disabledNotice') }}
            </p>
          </div>
        </div>

        <!-- Autres médicaments disponibles dans l'officine -->
        <div v-if="otherProducts.length > 0" class="flex flex-col gap-2">
          <span class="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {{ t('patient.pharmacyDetail.otherMedicines') }}
          </span>
          <div class="flex flex-col gap-2">
            <Button
              v-for="product in otherProducts"
              :key="product.inventoryItemId"
              type="button"
              variant="outline"
              class="h-auto w-full justify-between rounded-2xl border-border bg-card px-4 py-3 text-left hover:border-primary"
              @click="selectProduct(product.inventoryItemId)"
            >
              <span class="min-w-0 flex-1 pr-3">
                <span class="block truncate text-sm font-semibold text-foreground">
                  {{ product.brandName }}
                </span>
                <span class="block truncate text-xs text-muted-foreground">
                  {{ product.packaging }}
                </span>
              </span>
              <span class="shrink-0 text-sm font-semibold text-primary tabular-nums">
                {{ formatPrice(product.priceFcfa) }}
              </span>
            </Button>
          </div>
        </div>
      </template>
    </main>

    <!-- Barre d'action fixe en bas Stitch -->
    <footer
      v-if="detailQuery.data.value && selectedProduct"
      class="sticky bottom-0 z-30 flex w-full flex-col gap-3 border-t border-border bg-card px-4 py-3"
    >
      <div class="flex items-center justify-between gap-3">
        <span class="text-sm text-muted-foreground">
          {{ t('patient.pharmacyDetail.totalLabel') }}
        </span>
        <span class="text-xl font-bold text-foreground tabular-nums">
          {{ formatPrice(totalFcfa) }}
        </span>
      </div>

      <Button
        type="button"
        :disabled="!canReserve"
        class="h-[52px] min-h-[52px] w-full rounded-full text-sm font-semibold"
        @click="handleOpenReserve"
      >
        {{ t('patient.pharmacyDetail.reserveCounterAction') }}
      </Button>
    </footer>

    <!-- Bottom Sheet : Confirmer la réservation (Stitch) -->
    <div
      v-if="showConfirmSheet && detailQuery.data.value && selectedProduct"
      class="fixed inset-0 z-50 flex items-end justify-center bg-foreground/40"
      @click.self="showConfirmSheet = false"
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="reserve-sheet-title"
        class="flex w-full max-w-[390px] flex-col gap-5 rounded-t-3xl border-t border-border bg-card px-4 pb-6 pt-2 shadow-lg lg:max-w-md"
      >
        <div class="mx-auto h-1 w-10 rounded-full bg-border" aria-hidden="true" />

        <!-- Stock épuisé -->
        <div v-if="sheetError === 'stock'" class="flex flex-col gap-5">
          <h2 class="text-xl font-semibold text-foreground">
            {{ t('patient.reserve.insufficientStock') }}
          </h2>
          <RouterLink
            :to="{ name: 'patient-home' }"
            class="inline-flex min-h-12 w-full items-center justify-center rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground"
          >
            {{ t('patient.reserve.otherPharmacies') }}
          </RouterLink>
        </div>

        <!-- Confirmation nominale -->
        <template v-else>
          <div class="flex items-center justify-between gap-3">
            <h2 id="reserve-sheet-title" class="text-xl font-semibold text-foreground">
              {{ t('patient.reserve.title') }}
            </h2>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              :aria-label="t('patient.reserve.closeSheet')"
              class="min-h-12 min-w-12 rounded-full text-muted-foreground hover:bg-secondary"
              @click="showConfirmSheet = false"
            >
              <X class="size-6" aria-hidden="true" />
            </Button>
          </div>

          <dl class="flex flex-col gap-3 rounded-2xl bg-secondary p-4">
            <div class="flex items-center justify-between gap-3">
              <dt class="text-xs text-muted-foreground">{{ t('patient.reserve.pharmacyLabel') }}</dt>
              <dd class="text-right text-sm font-semibold text-foreground">
                {{ detailQuery.data.value.name }}
              </dd>
            </div>
            <div class="flex items-center justify-between gap-3">
              <dt class="text-xs text-muted-foreground">{{ t('patient.reserve.itemsLabel') }}</dt>
              <dd class="text-right text-xs text-foreground tabular-nums">
                {{ selectedProduct.brandName }} × {{ quantity }}
              </dd>
            </div>
            <div class="flex items-center justify-between gap-3">
              <dt class="text-xs text-muted-foreground">{{ t('patient.reserve.holdLabel') }}</dt>
              <dd class="text-xs font-semibold text-primary tabular-nums">
                {{ t('patient.reserve.holdDuration') }}
              </dd>
            </div>
            <div class="flex items-center justify-between gap-3 border-t border-border pt-2.5">
              <dt class="text-sm font-semibold text-foreground">{{ t('patient.reserve.totalLabel') }}</dt>
              <dd class="text-xl font-semibold text-foreground tabular-nums">
                {{ formatPrice(totalFcfa) }}
              </dd>
            </div>
          </dl>

          <p v-if="sheetError === 'generic'" class="text-sm text-destructive" role="alert">
            {{ t('patient.reserve.unavailableError') }}
          </p>

          <div class="grid grid-cols-2 gap-3">
            <Button
              type="button"
              variant="secondary"
              class="min-h-12 rounded-full text-sm font-semibold text-primary hover:bg-primary-container"
              :disabled="reserveMutation.isPending.value"
              @click="showConfirmSheet = false"
            >
              {{ t('patient.reserve.cancelButton') }}
            </Button>
            <Button
              type="button"
              class="min-h-12 gap-2 rounded-full text-sm font-semibold"
              :disabled="reserveMutation.isPending.value"
              @click="reserveMutation.mutate()"
            >
              <Loader2
                v-if="reserveMutation.isPending.value"
                class="size-4 animate-spin"
                aria-hidden="true"
              />
              <span>{{ t('patient.reserve.confirmButton') }}</span>
            </Button>
          </div>
        </template>
      </section>
    </div>

    <!-- Bottom Sheet : Connexion requise pour réserver (Stitch) -->
    <div
      v-if="showLoginSheet"
      class="fixed inset-0 z-50 flex items-end justify-center bg-foreground/40"
      @click.self="showLoginSheet = false"
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="login-sheet-title"
        class="flex w-full max-w-[390px] flex-col gap-5 rounded-t-3xl border-t border-border bg-card px-4 pb-6 pt-3 shadow-lg lg:max-w-md"
      >
        <div class="mx-auto h-1 w-10 rounded-full bg-border" aria-hidden="true" />

        <div class="flex flex-col gap-2">
          <h2 id="login-sheet-title" class="text-xl font-semibold text-foreground">
            {{ t('patient.reserve.loginRequiredTitle') }}
          </h2>
          <p class="text-sm text-muted-foreground">
            {{ t('patient.reserve.loginRequiredDescription') }}
          </p>
        </div>

        <div class="flex flex-col gap-2">
          <Button
            type="button"
            class="min-h-12 w-full rounded-full text-sm font-semibold"
            @click="goToLogin"
          >
            {{ t('patient.reserve.loginButton') }}
          </Button>
          <Button
            type="button"
            variant="secondary"
            class="min-h-12 w-full rounded-full text-sm font-semibold text-primary hover:bg-primary-container"
            @click="goToRegister"
          >
            {{ t('patient.reserve.registerButton') }}
          </Button>
        </div>
      </section>
    </div>

    <StatusToast v-model="toastMessage" />
  </div>
</template>
