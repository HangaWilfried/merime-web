import { mkdir, writeFile } from 'node:fs/promises'

const source = process.env.MERIME_OPENAPI_URL ?? 'http://localhost:3000/api/v1/openapi.json'
const response = await fetch(source)

if (!response.ok) {
  throw new Error(`Impossible de télécharger le contrat OpenAPI (${response.status}).`)
}

const document = await response.json()
await mkdir(new URL('../openapi/', import.meta.url), { recursive: true })
await writeFile(
  new URL('../openapi/merime-api.json', import.meta.url),
  `${JSON.stringify(document, null, 2)}\n`,
)
