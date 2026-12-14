import { useState, useEffect, useCallback, useRef } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useAttendanceStore } from '../../store/attendanceStore'
import PageHeader from '../../components/layout/PageHeader'
import ProgressBar from '../../components/ui/ProgressBar'
import Button from '../../components/ui/Button'
import AttendanceSaveStatus from '../../components/ui/AttendanceSaveStatus'
import { showToast } from '../../components/ui/Toast'
import useAttendanceSession from '../../hooks/useAttendanceSession'
import useAttendanceDraft from '../../hooks/useAttendanceDraft'
import { Undo2, Check, X, ArrowLeft } from 'lucide-react'
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion'

export default function TakingPage() {
  const { subjectId } = useParams()
  const navigate = useNavigate()
  const { students, session, statusMap, setStatusMap, loading, error, retry } = useAttendanceSession(subjectId, 'take')
  const { subjects, completeSession, clearCurrentSession } = useAttendanceStore()
  const subjectName = subjects.find(subject => subject.id === subjectId)?.name
  const headerContext = subjectName ? `${subjectName} · ${students.length} students` : `${students.length} students`
  const draft = useAttendanceDraft({session, subjectId, statusMap, mode: 'take'})
  const [index, setIndex] = useState(0)
  const [lastAction, setLastAction] = useState(null)
  const [reviewing, setReviewing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const savingRef = useRef(false)
  const reduceMotion = useReducedMotion()

  useEffect(() => {
    if (!loading && session) {
      const next = students.findIndex(student => !statusMap[student.id])
      setIndex(next < 0 ? students.length : next)
    }
    // Position only after restoring the session, not after each individual mark.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session, loading])

  const marked = Object.keys(statusMap).length
  const present = Object.values(statusMap).filter(status => status === 'present').length
  const absent = marked - present
  const current = students[index]
  const updateMap = useCallback(map => {
    draft.persist(map)
    setStatusMap(map)
    setSaveError('')
  }, [draft.persist, setStatusMap])
  const mark = useCallback(status => {
    if (!session || !current || savingRef.current || reviewing) return
    updateMap({...statusMap, [current.id]: status})
    setLastAction({student: current, previous: statusMap[current.id], index})
    setIndex(value => value + 1)
    navigator.vibrate?.(12)
  }, [session, current, reviewing, updateMap, statusMap, index])
  const undo = useCallback(() => {
    if (!lastAction || savingRef.current) return
    const map = {...statusMap}
    if (lastAction.previous) map[lastAction.student.id] = lastAction.previous
    else delete map[lastAction.student.id]
    updateMap(map)
    setIndex(lastAction.index)
    setLastAction(null)
  }, [lastAction, statusMap, updateMap])

  useEffect(() => {
    const keys = event => {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey || reviewing || event.target.closest?.('input, textarea, select, button, a, [contenteditable="true"]')) return
      if (event.key.toLowerCase() === 'p') mark('present')
      if (event.key.toLowerCase() === 'a') mark('absent')
      if (event.key.toLowerCase() === 'u') undo()
    }
    window.addEventListener('keydown', keys)
    return () => window.removeEventListener('keydown', keys)
  }, [mark, undo, reviewing])

  const finish = async () => {
    if (!session || savingRef.current || marked < students.length) return
    savingRef.current = true
    setSaving(true)
    setSaveError('')
    let savedLocally = draft.localSaved
    try {
      savedLocally = await draft.prepareFinish()
      if (!navigator.onLine) throw new Error('offline')
      await completeSession(session.id, Object.entries(statusMap).filter(([,status]) => status === 'absent').map(([id]) => id))
      draft.finishSucceeded()
      clearCurrentSession()
      showToast('Attendance saved. Your report is ready.')
      navigate(`/summary/${session.id}`)
    } catch {
      draft.finishFailed()
      setSaveError(`${navigator.onLine ? 'Couldn’t finish saving. Please retry.' : 'You’re offline. Reconnect, then retry.'} ${savedLocally ? 'Your draft is still on this device.' : 'Keep this page open; your changes are not saved on this device.'}`)
    } finally {
      savingRef.current = false
      setSaving(false)
    }
  }
  const back = () => { if (!savingRef.current && draft.canLeave()) navigate('/classes') }
  const correct = (id, status) => { if (!savingRef.current) updateMap({...statusMap, [id]: status}) }
  const status = <AttendanceSaveStatus draft={draft} saving={saving} error={saveError} />

  if (loading) return <div className="min-h-[100dvh] grid place-items-center"><p role="status" className="text-dark-60">Preparing your class…</p></div>
  if (error) return <div><PageHeader title="Take attendance" backTo="/classes" /><main className="page-wrap py-8"><div className="premium-card p-6"><h2 className="text-xl font-semibold mb-3">Let’s get your class ready</h2><p role="alert" className="text-dark-60 mb-5">{error}</p><div className="flex flex-wrap gap-3"><Button onClick={retry}>Try again</Button><Button variant="neutral" onClick={() => navigate('/students')}>Manage students</Button></div></div></main></div>

  if (reviewing) return <div className="min-h-[100dvh] pb-6">
    <PageHeader title="Review attendance" subtitle={headerContext} onBack={back} backDisabled={saving} />
    <main className="mx-auto max-w-2xl px-4 py-5">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4"><div className="flex gap-4 text-sm"><span className="text-status-success font-semibold">{present} present</span><span className="text-status-error font-semibold">{absent} absent</span></div><button onClick={() => setReviewing(false)} disabled={saving} className="min-h-11 text-sm text-primary font-semibold flex items-center gap-2"><ArrowLeft size={16} />Back to summary</button></div>
      <p className="mb-4 text-sm text-dark-60">Select Present or Absent to correct a mark before saving.</p>
      <div className="space-y-2">{students.map(student => <div key={student.id} className="premium-card flex flex-wrap sm:flex-nowrap items-center gap-3 p-4"><div className="min-w-0 flex-1 basis-40"><p className="font-semibold break-words">{student.roll_number}</p><p className="text-sm text-dark-60 break-words mt-1">{student.name}</p></div><div className="flex gap-2"><button disabled={saving} aria-pressed={statusMap[student.id] === 'absent'} onClick={() => correct(student.id, 'absent')} aria-label={`Mark ${student.name} absent`} className={`status-choice ${statusMap[student.id] === 'absent' ? 'status-choice-absent' : ''}`}>Absent</button><button disabled={saving} aria-pressed={statusMap[student.id] === 'present'} onClick={() => correct(student.id, 'present')} aria-label={`Mark ${student.name} present`} className={`status-choice ${statusMap[student.id] === 'present' ? 'status-choice-present' : ''}`}>Present</button></div></div>)}</div>
      <div className="sticky bottom-0 -mx-4 mt-5 border-t border-border bg-surface-bg p-4">{status}<Button size="giant" className="w-full mt-3" onClick={finish} disabled={saving}>{saving ? 'Saving attendance…' : saveError ? 'Retry save' : 'Save & view report'}</Button></div>
    </main>
  </div>

  if (!current) return <div className="min-h-[100dvh]"><PageHeader title="Ready to finish" subtitle={headerContext} onBack={back} backDisabled={saving} /><main className="max-w-lg mx-auto px-4 pt-8 pb-8"><section className="premium-card p-6 text-center"><div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-full bg-status-success-light text-status-success"><Check size={28} /></div><p className="subtle-label">READY TO REVIEW</p><h1 className="mt-2 text-2xl font-semibold">{marked} students marked</h1><p className="text-sm text-dark-60 mt-3">Your report is ready to save. Review the marks first if you need to make a correction.</p><div className="mt-6 grid grid-cols-3 divide-x divide-border rounded-xl bg-surface-muted py-4"><div><b className="text-xl text-status-success tabular-nums">{present}</b><p className="text-sm text-dark-60">Present</p></div><div><b className="text-xl text-status-error tabular-nums">{absent}</b><p className="text-sm text-dark-60">Absent</p></div><div><b className="text-xl tabular-nums">{students.length ? Math.round(present / students.length * 100) : 0}%</b><p className="text-sm text-dark-60">Rate</p></div></div><div className="text-left mt-5">{status}</div><Button size="giant" className="mt-5 w-full" onClick={() => setReviewing(true)} disabled={saving}>Review & edit</Button><Button variant="neutral" size="lg" className="mt-3 w-full" onClick={finish} disabled={saving}>{saving ? 'Saving attendance…' : saveError ? 'Retry save' : 'Save without review'}</Button></section></main></div>

  return <div className="attendance-screen">
    <PageHeader title="Take attendance" subtitle={headerContext} onBack={back} backDisabled={saving} />
    <main className="attendance-main mx-auto w-full max-w-xl px-4 pt-5 pb-4">
      <div className="flex items-center gap-3"><div className="min-w-0 flex-1"><ProgressBar current={marked} total={students.length} /></div><button onClick={undo} disabled={!lastAction || saving} className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-surface-muted disabled:opacity-35" aria-label="Undo last mark"><Undo2 size={19} /></button></div>
      <div className="mt-3 flex justify-between text-sm font-medium"><span className="text-status-success">{present} present</span><span className="text-status-error">{absent} absent</span><span className="text-dark-60">{students.length - marked} left</span></div>
      <AnimatePresence mode="wait"><motion.article key={current.id} drag="x" dragConstraints={{left: 0, right: 0}} onDragEnd={(_,info) => info.offset.x > 90 ? mark('present') : info.offset.x < -90 ? mark('absent') : undefined} initial={reduceMotion ? false : {opacity: 0, y: 10}} animate={{opacity: 1, y: 0}} exit={reduceMotion ? undefined : {opacity: 0, y: -8}} transition={{duration: reduceMotion ? 0 : .18}} className="attendance-card premium-card mt-6 min-h-[230px] p-6 flex flex-col justify-center text-center select-none"><p className="subtle-label">Roll number</p><div className="mt-2 break-words text-[clamp(2rem,9vw,3.25rem)] font-semibold tracking-tight">{current.roll_number}</div><div className="attendance-divider mx-auto my-5 h-px w-12 bg-border" /><h2 className="font-sans text-[clamp(1.15rem,5vw,1.5rem)] font-semibold leading-snug break-words">{current.name}</h2><p className="attendance-hint mt-4 text-sm text-dark-60">Swipe or use the buttons below</p></motion.article></AnimatePresence>
      <div className="mt-4">{status}</div>
      <p className="hidden lg:block text-xs text-dark-60 text-center mt-4">Keyboard: P present · A absent · U undo</p>
    </main>
    <div className="attendance-actions border-t border-border bg-surface-card px-4 pt-3 pb-[calc(12px+env(safe-area-inset-bottom))]"><div className="mx-auto grid max-w-xl grid-cols-2 gap-3 lg:px-4"><Button variant="danger" size="giant" onClick={() => mark('absent')} disabled={saving} className="h-16 rounded-2xl text-base"><X size={22} className="mr-2" />Absent</Button><Button variant="success" size="giant" onClick={() => mark('present')} disabled={saving} className="h-16 rounded-2xl text-base"><Check size={22} className="mr-2" />Present</Button></div></div>
  </div>
}
