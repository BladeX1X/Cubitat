export type AccountMenuModuleLoader = () => Promise<unknown>

type IdleWindow = Window & {
  requestIdleCallback?: (callback: () => void, options?: { timeout: number }) => number
  cancelIdleCallback?: (handle: number) => void
}

export function scheduleAccountMenuPreload(
  loaders: readonly AccountMenuModuleLoader[],
): () => void {
  let cancelled = false
  const preload = () => {
    if (cancelled) return
    for (const load of loaders) void load().catch(() => undefined)
  }

  const idleWindow = window as IdleWindow
  if (idleWindow.requestIdleCallback) {
    const idleHandle = idleWindow.requestIdleCallback(preload, { timeout: 1200 })
    return () => {
      cancelled = true
      idleWindow.cancelIdleCallback?.(idleHandle)
    }
  }

  const timeoutHandle = window.setTimeout(preload, 250)
  return () => {
    cancelled = true
    window.clearTimeout(timeoutHandle)
  }
}
