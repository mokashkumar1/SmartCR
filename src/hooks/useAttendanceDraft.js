import { useCallback, useEffect, useRef, useState } from 'react'
import { checkpointDraft, saveDraft, clearDraft } from '../lib/attendanceDraft'
import { supabase } from '../lib/supabase'

export default function useAttendanceDraft({ session, subjectId, statusMap, mode }) {
  const [online, setOnline] = useState(navigator.onLine)
  const [localSaved, setLocalSaved] = useState(true)
  const [syncState, setSyncState] = useState('empty')
  const [attempt, setAttempt] = useState(0)
  const queue = useRef(Promise.resolve())
  const timer = useRef(null)
  const finishing = useRef(false)
  const finished = useRef(false)
  const revision = useRef(0)
  const hasMarks = Object.keys(statusMap).length > 0

  useEffect(() => {
    const connection = () => setOnline(navigator.onLine)
    window.addEventListener('online', connection)
    window.addEventListener('offline', connection)
    return () => { window.removeEventListener('online', connection); window.removeEventListener('offline', connection) }
  }, [])

  const persist = useCallback((map) => {
    if (!session) return false
    const saved = saveDraft(session.id, {subjectId, statusMap: map, mode})
    setLocalSaved(saved)
    setSyncState('pending')
    revision.current += 1
    return saved
  }, [session, subjectId, mode])

  useEffect(() => {
    if (!session || !hasMarks || finished.current) return
    persist(statusMap)
    if (!online || finishing.current) return
    const currentRevision = revision.current
    let active = true
    timer.current = window.setTimeout(() => {
      // Serialize checkpoints, and let final completion wait for all in-flight work.
      queue.current = queue.current.then(async () => {
        if (!active || finishing.current) return
        setSyncState('syncing')
        try {
          await checkpointDraft(session.id, statusMap, supabase)
          if (active && currentRevision === revision.current && !finishing.current) setSyncState('synced')
        } catch {
          if (active && currentRevision === revision.current && !finishing.current) setSyncState('error')
        }
      })
    }, 1200)
    return () => { active = false; window.clearTimeout(timer.current) }
  }, [session, statusMap, online, attempt, hasMarks, persist])

  useEffect(() => {
    if (!hasMarks) return
    const unload = event => {
      if (finished.current || (localSaved && !finishing.current)) return
      event.preventDefault()
      event.returnValue = ''
    }
    const linkClick = event => {
      const anchor = event.target.closest?.('a[href]')
      if (anchor && !finished.current && (finishing.current || (!localSaved && !window.confirm('This device could not save your draft. Leave and lose unsaved changes?')))) {
        event.preventDefault(); event.stopPropagation()
      }
    }
    window.addEventListener('beforeunload', unload)
    document.addEventListener('click', linkClick, true)
    return () => { window.removeEventListener('beforeunload', unload); document.removeEventListener('click', linkClick, true) }
  }, [hasMarks, localSaved])

  const prepareFinish = async () => {
    finishing.current = true
    window.clearTimeout(timer.current)
    revision.current += 1
    const savedLocally = persist(statusMap)
    await queue.current
    return savedLocally
  }
  const finishSucceeded = () => {
    finished.current = true
    if (session) clearDraft(session.id)
  }
  const finishFailed = () => {
    finishing.current = false
    setSyncState('error')
  }
  const canLeave = () => !hasMarks || localSaved || window.confirm('This device could not save your draft. Leave and lose unsaved changes?')

  return { online, localSaved, syncState, hasMarks, persist, prepareFinish, finishSucceeded, finishFailed, canLeave, retrySync: () => setAttempt(value => value + 1) }
}
