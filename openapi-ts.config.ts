import { defineConfig } from '@hey-api/openapi-ts'

export default defineConfig({
  input: './openapi/merime-api.json',
  output: 'src/shared/api/generated',
})
