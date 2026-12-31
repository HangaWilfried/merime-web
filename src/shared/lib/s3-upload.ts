export async function uploadFileToPresignedUrl(
  uploadUrl: string,
  file: File,
  requiredHeaders: Record<string, unknown>,
): Promise<void> {
  const headers: Record<string, string> = {}
  for (const [key, value] of Object.entries(requiredHeaders)) {
    if (typeof value === 'string') {
      headers[key] = value
    }
  }

  const response = await fetch(uploadUrl, {
    method: 'PUT',
    headers,
    body: file,
  })

  if (!response.ok) {
    throw new Error(`S3 upload failed with status ${response.status}`)
  }
}
