<script setup lang="ts">
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { ArrowLeft, Check, ChevronRight, Plus, Trash2, X } from '@lucide/vue'
import { computed, ref, watchEffect } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { setPostAuthRedirect } from '@/features/auth'
import { formatCameroonPhone } from '@/features/profile/lib/phone-format'
import type {
  AddPharmacyMemberDto,
  PharmacyTeamMemberDto,
} from '@/shared/api/generated/types.gen'
import { cn } from '@/shared/lib/utils'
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
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'
import { StatusToast } from '@/shared/ui/toast'
import {
  addPharmacyMember,
  getPharmacyTeam,
  PharmacyError,
  removePharmacyMember,
  updatePharmacyMemberRole,
} from '../services/pharmacy-api'

type AssignableRole = AddPharmacyMemberDto['role']

const ASSIGNABLE_ROLES: readonly AssignableRole[] = ['STAFF', 'PHARMACIST']

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const queryClient = useQueryClient()

const pharmacyId = computed(() =>
  typeof route.params.pharmacyId === 'string' ? route.params.pharmacyId : '',
)

const teamQuery = useQuery({
  queryKey: computed(() => ['pharmacy-team', pharmacyId.value]),
  queryFn: () => getPharmacyTeam(pharmacyId.value),
  enabled: computed(() => pharmacyId.value.length > 0),
  retry: false,
})

watchEffect(() => {
  const err = teamQuery.error.value
  if (err instanceof PharmacyError && err.reason === 'unauthenticated') {
    setPostAuthRedirect(route.fullPath)
    void router.replace({ name: 'login' })
  }
})

const team = computed(() => teamQuery.data.value)
const isOwner = computed(() => team.value?.currentUserRole === 'OWNER')

const errorMessage = computed(() => {
  const err = teamQuery.error.value
  if (!err) return null
  if (err instanceof PharmacyError && (err.reason === 'forbidden' || err.reason === 'not-found')) {
    return t('pharmacy.team.forbiddenError')
  }
  return t('pharmacy.team.unavailableError')
})

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase()
  return `${parts[0]![0] ?? ''}${parts[parts.length - 1]![0] ?? ''}`.toUpperCase()
}

const toastMessage = ref('')

// Invite sheet state
const inviteOpen = ref(false)
const invitePhoneDigits = ref('')
const inviteRole = ref<AssignableRole>('STAFF')
const inviteError = ref<string | null>(null)

function openInviteSheet() {
  invitePhoneDigits.value = ''
  inviteRole.value = 'STAFF'
  inviteError.value = null
  inviteOpen.value = true
}

const addMemberMutation = useMutation({
  mutationFn: async () => {
    const cleaned = invitePhoneDigits.value.replace(/\D/g, '')
    if (!/^6\d{8}$/.test(cleaned)) {
      throw new PharmacyError('document-invalid')
    }
    return addPharmacyMember(pharmacyId.value, {
      phone: `+237${cleaned}`,
      role: inviteRole.value,
    })
  },
  onSuccess: async (updated) => {
    queryClient.setQueryData(['pharmacy-team', pharmacyId.value], updated)
    await queryClient.invalidateQueries({ queryKey: ['pharmacy-workspace', pharmacyId.value] })
    inviteOpen.value = false
    toastMessage.value = t('pharmacy.team.addedSuccess')
  },
  onError: (err) => {
    if (err instanceof PharmacyError) {
      if (err.reason === 'unauthenticated') {
        setPostAuthRedirect(route.fullPath)
        void router.replace({ name: 'login' })
        return
      }
      if (err.reason === 'document-invalid') {
        inviteError.value = t('pharmacy.team.errors.phoneInvalid')
        return
      }
      if (err.reason === 'not-found') {
        inviteError.value = t('pharmacy.team.errors.userNotFound')
        return
      }
      if (err.reason === 'conflict') {
        inviteError.value = t('pharmacy.team.errors.alreadyMember')
        return
      }
    }
    inviteError.value = t('pharmacy.team.errors.actionFailed')
  },
})

function submitInvite() {
  if (addMemberMutation.isPending.value) return
  inviteError.value = null
  addMemberMutation.mutate()
}

// Edit member sheet state
const editOpen = ref(false)
const editingMember = ref<PharmacyTeamMemberDto | null>(null)
const editRole = ref<AssignableRole>('STAFF')
const editError = ref<string | null>(null)

