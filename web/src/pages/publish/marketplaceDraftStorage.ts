export type MarketplaceDraftKind = 'service' | 'material'
export type MarketplaceDraft<T = Record<string, unknown>> = {
  id: string
  kind: MarketplaceDraftKind
  userId: string
  updatedAt: string
  value: T
  photos: File[]
  /** The user explicitly requested submission while offline. */
  submitWhenOnline?: boolean
  targetId?: string
}

export type MarketplaceOwnedSnapshot = {
  kind: MarketplaceDraftKind
  userId: string
  updatedAt: string
  listings: unknown[]
}

const DATABASE = 'cubitat-marketplace-drafts'
const STORE = 'drafts'
const OWNER_STORE = 'owned-listings'
const makeKey = (kind: MarketplaceDraftKind, userId: string, id: string) => JSON.stringify([kind, userId, id])

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 2)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE)
      if (!db.objectStoreNames.contains(OWNER_STORE)) db.createObjectStore(OWNER_STORE)
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
    request.onblocked = () => reject(new Error('marketplace_draft_storage_blocked'))
  })
}

async function withStore<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>, storeName = STORE): Promise<T> {
  const db = await openDatabase()
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(storeName, mode)
    const request = action(transaction.objectStore(storeName))
    transaction.oncomplete = () => { db.close(); resolve(request.result) }
    transaction.onerror = transaction.onabort = () => { db.close(); reject(transaction.error ?? request.error) }
  })
}

export async function saveMarketplaceDraft<T>(draft: MarketplaceDraft<T>): Promise<void> {
  await withStore('readwrite', store => store.put(draft, makeKey(draft.kind, draft.userId, draft.id)))
}

export async function readMarketplaceDraft<T>(kind: MarketplaceDraftKind, userId: string, id: string): Promise<MarketplaceDraft<T> | null> {
  return (await withStore('readonly', store => store.get(makeKey(kind, userId, id))) as MarketplaceDraft<T> | undefined) ?? null
}

export async function listMarketplaceDrafts(kind: MarketplaceDraftKind, userId: string): Promise<MarketplaceDraft[]> {
  const drafts = await withStore('readonly', store => store.getAll()) as MarketplaceDraft[]
  return drafts.filter(draft => draft.kind === kind && draft.userId === userId && !draft.targetId).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
}

export async function listMarketplaceEditDrafts(kind: MarketplaceDraftKind, userId: string): Promise<MarketplaceDraft[]> {
  const drafts = await withStore('readonly', store => store.getAll()) as MarketplaceDraft[]
  return drafts.filter(draft => draft.kind === kind && draft.userId === userId && Boolean(draft.targetId))
}

export async function removeMarketplaceDraft(kind: MarketplaceDraftKind, userId: string, id: string): Promise<void> {
  await withStore('readwrite', store => store.delete(makeKey(kind, userId, id)))
}

/** Removes unsynced edit data for a listing that the owner has deleted. */
export async function removeMarketplaceEditDraftsForTarget(kind: MarketplaceDraftKind, userId: string, targetId: string): Promise<void> {
  const edits = await listMarketplaceEditDrafts(kind, userId)
  await Promise.all(edits.filter(draft => draft.targetId === targetId)
    .map(draft => removeMarketplaceDraft(kind, userId, draft.id)))
}

const ownerSnapshotKey = (kind: MarketplaceDraftKind, userId: string) => JSON.stringify([kind, userId])

/** Keeps only the authenticated owner's editable listing data on this device. */
export async function saveOwnedMarketplaceSnapshot<T>(kind: MarketplaceDraftKind, userId: string, listings: T[]): Promise<void> {
  const snapshot: MarketplaceOwnedSnapshot = { kind, userId, listings, updatedAt: new Date().toISOString() }
  await withStore('readwrite', store => store.put(snapshot, ownerSnapshotKey(kind, userId)), OWNER_STORE)
}

export async function readOwnedMarketplaceSnapshot<T>(kind: MarketplaceDraftKind, userId: string): Promise<T[] | null> {
  const snapshot = await withStore('readonly', store => store.get(ownerSnapshotKey(kind, userId)), OWNER_STORE) as MarketplaceOwnedSnapshot | undefined
  if (!snapshot || snapshot.kind !== kind || snapshot.userId !== userId || !Array.isArray(snapshot.listings)) return null
  return snapshot.listings as T[]
}

export async function removeOwnedMarketplaceSnapshot(kind: MarketplaceDraftKind, userId: string): Promise<void> {
  await withStore('readwrite', store => store.delete(ownerSnapshotKey(kind, userId)), OWNER_STORE)
}

export async function clearOwnedMarketplaceSnapshots(userId: string): Promise<void> {
  await Promise.all([
    removeOwnedMarketplaceSnapshot('service', userId),
    removeOwnedMarketplaceSnapshot('material', userId),
  ])
}
