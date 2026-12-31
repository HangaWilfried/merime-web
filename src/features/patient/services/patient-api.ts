import {
  patientControllerCancelReservation,
  patientControllerCreateReservation,
  patientControllerGetPublicPharmacyDetail,
  patientControllerGetReservation,
  patientControllerListGuardPharmacies,
  patientControllerListReservations,
  patientControllerSearchMedicines,
} from '@/shared/api/generated/sdk.gen'
import type {
  CreatePatientReservationDto,
  PatientGuardPharmaciesResponseDto,
  PatientMedicineSearchResponseDto,
  PatientPharmacyDetailDto,
  PatientReservationDto,
  PatientReservationListResponseDto,
} from '@/shared/api/generated/types.gen'

export type PatientFailure =
  | 'unauthenticated'
  | 'not-found'
  | 'conflict'
  | 'unavailable'

export class PatientError extends Error {
  constructor(readonly reason: PatientFailure) {
    super(reason)
    this.name = 'PatientError'
  }
}

function mapPatientError(status: number | undefined): PatientError {
  return new PatientError(
    status === 401
      ? 'unauthenticated'
      : status === 404
        ? 'not-found'
        : status === 409
          ? 'conflict'
          : 'unavailable',
  )
}

export async function searchPatientMedicines(params?: {
  q?: string
  city?: string
  neighborhood?: string
  guardOnly?: boolean
  requiresPrescription?: boolean
}): Promise<PatientMedicineSearchResponseDto> {
  const result = await patientControllerSearchMedicines({
    query: {
      q: params?.q || undefined,
      city: params?.city || undefined,
      neighborhood: params?.neighborhood || undefined,
      guardOnly: params?.guardOnly ? true : undefined,
      requiresPrescription:
        params?.requiresPrescription === undefined
          ? undefined
          : params.requiresPrescription,
    },
  })
  if (result.error !== undefined || !result.data) {
    throw mapPatientError(result.response?.status)
  }
  return result.data
}

export async function listGuardPharmacies(params?: {
  q?: string
  city?: string
  neighborhood?: string
}): Promise<PatientGuardPharmaciesResponseDto> {
  const result = await patientControllerListGuardPharmacies({
    query: {
      q: params?.q || undefined,
      city: params?.city || undefined,
      neighborhood: params?.neighborhood || undefined,
    },
  })
  if (result.error !== undefined || !result.data) {
    throw mapPatientError(result.response?.status)
  }
  return result.data
}

export async function getPublicPharmacyDetail(
  pharmacyId: string,
): Promise<PatientPharmacyDetailDto> {
  const result = await patientControllerGetPublicPharmacyDetail({
    path: { pharmacyId },
  })
  if (result.error !== undefined || !result.data) {
    throw mapPatientError(result.response?.status)
  }
  return result.data
}

export async function createPatientReservation(
  payload: CreatePatientReservationDto,
): Promise<PatientReservationDto> {
  const result = await patientControllerCreateReservation({
    body: payload,
  })
  if (result.error !== undefined || !result.data) {
    throw mapPatientError(result.response?.status)
  }
  return result.data
}

export async function listPatientReservations(): Promise<PatientReservationListResponseDto> {
  const result = await patientControllerListReservations()
  if (result.error !== undefined || !result.data) {
    throw mapPatientError(result.response?.status)
  }
  return result.data
}

export async function getPatientReservation(
  reservationId: string,
): Promise<PatientReservationDto> {
  const result = await patientControllerGetReservation({
    path: { reservationId },
  })
  if (result.error !== undefined || !result.data) {
    throw mapPatientError(result.response?.status)
  }
  return result.data
}

export async function cancelPatientReservation(
  reservationId: string,
): Promise<PatientReservationDto> {
  const result = await patientControllerCancelReservation({
    path: { reservationId },
  })
  if (result.error !== undefined || !result.data) {
    throw mapPatientError(result.response?.status)
  }
  return result.data
}