function openEditMember(member: PharmacyTeamMemberDto) {
  if (!isOwner.value || member.isCurrentUser || member.role === 'OWNER') return
  editingMember.value = member
  editRole.value = member.role === 'PHARMACIST' ? 'PHARMACIST' : 'STAFF'
  editError.value = null
  editOpen.value = true
}

const updateRoleMutation = useMutation({
  mutationFn: async () => {
    if (!editingMember.value) throw new PharmacyError('not-found')
    return updatePharmacyMemberRole(pharmacyId.value, editingMember.value.id, {
      role: editRole.value,
    })
  },
  onSuccess: async (updated) => {
    queryClient.setQueryData(['pharmacy-team', pharmacyId.value], updated)
    editOpen.value = false
    toastMessage.value = t('pharmacy.team.updatedSuccess')
  },
  onError: () => {
    editError.value = t('pharmacy.team.errors.actionFailed')
  },
})

const removeMemberMutation = useMutation({
  mutationFn: async () => {
    if (!editingMember.value) throw new PharmacyError('not-found')
    return removePharmacyMember(pharmacyId.value, editingMember.value.id)
  },
  onSuccess: async (updated) => {
    queryClient.setQueryData(['pharmacy-team', pharmacyId.value], updated)
    await queryClient.invalidateQueries({ queryKey: ['pharmacy-workspace', pharmacyId.value] })
    editOpen.value = false
    toastMessage.value = t('pharmacy.team.removedSuccess')
  },
  onError: () => {
    editError.value = t('pharmacy.team.errors.actionFailed')
  },
})
</script>

