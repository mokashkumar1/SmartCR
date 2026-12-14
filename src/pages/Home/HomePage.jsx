import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuthStore } from '../../store/authStore'
import { useStudentsStore } from '../../store/studentsStore'
import { useAttendanceStore } from '../../store/attendanceStore'
import { Settings, Users, CheckCircle2, UserRoundX, TrendingUp, AlertTriangle, ScanLine, ArrowRight, Clock3, BookOpen, Circle, RotateCcw } from 'lucide-react'
import BottomNav from '../../components/layout/BottomNav'
import InstallAppButton from '../../components/ui/InstallAppButton'
import { loadDraft } from '../../lib/attendanceDraft'

function dateLabel(value) {
  return new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

export default function HomePage() {
  const profile = useAuthStore(state => state.profile)
  const { students, fetchStudents } = useStudentsStore()
  const { sessions, records, subjects, currentSession, fetchSessions, fetchRecords, fetchSubjects } = useAttendanceStore()
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    const load = async () => {
      try {
        await Promise.all([fetchStudents(), fetchSubjects(), fetchSessions()])
        await fetchRecords()
      } finally {
        if (active) setLoading(false)
      }
    }
    load()
    return () => { active = false }
  }, [fetchStudents, fetchSubjects, fetchSessions, fetchRecords])

  const completed = sessions.filter(session => session.completed)
  const latest = completed[0]
  const absentCounts = new Map()
  for (const record of records) {
    if (record.status === 'absent') absentCounts.set(record.session_id, (absentCounts.get(record.session_id) || 0) + 1)
  }
  const absent = latest ? absentCounts.get(latest.id) || 0 : null
  const present = latest ? Math.max(0, latest.total_students - absent) : null
  const rate = latest?.total_students > 0 ? Math.round(present / latest.total_students * 100) : null
  const steps = [
    { title: 'Add your class details', description: 'Your name, batch and section', done: Boolean(profile), to: '/settings' },
    { title: 'Import your students', description: 'Upload CSV or paste a roll list', done: students.length > 0, to: '/students' },
    { title: 'Add your subjects', description: 'Set up the classes you represent', done: subjects.length > 0, to: '/classes' },
    { title: 'Take your first attendance', description: 'Mark, review and save a session', done: completed.length > 0, to: '/classes' },
  ]
  const progress = steps.filter(step => step.done).length
  const nextStep = steps.find(step => !step.done)
  const stats = [
    { label: 'Students in class', value: students.length, icon: Users, color: 'text-dark' },
    { label: 'Last session · present', value: present ?? '—', icon: CheckCircle2, color: 'text-status-success' },
    { label: 'Last session · absent', value: absent ?? '—', icon: UserRoundX, color: 'text-status-error' },
    { label: 'Last session · attendance', value: rate === null ? '—' : `${rate}%`, icon: TrendingUp, color: 'text-primary' },
  ]

  return (
    <div className="app-shell">
      <a href="#dashboard-main" className="skip-link">Skip to dashboard</a>
      <header className="page-wrap pt-6 pb-5 flex flex-wrap items-center justify-between gap-3 lg:hidden">
        <Link to="/" className="flex items-center gap-2 font-heading text-xl font-semibold"><span className="landing-logo"><CheckCircle2 size={24} /></span>SmartCR</Link>
        <div className="flex items-center gap-2"><InstallAppButton className="text-sm px-3" /><Link to="/settings" aria-label="Settings" className="grid h-11 w-11 place-items-center rounded-xl border border-border bg-surface-card"><Settings size={20} /></Link></div>
      </header>
      <main id="dashboard-main" className="page-wrap lg:pt-10 space-y-7" aria-busy={loading}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div><p className="subtle-label mb-2">CLASSROOM OVERVIEW</p><h1 className="text-[30px] sm:text-[36px] font-semibold leading-tight tracking-tight break-words">Hello, {profile?.cr_name?.split(' ')[0] || 'CR'} <span aria-hidden="true">👋</span></h1><p className="text-dark-60 mt-2">{profile ? `${profile.batch} ${profile.dept_code} · Section ${profile.section}` : 'Let’s get your class ready for its next roll call.'}</p></div>
          <Link to="/classes" className="landing-cta self-start sm:self-center"><ScanLine size={19} />Take attendance</Link>
        </div>

        {loading ? <div role="status" className="premium-card p-6 text-dark-60">Loading your class overview…</div> : <>
          {currentSession && !currentSession.completed && <section className="premium-card p-5 flex flex-wrap items-center justify-between gap-4 border-primary"><div className="flex items-center gap-3"><RotateCcw size={22} className="text-primary shrink-0" /><div><h2 className="text-lg font-semibold">You have an unfinished session</h2><p className="text-sm text-dark-60 mt-1">{subjects.find(subject => subject.id === currentSession.subject_id)?.name || 'Attendance'} · Pick up where you left off.</p></div></div><Link className="landing-signin text-primary" to={`/${loadDraft(currentSession.id)?.mode === 'quick' ? 'quick' : 'take'}/${currentSession.subject_id}`}>Resume session <ArrowRight size={18} /></Link></section>}

          {progress < steps.length && <section className="premium-card p-5 sm:p-6" aria-labelledby="setup-title">
            <div className="flex flex-wrap justify-between items-start gap-3"><div><p className="subtle-label mb-2">A GOOD START</p><h2 id="setup-title" className="text-2xl font-semibold">Your class, ready in four steps.</h2><p className="text-sm text-dark-60 mt-2">Start with {nextStep.title.toLowerCase()}. We’ll keep track of your progress.</p></div><span className="setup-count">{progress} of 4 complete</span></div>
            <div className="h-1.5 rounded-full bg-surface-muted mt-5 overflow-hidden" role="progressbar" aria-label="Class setup" aria-valuemin={0} aria-valuemax={4} aria-valuenow={progress}><div className="h-full bg-primary rounded-full" style={{width: `${progress / 4 * 100}%`}} /></div>
            <ol className="grid sm:grid-cols-2 xl:grid-cols-4 gap-3 mt-5">{steps.map((step, index) => <li key={step.title}><Link to={step.to} className={`setup-step ${step === nextStep ? 'setup-step-next' : ''}`}><span className={`shrink-0 mt-0.5 ${step.done ? 'text-status-success' : 'text-dark-60'}`}>{step.done ? <CheckCircle2 size={20} aria-label="Complete" /> : <Circle size={20} aria-label={`Step ${index + 1}`} />}</span><div className="min-w-0"><h3 className="font-sans text-sm font-semibold">{step.title}</h3><p className="text-xs text-dark-60 mt-1">{step.description}</p></div></Link></li>)}</ol>
          </section>}

          <section aria-label="Attendance overview" className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">{stats.map(({label, value, icon: Icon, color}) => <div key={label} className="premium-card p-4 sm:p-5"><div className="flex items-start justify-between gap-2"><p className="text-xs sm:text-sm text-dark-60 font-medium">{label}</p><Icon size={19} className={`${color} shrink-0`} aria-hidden="true" /></div><p className={`mt-4 text-[30px] sm:text-[36px] font-semibold tabular-nums leading-none ${color}`}>{value}</p></div>)}</section>

          <div className="grid xl:grid-cols-[1.2fr_1fr] gap-6">
            <section className="premium-card p-5 sm:p-6" aria-labelledby="recent-title"><div className="flex items-center justify-between gap-3 mb-2"><h2 id="recent-title" className="text-xl font-semibold">Recent sessions</h2><Link to="/history" className="landing-signin text-sm text-primary">All reports <ArrowRight size={16} /></Link></div>
              {completed.length ? <div className="divide-y divide-border">{completed.slice(0,4).map(session => <Link key={session.id} to={`/history/${session.id}`} className="flex items-center gap-3 py-4 group"><span className="icon-tile h-11 w-11 shrink-0"><Clock3 size={20} /></span><div className="min-w-0 flex-1"><h3 className="font-sans font-semibold break-words group-hover:text-primary">{subjects.find(subject => subject.id === session.subject_id)?.name || 'Subject'}</h3><p className="text-sm text-dark-60 mt-1">{dateLabel(session.date)} · {Math.max(0, session.total_students - (absentCounts.get(session.id) || 0))}/{session.total_students} present</p></div><ArrowRight size={18} className="text-dark-60 shrink-0" /></Link>)}</div> : <div className="dashboard-empty"><Clock3 size={28} className="text-dark-60 mb-4" /><h3 className="text-lg font-semibold">Your first report starts here</h3><p>Complete an attendance session and it will appear here, ready to review or share.</p><Link to="/classes" className="landing-signin text-primary">Choose a subject <ArrowRight size={16} /></Link></div>}
            </section>
            <section className="premium-card p-5 sm:p-6" aria-labelledby="subjects-title"><div className="flex items-center justify-between gap-3 mb-2"><h2 id="subjects-title" className="text-xl font-semibold">Your subjects</h2><Link to="/classes" className="landing-signin text-sm text-primary">Manage <ArrowRight size={16} /></Link></div>
              {subjects.length ? <div className="divide-y divide-border">{subjects.slice(0,4).map(subject => {
                const subjectSessions = completed.filter(session => session.subject_id === subject.id)
                const total = subjectSessions.reduce((sum, session) => sum + session.total_students, 0)
                const missing = subjectSessions.reduce((sum, session) => sum + (absentCounts.get(session.id) || 0), 0)
                const percentage = total > 0 ? Math.round(Math.max(0, total - missing) / total * 100) : null
                return <Link key={subject.id} to={`/stats/${subject.id}`} className="block py-4 group"><div className="flex items-start justify-between gap-4"><div className="min-w-0"><h3 className="font-sans font-semibold break-words group-hover:text-primary">{subject.name}</h3><p className="text-sm text-dark-60 mt-1">{subjectSessions.length} completed {subjectSessions.length === 1 ? 'session' : 'sessions'}</p></div><span className="font-semibold text-primary tabular-nums shrink-0">{percentage === null ? '—' : `${percentage}%`}</span></div><div className="h-1.5 bg-surface-muted rounded-full mt-3 overflow-hidden"><div className="h-full bg-primary rounded-full" style={{width: `${percentage || 0}%`}} /></div></Link>
              })}<p className="text-xs text-dark-60 mt-4">Percentages show class presence across completed sessions.</p></div> : <div className="dashboard-empty"><BookOpen size={28} className="text-dark-60 mb-4" /><h3 className="text-lg font-semibold">Give each subject its own record</h3><p>Add your subjects to keep attendance and reports organised.</p><Link to="/classes" className="landing-signin text-primary">Add your first subject <ArrowRight size={16} /></Link></div>}
            </section>
          </div>
          <Link to="/low-attendance" className="premium-card p-5 flex items-center gap-4 hover:border-primary"><span className="icon-tile h-11 w-11 shrink-0"><AlertTriangle size={22} /></span><div className="min-w-0 flex-1"><h2 className="text-lg font-semibold">Catch low attendance early</h2><p className="text-sm text-dark-60 mt-1">See students below 75% and check their subject records.</p></div><ArrowRight size={20} className="shrink-0 text-dark-60" /></Link>
        </>}
      </main>
      <BottomNav />
    </div>
  )
}
