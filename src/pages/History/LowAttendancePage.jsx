import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAttendanceStore } from '../../store/attendanceStore'
import { useStudentsStore } from '../../store/studentsStore'
import PageHeader from '../../components/layout/PageHeader'
import BottomNav from '../../components/layout/BottomNav'
import Badge from '../../components/ui/Badge'
import EmptyState from '../../components/ui/EmptyState'
import { getSubjectStatsForAllStudents, formatAttendancePercent } from '../../lib/calculations'
import { ChevronDown, ArrowRight } from 'lucide-react'

export default function LowAttendancePage() {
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

  const list = subjects.map(subject => ({subject, students: getSubjectStatsForAllStudents(students, sessions, records, subject.id).filter(student => student.isBelowThreshold)})).filter(item => item.students.length)
  const hasSessions = sessions.some(session => session.completed)

  return <div className="app-shell">
    <PageHeader title="Low attendance" backTo="/" />
    <main className="page-wrap py-6 space-y-5" aria-busy={loading}>
      <p className="text-sm text-dark-60">Students below 75% in a subject. Open a subject to review its students.</p>
      {loading ? <p role="status" className="premium-card p-5 text-dark-60">Checking subject attendance…</p> : error ? <EmptyState title="Attendance couldn’t load" subtitle={error} actionLabel="Try again" onAction={() => setAttempt(value => value + 1)} /> : !hasSessions ? <EmptyState title="No attendance to review yet" subtitle="Complete a session first. Students below the threshold will appear here." actionLabel="Go to classes" onAction={() => navigate('/classes')} /> : !list.length ? <EmptyState title="No students below 75%" subtitle="No students in the current class list fall below the threshold in completed sessions." /> : list.map((item,index) => <details key={item.subject.id} open={index === 0} className="premium-card group overflow-hidden">
        <summary className="p-5 flex items-center justify-between gap-4 cursor-pointer list-none [&::-webkit-details-marker]:hidden"><div className="min-w-0"><h2 className="text-lg font-semibold break-words">{item.subject.name}</h2><p className="text-sm text-status-error mt-1">{item.students.length} {item.students.length === 1 ? 'student' : 'students'} below 75%</p></div><ChevronDown size={20} aria-hidden="true" className="shrink-0 text-dark-60 transition-transform group-open:rotate-180" /></summary>
        <div className="p-4 sm:p-5 border-t border-border"><ul className="grid grid-cols-1 md:grid-cols-2 gap-3">{item.students.map(student => <li key={student.id} className="rounded-xl bg-surface-muted p-4 flex items-center justify-between gap-4"><div className="min-w-0 flex-1"><p className="font-semibold break-words">{student.roll_number}</p><p className="text-sm text-dark-60 break-words mt-1">{student.name}</p></div><Badge variant="danger">{formatAttendancePercent(student.percentage)}</Badge></li>)}</ul><Link to={`/stats/${item.subject.id}`} className="landing-signin text-primary text-sm mt-4">View subject attendance <ArrowRight size={16} /></Link></div>
      </details>)}
    </main>
    <BottomNav />
  </div>
}