<template>
  <div class="min-h-screen w-full max-w-[390px] lg:max-w-3xl mx-auto bg-surface text-foreground flex flex-col">
    <!-- Top App Bar sticky opaque -->
    <header class="sticky top-0 z-20 bg-surface px-4 py-3 border-b border-outline flex items-center gap-2">
      <RouterLink
        :to="pharmacyId ? { name: 'pharmacy-workspace', params: { pharmacyId } } : { name: 'profile' }"
        :aria-label="t('pharmacy.team.backToWorkspace')"
        class="inline-flex items-center justify-center min-h-12 min-w-12 -ml-2 rounded-full text-foreground hover:bg-secondary focus-visible:outline-2 focus-visible:outline-primary shrink-0"
      >
        <ArrowLeft class="size-6" aria-hidden="true" />
      </RouterLink>
      <div class="flex flex-col min-w-0">
        <h1 class="text-base font-semibold text-foreground truncate">
          {{ t('pharmacy.team.title') }}
        </h1>
        <span v-if="team" class="text-xs text-muted-foreground truncate">
          {{ team.pharmacyName }}
        </span>
      </div>
    </header>

    <main class="flex-1 px-4 py-4 flex flex-col gap-4">
      <div
        v-if="teamQuery.isPending.value"
        class="py-12 text-center text-sm text-muted-foreground"
        role="status"
      >
        {{ t('pharmacy.team.loading') }}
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
          @click="teamQuery.refetch()"
        >
          {{ t('pharmacy.team.retry') }}
        </Button>
      </Card>

      <template v-else-if="team">
        <StatusToast v-model="toastMessage" />

        <section
          :aria-label="t('pharmacy.team.membersTitle', { count: team.members.length })"
          class="flex flex-col gap-2"
        >
          <h2 class="text-xs font-semibold text-muted-foreground tabular-nums px-1">
            {{ t('pharmacy.team.membersTitle', { count: team.members.length }) }}
          </h2>

          <div class="flex flex-col gap-2">
            <template v-for="member in team.members" :key="member.id">
              <Button
                v-if="isOwner && !member.isCurrentUser && member.role !== 'OWNER'"
                type="button"
                variant="ghost"
                class="w-full h-auto p-4 rounded-2xl bg-card border border-outline justify-between gap-3 text-left font-normal hover:bg-secondary"
                @click="openEditMember(member)"
              >
                <span class="flex items-center gap-3 min-w-0">
                  <span
                    class="size-10 rounded-full bg-secondary text-foreground text-sm font-semibold flex items-center justify-center shrink-0"
                    aria-hidden="true"
                  >
                    {{ getInitials(member.name) }}
                  </span>
                  <span class="flex flex-col gap-1 min-w-0">
                    <span class="text-sm font-semibold text-foreground truncate">
                      {{ member.name }}
                    </span>
                    <span class="text-xs text-muted-foreground tabular-nums truncate">
                      {{ formatCameroonPhone(member.phone) }}
                    </span>
                    <Badge variant="secondary" class="self-start">
                      {{ t(`pharmacy.team.roles.${member.role}`) }}
                    </Badge>
                  </span>
                </span>
                <ChevronRight class="size-[18px] text-muted-foreground shrink-0" aria-hidden="true" />
              </Button>

              <div
                v-else
                class="w-full p-4 rounded-2xl bg-card border border-outline flex items-center justify-between gap-3"
              >
                <div class="flex items-center gap-3 min-w-0">
                  <span
                    class="size-10 rounded-full text-sm font-semibold flex items-center justify-center shrink-0"
                    :class="
                      member.role === 'OWNER'
                        ? 'bg-primary-container text-on-primary-container'
                        : 'bg-secondary text-foreground'
                    "
                    aria-hidden="true"
                  >
                    {{ getInitials(member.name) }}
                  </span>
                  <div class="flex flex-col gap-1 min-w-0">
                    <span class="text-sm font-semibold text-foreground truncate">
                      {{ member.name }}
                    </span>
                    <span class="text-xs text-muted-foreground tabular-nums truncate">
                      {{ formatCameroonPhone(member.phone) }}
                    </span>
                    <Badge
                      :variant="member.role === 'OWNER' ? 'default' : 'secondary'"
                      :class="
                        member.role === 'OWNER'
                          ? 'self-start bg-primary-container text-on-primary-container hover:bg-primary-container'
                          : 'self-start'
                      "
                    >
                      {{ t(`pharmacy.team.roles.${member.role}`) }}
                    </Badge>
                  </div>
                </div>
                <span
                  v-if="member.isCurrentUser"
                  class="text-xs font-semibold text-muted-foreground shrink-0"
                >
                  {{ t('pharmacy.team.youLabel') }}
                </span>
              </div>
            </template>
          </div>
        </section>
      </template>
    </main>

    <!-- Bouton pilule fixe en bas (opaque) -->
    <footer
      v-if="team && isOwner"
      class="sticky bottom-0 z-20 bg-surface px-4 py-3 border-t border-outline"
    >
      <Button
        type="button"
        size="lg"
        class="w-full min-h-12 rounded-full gap-2 font-semibold"
        @click="openInviteSheet"
      >
        <Plus class="size-5" aria-hidden="true" />
        <span>{{ t('pharmacy.team.inviteBtn') }}</span>
      </Button>
    </footer>

    <!-- Modale / Bottom Sheet : Inviter un membre -->
    <AlertDialog v-model:open="inviteOpen">
      <AlertDialogContent class="max-w-md rounded-3xl p-6">
        <AlertDialogHeader>
          <div class="flex items-center justify-between gap-2">
            <AlertDialogTitle class="text-lg font-semibold">
              {{ t('pharmacy.team.inviteSheetTitle') }}
            </AlertDialogTitle>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              :aria-label="t('pharmacy.team.closeSheet')"
              class="rounded-full"
              @click="inviteOpen = false"
            >
              <X class="size-5" aria-hidden="true" />
            </Button>
          </div>
          <AlertDialogDescription class="sr-only">
            {{ t('pharmacy.team.inviteSheetTitle') }}
          </AlertDialogDescription>
        </AlertDialogHeader>

        <div class="flex flex-col gap-4">
          <div class="flex flex-col gap-1.5">
            <Label for="invite-member-phone">
              {{ t('pharmacy.team.phoneLabel') }}
            </Label>
            <div class="flex items-center min-h-12 px-3 rounded-2xl bg-surface border border-outline focus-within:border-primary focus-within:ring-1 focus-within:ring-primary">
              <span class="text-sm font-medium text-muted-foreground tabular-nums pr-2 border-r border-outline shrink-0">
                +237
              </span>
              <Input
                id="invite-member-phone"
                v-model="invitePhoneDigits"
                type="tel"
                inputmode="numeric"
                :placeholder="t('pharmacy.team.phonePlaceholder')"
                class="border-0 bg-transparent shadow-none focus-visible:ring-0 tabular-nums"
              />
            </div>
          </div>

          <div class="flex flex-col gap-1.5">
            <Label>{{ t('pharmacy.team.roleLabel') }}</Label>
            <div class="grid grid-cols-2 gap-2" role="radiogroup" :aria-label="t('pharmacy.team.roleLabel')">
              <Button
                v-for="roleCode in ASSIGNABLE_ROLES"
                :key="roleCode"
                type="button"
                variant="outline"
                role="radio"
                :aria-checked="inviteRole === roleCode"
                :class="
                  cn(
                    'min-h-12 rounded-full gap-1.5 text-xs font-semibold',
                    inviteRole === roleCode
                      ? 'border-primary bg-primary-container text-on-primary-container hover:bg-primary-container'
                      : 'border-outline bg-card text-foreground',
                  )
                "
                @click="inviteRole = roleCode"
              >
                <Check v-if="inviteRole === roleCode" class="size-4 text-primary" aria-hidden="true" />
                <span>{{ t(`pharmacy.team.roles.${roleCode}`) }}</span>
              </Button>
            </div>
          </div>

          <p v-if="inviteError" class="text-xs text-error" role="alert">
            {{ inviteError }}
          </p>
        </div>

        <AlertDialogFooter class="gap-2 sm:gap-2">
          <Button
            type="button"
            variant="secondary"
            class="flex-1 min-h-12 rounded-full"
            :disabled="addMemberMutation.isPending.value"
            @click="inviteOpen = false"
          >
            {{ t('pharmacy.team.cancel') }}
          </Button>
          <Button
            type="button"
            class="flex-1 min-h-12 rounded-full"
            :disabled="addMemberMutation.isPending.value"
            @click="submitInvite"
          >
            {{
              addMemberMutation.isPending.value
                ? t('pharmacy.team.sendingInvite')
                : t('pharmacy.team.sendInvite')
            }}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>

    <!-- Modale : Modifier / Retirer un membre -->
    <AlertDialog v-model:open="editOpen">
      <AlertDialogContent class="max-w-md rounded-3xl p-6">
        <AlertDialogHeader>
          <div class="flex items-center justify-between gap-2">
            <AlertDialogTitle class="text-lg font-semibold">
              {{ editingMember?.name ?? t('pharmacy.team.editMemberTitle') }}
            </AlertDialogTitle>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              :aria-label="t('pharmacy.team.closeSheet')"
              class="rounded-full"
              @click="editOpen = false"
            >
              <X class="size-5" aria-hidden="true" />
            </Button>
          </div>
          <AlertDialogDescription v-if="editingMember" class="text-xs text-muted-foreground tabular-nums">
            {{ formatCameroonPhone(editingMember.phone) }}
          </AlertDialogDescription>
        </AlertDialogHeader>

        <div class="flex flex-col gap-4">
          <div class="flex flex-col gap-1.5">
            <Label>{{ t('pharmacy.team.roleLabel') }}</Label>
            <div class="grid grid-cols-2 gap-2" role="radiogroup" :aria-label="t('pharmacy.team.roleLabel')">
              <Button
                v-for="roleCode in ASSIGNABLE_ROLES"
                :key="roleCode"
                type="button"
                variant="outline"
                role="radio"
                :aria-checked="editRole === roleCode"
                :class="
                  cn(
                    'min-h-12 rounded-full gap-1.5 text-xs font-semibold',
                    editRole === roleCode
                      ? 'border-primary bg-primary-container text-on-primary-container hover:bg-primary-container'
                      : 'border-outline bg-card text-foreground',
                  )
                "
                @click="editRole = roleCode"
              >
                <Check v-if="editRole === roleCode" class="size-4 text-primary" aria-hidden="true" />
                <span>{{ t(`pharmacy.team.roles.${roleCode}`) }}</span>
              </Button>
            </div>
          </div>

          <Button
            type="button"
            variant="destructive"
            class="w-full min-h-12 rounded-full gap-2 bg-error-container text-error hover:opacity-90"
            :disabled="removeMemberMutation.isPending.value || updateRoleMutation.isPending.value"
            @click="removeMemberMutation.mutate()"
          >
            <Trash2 class="size-4" aria-hidden="true" />
            <span>
              {{
                removeMemberMutation.isPending.value
                  ? t('pharmacy.team.removingMember')
                  : t('pharmacy.team.removeMember')
              }}
            </span>
          </Button>

          <p v-if="editError" class="text-xs text-error" role="alert">
            {{ editError }}
          </p>
        </div>

        <AlertDialogFooter class="gap-2 sm:gap-2">
          <Button
            type="button"
            variant="secondary"
            class="flex-1 min-h-12 rounded-full"
            @click="editOpen = false"
          >
            {{ t('pharmacy.team.cancel') }}
          </Button>
          <Button
            type="button"
            class="flex-1 min-h-12 rounded-full"
            :disabled="updateRoleMutation.isPending.value || removeMemberMutation.isPending.value"
            @click="updateRoleMutation.mutate()"
          >
            {{
              updateRoleMutation.isPending.value
                ? t('pharmacy.team.savingRole')
                : t('pharmacy.team.saveRole')
            }}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </div>
</template>
