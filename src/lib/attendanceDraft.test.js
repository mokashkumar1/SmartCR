import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { checkpointDraft, clearDraft, loadDraft, saveDraft } from './attendanceDraft'

describe('attendance draft recovery', () => {
  beforeEach(() => {
    const storage = new Map()
    vi.stubGlobal('localStorage', {
      getItem: key => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, value),
      removeItem: key => storage.delete(key),
    })
  })
  afterEach(() => vi.unstubAllGlobals())

  it('restores quick-mark corrections and mode when reopening a session', () => {
    saveDraft('session-1', {subjectId: 'maths', mode: 'quick', statusMap: {alice: 'absent', bob: 'present'}})
    expect(loadDraft('session-1')).toMatchObject({subjectId: 'maths', mode: 'quick', statusMap: {alice: 'absent', bob: 'present'}})
    expect(loadDraft('other-session')).toBeNull()
  })

  it('reports storage failure instead of claiming a draft is saved', () => {
    localStorage.setItem = () => { throw new Error('Storage quota exceeded') }
    expect(saveDraft('session-1', {statusMap: {alice: 'absent'}})).toBe(false)
  })

  it('recovers from malformed storage without crashing attendance', () => {
    localStorage.setItem('smartcr:attendance-draft:session-1', '{bad json')
    expect(loadDraft('session-1')).toBeNull()
  })

  it('rejects invalid draft shapes so attendance can recover from the server', () => {
    for (const statusMap of ['absent', ['absent'], {alice: 'unknown'}]) {
      localStorage.setItem('smartcr:attendance-draft:session-1', JSON.stringify({statusMap}))
      expect(loadDraft('session-1')).toBeNull()
    }
  })

  it('retains the recovery copy after sync fails', async () => {
    saveDraft('session-1', {statusMap: {alice: 'absent'}})
    const error = new Error('Network unavailable')
    const client = {from: () => ({upsert: async () => ({error})})}
    await expect(checkpointDraft('session-1', {alice: 'absent'}, client)).rejects.toThrow('Network unavailable')
    expect(loadDraft('session-1').statusMap.alice).toBe('absent')
  })

  it('keeps the draft after a successful checkpoint until final completion clears it', async () => {
    saveDraft('session-1', {statusMap: {alice: 'absent'}})
    await checkpointDraft('session-1', {alice: 'absent'}, {from: () => ({upsert: async () => ({error: null})})})
    expect(loadDraft('session-1')).not.toBeNull()
    clearDraft('session-1')
    expect(loadDraft('session-1')).toBeNull()
  })
})
