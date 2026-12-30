import { createApp } from 'vue'
import { createPinia } from 'pinia'
import { VueQueryPlugin, QueryClient } from '@tanstack/vue-query'

import App from './App.vue'
import i18n from './i18n'
import router from './router'
import './assets/main.css'
import { configureApiClient } from './shared/api/configure-client'

configureApiClient()

const app = createApp(App)

app.use(createPinia())
app.use(router)
app.use(i18n)
app.use(VueQueryPlugin, { queryClient: new QueryClient() })

app.mount('#app')
