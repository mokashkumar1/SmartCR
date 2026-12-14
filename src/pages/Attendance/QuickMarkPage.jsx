import { useState, useRef } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useAttendanceStore } from '../../store/attendanceStore'
import PageHeader from '../../components/layout/PageHeader'
import Button from '../../components/ui/Button'
import AttendanceSaveStatus from '../../components/ui/AttendanceSaveStatus'
import { showToast } from '../../components/ui/Toast'
import useAttendanceSession from '../../hooks/useAttendanceSession'
import useAttendanceDraft from '../../hooks/useAttendanceDraft'
import { Check, X, Search, Undo2 } from 'lucide-react'

export default function QuickMarkPage() {
  const { subjectId } = useParams()
  const navigate = useNavigate()
  const { students, session, statusMap, setStatusMap, loading, error, retry } = useAttendanceSession(subjectId, 'quick')
  const completeSession = useAttendanceStore(state => state.completeSession)
  const subjectName = useAttendanceStore(state => state.subjects.find(subject => subject.id === subjectId)?.name)
  const draft = useAttendanceDraft({session, subjectId, statusMap, mode: 'quick'})
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [search, setSearch] = useState('')
  const [previousMap, setPreviousMap] = useState(null)
  const [reviewing, setReviewing] = useState(false)
  const savingRef = useRef(false)
  const filtered = students.filter(student => `${student.name} ${student.roll_number}`.toLowerCase().includes(search.toLowerCase()))
  const absentCount = Object.values(statusMap).filter(status => status === 'absent').length
  const presentCount = students.length - absentCount

  const updateMap = map => {
    if (savingRef.current) return
    setPreviousMap(statusMap)
    draft.persist(map)
    setStatusMap(map)
    setSaveError('')
  }
  const undo = () => {
    if (!previousMap || savingRef.current) return
    draft.persist(previousMap)
    setStatusMap(previousMap)
    setPreviousMap(null)
    setSaveError('')
  }
  const markAll = status => updateMap(Object.fromEntries(students.map(student => [student.id, status])))
  const finish = async () => {
    if (!session || savingRef.current) return
    savingRef.current = true
    setSaving(true)
    setSaveError('')
    let savedLocally = draft.localSaved
    try {
      savedLocally = await draft.prepareFinish()
      if (!navigator.onLine) throw new Error('offline')
      await completeSession(session.id, students.filter(student => statusMap[student.id] === 'absent').map(student => student.id))
      draft.finishSucceeded()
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

  if (loading) return <div className="min-h-[100dvh] grid place-items-center"><p role="status" className="text-dark-60">Preparing your class…</p></div>
  if (error) return <div><PageHeader title="Quick mark" backTo="/classes" /><main className="page-wrap py-8"><div className="premium-card p-6"><h2 className="text-xl font-semibold mb-3">Let’s get your class ready</h2><p role="alert" className="text-dark-60 mb-5">{error}</p><div className="flex flex-wrap gap-3"><Button onClick={retry}>Try again</Button><Button variant="neutral" onClick={() => navigate('/students')}>Manage students</Button></div></div></main></div>

  return (
    <div className="min-h-[100dvh] pb-8">
      <PageHeader title={reviewing ? 'Review quick mark' : 'Quick mark'} subtitle={subjectName ? `${subjectName} · ${students.length} students` : `${students.length} students`} onBack={back} backDisabled={saving} />
      <main className="mx-auto max-w-3xl px-4 sm:px-6 pt-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4"><div className="flex gap-4 text-sm font-semibold"><span className="text-status-success">{presentCount} present</span><span className="text-status-error">{absentCount} absent</span></div><Button variant="neutral" onClick={undo} disabled={!previousMap || saving}><Undo2 size={17} className="mr-2" />Undo</Button></div>
        <p className="text-dark-60 text-sm mb-5">Everyone starts as present. Select absent students, then review the full class before saving.</p>
        {!reviewing && <><div className="relative mb-4"><Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-dark-60" /><input aria-label="Search students" value={search} onChange={event => setSearch(event.target.value)} className="input-premium h-12 pl-11 pr-4" placeholder="Search by name or roll number" /></div><div className="flex flex-wrap gap-2 mb-5"><Button variant="neutral" onClick={() => markAll('present')} disabled={saving}>Everyone present</Button><Button variant="neutral" onClick={() => markAll('absent')} disabled={saving}>Everyone absent</Button></div></>}
        {reviewing && <div className="premium-card p-4 mb-4"><h2 className="font-semibold">Check your marks</h2><p className="text-sm text-dark-60 mt-1">Showing all {students.length} students. You can still correct a status below.</p></div>}
        <div className="space-y-2">{(reviewing ? students : filtered).map(student => {
          const isAbsent = statusMap[student.id] === 'absent'
          return <button key={student.id} disabled={saving} aria-pressed={isAbsent} aria-label={`${student.roll_number} ${student.name}: ${isAbsent ? 'absent' : 'present'}. Select to mark ${isAbsent ? 'present' : 'absent'}.`} onClick={() => updateMap({...statusMap, [student.id]: isAbsent ? 'present' : 'absent'})} className={`w-full flex items-center justify-between gap-3 p-4 rounded-xl border text-left transition-colors disabled:opacity-60 ${isAbsent ? 'bg-status-error-light border-status-error' : 'bg-surface-card border-border hover:border-primary'}`}><div className="min-w-0 flex-1"><p className="font-semibold break-words">{student.roll_number}</p><p className="text-sm text-dark-60 break-words mt-1">{student.name}</p></div><span className={`status-pill ${isAbsent ? 'text-status-error bg-status-error-light' : 'text-status-success bg-status-success-light'}`}>{isAbsent ? <X size={17} /> : <Check size={17} />}<span>{isAbsent ? 'Absent' : 'Present'}</span></span></button>
        })}</div>
        {!reviewing && !filtered.length && <p role="status" className="premium-card p-6 text-dark-60">No matching students. Try a different name or roll number.</p>}
        <div className="sticky bottom-0 -mx-4 sm:-mx-6 mt-6 p-4 sm:p-6 border-t border-border bg-surface-bg pb-[calc(16px+env(safe-area-inset-bottom))]">
          <AttendanceSaveStatus draft={draft} saving={saving} error={saveError} />
          {reviewing ? <div className="flex flex-wrap gap-3 mt-3"><Button variant="neutral" onClick={() => setReviewing(false)} disabled={saving}>Keep editing</Button><Button size="lg" className="flex-1" onClick={finish} disabled={saving}>{saving ? 'Saving attendance…' : saveError ? 'Retry save' : 'Save & view report'}</Button></div> : <Button size="giant" className="w-full mt-3" onClick={() => setReviewing(true)}>Review {students.length} students</Button>}
        </div>
      </main>
    </div>
  )
}
