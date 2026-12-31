export function formatCameroonPhone(phone: string): string {
  if (!phone.startsWith('+237')) {
    return phone
  }

  const nationalNumber = phone.slice(4)
  if (!/^\d{9}$/.test(nationalNumber)) {
    return phone
  }

  return `+237 ${formatCameroonNationalNumber(nationalNumber)}`
}

export function formatCameroonNationalNumber(phone: string): string {
  const digits = phone.replace(/\D/g, '').slice(0, 9)
  return [digits.slice(0, 3), digits.slice(3, 5), digits.slice(5, 7), digits.slice(7, 9)]
    .filter(Boolean)
    .join(' ')
}
