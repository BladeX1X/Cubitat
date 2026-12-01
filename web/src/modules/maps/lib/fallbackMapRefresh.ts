export type FallbackMapRefreshEvent = 'idle' | 'moveend' | 'sourcedata'

export interface FallbackMapRefreshEvents {
  once(event: 'idle', listener: () => void): unknown
  on(event: 'moveend' | 'sourcedata', listener: () => void): unknown
  off(event: FallbackMapRefreshEvent, listener: () => void): unknown
}

export function subscribeToFallbackMapRefresh(
  map: FallbackMapRefreshEvents,
  listener: () => void,
): () => void {
  map.once('idle', listener)
  map.on('moveend', listener)
  map.on('sourcedata', listener)

  return () => {
    map.off('idle', listener)
    map.off('moveend', listener)
    map.off('sourcedata', listener)
  }
}
