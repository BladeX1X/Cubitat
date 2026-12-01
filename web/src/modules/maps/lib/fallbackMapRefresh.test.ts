import { describe, expect, it, vi } from 'vitest'
import { subscribeToFallbackMapRefresh, type FallbackMapRefreshEvents } from './fallbackMapRefresh'

describe('subscribeToFallbackMapRefresh', () => {
  it('removes the one-shot idle listener as well as ongoing refresh listeners', () => {
    const map: FallbackMapRefreshEvents = {
      once: vi.fn(),
      on: vi.fn(),
      off: vi.fn(),
    }
    const refresh = vi.fn()
    const unsubscribe = subscribeToFallbackMapRefresh(map, refresh)

    expect(map.once).toHaveBeenCalledWith('idle', refresh)
    expect(map.on).toHaveBeenNthCalledWith(1, 'moveend', refresh)
    expect(map.on).toHaveBeenNthCalledWith(2, 'sourcedata', refresh)

    unsubscribe()

    expect(map.off).toHaveBeenCalledTimes(3)
    expect(map.off).toHaveBeenNthCalledWith(1, 'idle', refresh)
    expect(map.off).toHaveBeenNthCalledWith(2, 'moveend', refresh)
    expect(map.off).toHaveBeenNthCalledWith(3, 'sourcedata', refresh)
  })
})
