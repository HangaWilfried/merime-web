import { describe, it, expect } from 'vitest'

import { mount } from '@vue/test-utils'
import App from '../App.vue'

describe('App', () => {
  it('mounts the route outlet', () => {
    const wrapper = mount(App, {
      global: {
        stubs: { RouterView: { template: '<div data-testid="route-outlet" />' } },
      },
    })
    expect(wrapper.find('[data-testid="route-outlet"]').exists()).toBe(true)
  })
})
