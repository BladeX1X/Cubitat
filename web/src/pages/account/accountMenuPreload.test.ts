import { afterEach, describe, expect, it, vi } from 'vitest'
import { scheduleAccountMenuPreload } from './accountMenuPreload'

describe('scheduleAccountMenuPreload', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    vi.useRealTimers()
    Reflect.deleteProperty(window, 'requestIdleCallback')
    Reflect.deleteProperty(window, 'cancelIdleCallback')
  })

  it('preloads every menu module when the browser becomes idle', () => {
    let runWhenIdle: (() => void) | undefined
    Object.defineProperty(window, 'requestIdleCallback', { configurable: true, value: (callback: () => void) => {
      runWhenIdle = callback
      return 4
    } })
    const loaders = [vi.fn().mockResolvedValue(undefined), vi.fn().mockResolvedValue(undefined)]

    scheduleAccountMenuPreload(loaders)
    expect(loaders[0]).not.toHaveBeenCalled()
    expect(loaders[1]).not.toHaveBeenCalled()

    runWhenIdle?.()

    expect(loaders[0]).toHaveBeenCalledOnce()
    expect(loaders[1]).toHaveBeenCalledOnce()
  })

  it('cancels scheduled preloading when the account page unmounts', () => {
    vi.useFakeTimers()
    const loader = vi.fn().mockResolvedValue(undefined)

    const cancel = scheduleAccountMenuPreload([loader])
    cancel()
    vi.advanceTimersByTime(300)

    expect(loader).not.toHaveBeenCalled()
  })

  it('keeps other menus preloading if one chunk fails', async () => {
    let runWhenIdle: (() => void) | undefined
    Object.defineProperty(window, 'requestIdleCallback', { configurable: true, value: (callback: () => void) => {
      runWhenIdle = callback
      return 4
    } })
    const failedLoader = vi.fn().mockRejectedValue(new Error('chunk unavailable'))
    const nextLoader = vi.fn().mockResolvedValue(undefined)

    scheduleAccountMenuPreload([failedLoader, nextLoader])
    runWhenIdle?.()
    await Promise.resolve()

    expect(failedLoader).toHaveBeenCalledOnce()
    expect(nextLoader).toHaveBeenCalledOnce()
  })
})
