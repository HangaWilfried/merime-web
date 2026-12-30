import { client } from './generated/client.gen'

export function configureApiClient(): void {
  client.setConfig({
    baseUrl: import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3000',
    credentials: 'include',
  })
}
