import { useEffect, useRef, useState } from 'react'
import { useStudentsStore } from '../store/studentsStore'
import { useAttendanceStore } from '../store/attendanceStore'
import { loadDraft } from '../lib/attendanceDraft'

export default function useAttendanceSession(subjectId, mode) {
  const students = useStudentsStore(state => state.students)
  const [session, setSession] = useState(null)
  const [statusMap, setStatusMap] = useState({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const initialization = useRef(null)

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    const key = `${subjectId}:${attempt}`
    // Strict Mode replays effects. Reuse the same session initialization.
    if (initialization.current?.key !== key) {
      initialization.current = { key, promise: (async () => {
        if (!useStudentsStore.getState().students.length) await useStudentsStore.getState().fetchStudents()
        const roster = useStudentsStore.getState().students
        if (!roster.length) throw new Error('Add students to your class before taking attendance.')
        const store = useAttendanceStore.getState()
        const current = store.currentSession
        const session = current?.subject_id === subjectId && !current.completed
          ? current : await store.createSession(subjectId, roster.length)
        store.resumeSession(session)
        const draft = loadDraft(session.id)
        let saved = draft?.statusMap
        if (!saved) {
          await store.fetchRecords(session.id, true)
          saved = Object.fromEntries(useAttendanceStore.getState().records.filter(record => record.session_id === session.id).map(record => [record.student_id, record.status]))
        }
        const map = {}
        for (const student of roster) {
          if (saved?.[student.id] === 'absent' || saved?.[student.id] === 'present') map[student.id] = saved[student.id]
          else if (mode === 'quick') map[student.id] = 'present'
        }
        return { session, map }
      })() }
    }
    initialization.current.promise.then(({session, map}) => {
      if (active) { setSession(session); setStatusMap(map); setLoading(false) }
    }).catch(error => {
      if (active) { setError(error.message || 'Could not load attendance. Check your connection and try again.'); setLoading(false) }
    })
    return () => { active = false }
  }, [subjectId, mode, attempt])

  return { students, session, statusMap, setStatusMap, loading, error, retry: () => setAttempt(value => value + 1) }
}
