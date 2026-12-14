import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useAttendanceStore } from '../../store/attendanceStore'
import { useStudentsStore } from '../../store/studentsStore'
import PageHeader from '../../components/layout/PageHeader'
import Badge from '../../components/ui/Badge'
import EmptyState from '../../components/ui/EmptyState'
import { getSubjectStatsForAllStudents, formatAttendancePercent } from '../../lib/calculations'

function StudentGroup({ title, students, variant }) {
  if (!students.length) return null
  return <section><h2 className="text-lg font-semibold mb-3">{title} <span className="text-dark-60 font-sans text-sm font-normal">({students.length})</span></h2><ul className="grid grid-cols-1 md:grid-cols-2 gap-3">{students.map(student => <li key={student.id} className="premium-card p-4 flex items-center justify-between gap-4"><div className="min-w-0 flex-1"><p className="font-semibold break-words">{student.roll_number}</p><p className="text-sm text-dark-60 break-words mt-1">{student.name}</p></div><Badge variant={variant}>{formatAttendancePercent(student.percentage)}</Badge></li>)}</ul></section>
}

export default function SubjectStatsPage() {
  const { subjectId } = useParams()
  const navigate = useNavigate()
  const { subjects, sessions, records, fetchSubjects, fetchSessions, fetchRecords } = useAttendanceStore()
  const { students, fetchStudents } = useStudentsStore()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    const load = async () => {
      try {
        await Promise.all([fetchSubjects(), fetchSessions(), fetchStudents()])
        await fetchRecords(null, true)
      } catch {
        if (active) setError('Couldn’t load attendance records. Check your connection and try again.')
      } finally {
        if (active) setLoading(false)
      }
    }
    load()
    return () => { active = false }
  }, [fetchSubjects, fetchSessions, fetchRecords, fetchStudents, attempt])

  const subject = subjects.find(subject => subject.id === subjectId)
  const subjectSessions = sessions.filter(session => session.subject_id === subjectId && session.completed)
  const stats = getSubjectStatsForAllStudents(students, sessions, records, subjectId)
  const below = stats.filter(student => student.isBelowThreshold)
  const above = stats.filter(student => !student.isBelowThreshold && student.percentage !== null)
  const noData = stats.filter(student => student.percentage === null)

  return <div className="min-h-[100dvh] pb-8">
    <PageHeader title="Subject attendance" backTo="/history" />
    <main className="page-wrap py-6 space-y-6" aria-busy={loading}>
      <div><h2 className="text-2xl font-semibold break-words">{subject?.name || 'Subject overview'}</h2><p className="text-sm text-dark-60 mt-2">Attendance across completed sessions. Students at exactly 75% meet the threshold.</p></div>
      {loading ? <p role="status" className="premium-card p-5 text-dark-60">Loading subject attendance…</p> : error ? <EmptyState title="Attendance couldn’t load" subtitle={error} actionLabel="Try again" onAction={() => setAttempt(value => value + 1)} /> : !subjectSessions.length || !students.length ? <EmptyState title="No attendance to compare yet" subtitle="Complete a session for this subject to see student percentages here." actionLabel="Go to classes" onAction={() => navigate('/classes')} /> : <>
        <div className="grid grid-cols-3 gap-3">{[['Completed sessions',subjectSessions.length,'text-dark'],['Below 75%',below.length,'text-status-error'],['75% or higher',above.length,'text-status-success']].map(([label,value,color]) => <div key={label} className="premium-card p-3 sm:p-5"><p className={`text-2xl font-semibold tabular-nums ${color}`}>{value}</p><p className="text-xs sm:text-sm text-dark-60 mt-2">{label}</p></div>)}</div>
        <StudentGroup title="Below 75%" students={below} variant="danger" />
        <StudentGroup title="75% or higher" students={above} variant="success" />
        <StudentGroup title="No session data" students={noData} variant="default" />
      </>}
    </main>
  </div>
}
