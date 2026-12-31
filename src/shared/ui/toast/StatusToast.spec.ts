import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import StatusToast from './StatusToast.vue'

describe('StatusToast', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('renders message and emits null after duration', async () => {
    const wrapper = mount(StatusToast, {
      props: {
        modelValue: 'Statut mis à jour',
        duration: 3500,
      },
    })

    expect(wrapper.get('[role="status"]').text()).toContain('Statut mis à jour')

    vi.advanceTimersByTime(3499)
    expect(wrapper.emitted('update:modelValue')).toBeUndefined()

    vi.advanceTimersByTime(1)
    expect(wrapper.emitted('update:modelValue')).toEqual([[null]])
    wrapper.unmount()
  })

  it('emits null immediately when close button is clicked', async () => {
    const wrapper = mount(StatusToast, {
      props: {
        modelValue: 'Produit mis à jour',
      },
    })

    await wrapper.get('button[aria-label="Fermer la notification"]').trigger('click')
    expect(wrapper.emitted('update:modelValue')).toEqual([[null]])
    wrapper.unmount()
  })
})
