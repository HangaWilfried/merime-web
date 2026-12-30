import * as yup from 'yup'

export interface PharmacyStep1Messages {
  nameRequired?: string
  cityRequired?: string
  neighborhoodRequired?: string
  phoneRequired?: string
}

export interface PharmacyStep2Messages {
  landmarkRequired?: string
}

export interface PharmacyStep3Messages {
  pharmacistRequired?: string
  onpcRequired?: string
}

export function createPharmacyStep1Schema(messages: PharmacyStep1Messages = {}) {
  return yup.object({
    name: yup
      .string()
      .default('')
      .trim()
      .required(messages.nameRequired ?? 'Pharmacy name is required')
      .min(2, messages.nameRequired ?? 'Pharmacy name is required')
      .max(120, messages.nameRequired ?? 'Pharmacy name is too long'),
    city: yup
      .string()
      .default('')
      .trim()
      .required(messages.cityRequired ?? 'City is required'),
    neighborhood: yup
      .string()
      .default('')
      .trim()
      .required(messages.neighborhoodRequired ?? 'Neighborhood is required'),
    counterNationalNumber: yup
      .string()
      .default('')
      .transform((value) => (typeof value === 'string' ? value.replace(/\s/g, '') : ''))
      .required(messages.phoneRequired ?? 'Invalid phone number')
      .matches(/^\d{9}$/, messages.phoneRequired ?? 'Invalid phone number'),
  })
}

export function createPharmacyStep2Schema(messages: PharmacyStep2Messages = {}) {
  return yup.object({
    landmark: yup
      .string()
      .default('')
      .trim()
      .required(messages.landmarkRequired ?? 'Landmark is required')
      .min(2, messages.landmarkRequired ?? 'Landmark is required')
      .max(200, messages.landmarkRequired ?? 'Landmark is too long'),
  })
}

export function createPharmacyStep3Schema(messages: PharmacyStep3Messages = {}) {
  return yup.object({
    pharmacistName: yup
      .string()
      .default('')
      .trim()
      .required(messages.pharmacistRequired ?? 'Pharmacist name is required')
      .min(2, messages.pharmacistRequired ?? 'Pharmacist name is required')
      .max(120, messages.pharmacistRequired ?? 'Pharmacist name is too long'),
    onpcNumber: yup
      .string()
      .default('')
      .trim()
      .required(messages.onpcRequired ?? 'ONPC number is required')
      .min(3, messages.onpcRequired ?? 'ONPC number is required')
      .max(60, messages.onpcRequired ?? 'ONPC number is too long'),
  })
}
