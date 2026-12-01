import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { usePublicationDraft } from './usePublicationDraft'
import { readCompleteDraft, saveCompleteDraft, removeCompleteDraft } from './completeDraftStorage'
vi.mock('./completeDraftStorage', () => ({ getCompleteDraftGeneration: vi.fn().mockReturnValue(0), readCompleteDraft: vi.fn(), saveCompleteDraft: vi.fn().mockResolvedValue(undefined), removeCompleteDraft: vi.fn().mockResolvedValue(undefined) }))
const value = { formData: { description: 'A' }, images: [{ dataUrl: 'data:image/webp;base64,YQ==', size: 1, name: 'a.webp' }], step: 6, existingAmenities: [] }
beforeEach(() => vi.clearAllMocks())
describe('publication autosave lifecycle', () => {
  it('does not overwrite persisted photos while hydration is pending', async () => {
    let resolve!: (draft: typeof value) => void
    vi.mocked(readCompleteDraft).mockReturnValue(new Promise(r => { resolve = r }))
    const restore = vi.fn()
    const { result } = renderHook(() => usePublicationDraft('A', 'property', false, value, restore))
    expect(saveCompleteDraft).not.toHaveBeenCalled()
    await act(async () => resolve(value))
    expect(restore).toHaveBeenCalledWith(value)
    await waitFor(() => expect(result.current.ready).toBe(true))
    expect(saveCompleteDraft).toHaveBeenCalledWith('A', value, 'property')
  })
  it('autosaves changed photos and step and never recreates a removed successful draft', async () => {
    vi.mocked(readCompleteDraft).mockResolvedValue(null)
    const restore = vi.fn()
    const changedValue = { ...value, edited: true }
    const { result, rerender, unmount } = renderHook(({ draft }) => usePublicationDraft('A', undefined, false, draft, restore), { initialProps: { draft: changedValue } })
    await waitFor(() => expect(result.current.ready).toBe(true))
    const updated = { ...changedValue, step: 8, images: [] }
    rerender({ draft: updated })
    await waitFor(() => expect(saveCompleteDraft).toHaveBeenLastCalledWith('A', updated, undefined))
    await act(async () => result.current.discard())
    const calls = vi.mocked(saveCompleteDraft).mock.calls.length
    rerender({ draft: changedValue })
    unmount()
    expect(saveCompleteDraft).toHaveBeenCalledTimes(calls)
    expect(removeCompleteDraft).toHaveBeenCalledWith('A', undefined)
  })
  it('restores the latest manually saved snapshot after discarding later changes', async () => {
    const initial = { ...value, formData: { description: 'Al abrir' } }
    const explicitlySaved = { ...initial, formData: { description: 'Guardado manualmente' } }
    const unsavedLater = { ...initial, formData: { description: 'Cambio posterior' } }
    vi.mocked(readCompleteDraft).mockResolvedValue(initial)
    const restore = vi.fn()
    const { result, rerender } = renderHook(({ draft }) => usePublicationDraft('A', undefined, false, draft, restore), {
      initialProps: { draft: initial },
    })

    await waitFor(() => expect(result.current.ready).toBe(true))
    rerender({ draft: explicitlySaved })
    await waitFor(() => expect(saveCompleteDraft).toHaveBeenLastCalledWith('A', explicitlySaved, undefined))
    await act(async () => result.current.save(true))

    rerender({ draft: unsavedLater })
    await waitFor(() => expect(saveCompleteDraft).toHaveBeenLastCalledWith('A', unsavedLater, undefined))
    await act(async () => result.current.restoreSavedDraft())

    expect(saveCompleteDraft).toHaveBeenLastCalledWith('A', explicitlySaved, undefined)
    expect(removeCompleteDraft).not.toHaveBeenCalled()
  })
  it('waits for an in-flight autosave before removing the draft', async () => {
    let finishSave!: () => void
    vi.mocked(saveCompleteDraft).mockReturnValueOnce(new Promise<void>(resolve => { finishSave = resolve }))
    const restore = vi.fn()
    const { result } = renderHook(() => usePublicationDraft('A', undefined, false, value, restore))
    await waitFor(() => expect(result.current.ready).toBe(true))
    await waitFor(() => expect(saveCompleteDraft).toHaveBeenCalled())

    await act(async () => {
      const discarding = result.current.discard()
      await Promise.resolve()
      expect(removeCompleteDraft).not.toHaveBeenCalled()
      finishSave()
      await discarding
    })

    expect(removeCompleteDraft).toHaveBeenCalledWith('A', undefined)
  })
  it('ignores hydration after unmount and keeps user and edit keys distinct', async () => {
    let resolve!: (draft: typeof value) => void
    vi.mocked(readCompleteDraft).mockReturnValue(new Promise(r => { resolve = r }))
    const restore = vi.fn()
    const { unmount } = renderHook(() => usePublicationDraft('B', 'other', false, value, restore))
    unmount()
    await act(async () => resolve(value))
    expect(restore).not.toHaveBeenCalled()
    expect(saveCompleteDraft).not.toHaveBeenCalled()
    expect(readCompleteDraft).toHaveBeenCalledWith('B', 'other')
  })
  it('allows retrying draft hydration after a transient read failure', async () => {
    vi.mocked(readCompleteDraft).mockRejectedValueOnce(new Error('temporary storage failure'))
    const restore = vi.fn()
    const { result } = renderHook(() => usePublicationDraft('A', undefined, false, value, restore))

    await waitFor(() => expect(result.current.error).toMatch(/no se pudo recuperar/i))
    expect(result.current.ready).toBe(false)

    await act(async () => result.current.retry())

    await waitFor(() => expect(result.current.ready).toBe(true))
    expect(result.current.error).toBeNull()
    expect(restore).toHaveBeenCalledWith(value)
    expect(readCompleteDraft).toHaveBeenCalledTimes(2)
  })

  it('saves and discards one of multiple drafts without affecting the other', async () => {
    vi.mocked(readCompleteDraft).mockResolvedValue(null)
    const restore = vi.fn()
    const changedValue = { ...value, edited: true }
    const first = renderHook(() => usePublicationDraft('A', undefined, false, changedValue, restore, false, 'draft-1'))
    const second = renderHook(() => usePublicationDraft('A', undefined, false, changedValue, restore, false, 'draft-2'))
    await waitFor(() => expect(saveCompleteDraft).toHaveBeenCalledWith('A', changedValue, undefined, 'draft-2', expect.any(Number)))

    await act(async () => first.result.current.discard())

    expect(removeCompleteDraft).toHaveBeenCalledWith('A', undefined, 'draft-1')
    expect(removeCompleteDraft).not.toHaveBeenCalledWith('A', undefined, 'draft-2')
    second.unmount()
  })

  it('does not persist a pristine new form until the user edits it', async () => {
    vi.mocked(readCompleteDraft).mockResolvedValue(null)
    const restore = vi.fn()
    const pristine = { ...value, edited: false }
    const { result, rerender } = renderHook(({ draft }) => usePublicationDraft('A', undefined, false, draft, restore, false, 'new-draft'), {
      initialProps: { draft: pristine },
    })

    await waitFor(() => expect(result.current.ready).toBe(true))
    expect(saveCompleteDraft).not.toHaveBeenCalled()

    const edited = { ...pristine, edited: true, formData: { ...pristine.formData, description: 'Mi anuncio' } }
    rerender({ draft: edited })
    await waitFor(() => expect(saveCompleteDraft).toHaveBeenCalledWith('A', edited, undefined, 'new-draft', expect.any(Number)))
  })

  it('does not recreate an empty draft after an explicit clear', async () => {
    vi.mocked(readCompleteDraft).mockResolvedValue(null)
    const restore = vi.fn()
    const changed = { ...value, edited: true }
    const pristine = { ...changed, formData: { description: '' }, images: [], step: 1, edited: false }
    const { result, rerender } = renderHook(({ draft }) => usePublicationDraft('A', undefined, false, draft, restore, false, 'new-draft'), {
      initialProps: { draft: changed },
    })

    await waitFor(() => expect(saveCompleteDraft).toHaveBeenCalled())
    await act(async () => result.current.discard(false))
    vi.mocked(saveCompleteDraft).mockClear()
    rerender({ draft: pristine })
    await waitFor(() => expect(result.current.ready).toBe(true))
    expect(saveCompleteDraft).not.toHaveBeenCalled()
    expect(removeCompleteDraft).toHaveBeenCalledWith('A', undefined, 'new-draft')
  })
})
