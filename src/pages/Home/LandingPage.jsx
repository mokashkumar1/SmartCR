import { Link } from 'react-router-dom'
import { ArrowRight, Check, CheckCircle2, ClipboardCheck, FileDown, Users, TrendingUp } from 'lucide-react'
import InstallAppButton from '../../components/ui/InstallAppButton'

const features = [
  { icon: Users, title: 'One class list. Ready every time.', text: 'Import students from CSV or pasted text, then keep your subjects and roll numbers together.' },
  { icon: ClipboardCheck, title: 'Mark absences. Finish the roll call.', text: 'Select the students who are absent. Completing the session marks everyone else present.' },
  { icon: TrendingUp, title: 'See who needs a heads-up.', text: 'Check attendance by subject and find students below the attendance threshold.' },
  { icon: FileDown, title: 'A report you can actually share.', text: 'Turn attendance into a PDF, image, CSV or text summary without rebuilding a spreadsheet.' },
]

export default function LandingPage() {
  return (
    <div className="landing-page">
      <a href="#main" className="skip-link">Skip to content</a>
      <header className="landing-wrap flex items-center justify-between gap-4 py-5">
        <Link to="/" aria-label="SmartCR home" className="flex items-center gap-2.5 font-bold text-[20px] tracking-tight">
          <span className="landing-logo"><CheckCircle2 size={24} aria-hidden="true" /></span> SmartCR
        </Link>
        <nav aria-label="Website navigation" className="flex items-center gap-5 sm:gap-7">
          <a href="#how-it-works" className="hidden sm:block text-dark-60 hover:text-dark">How it works</a>
          <Link to="/login" className="landing-signin">Sign in <ArrowRight size={16} aria-hidden="true" /></Link>
        </nav>
      </header>

      <main id="main">
        <section className="landing-wrap landing-hero">
          <div>
            <p className="landing-eyebrow"><span /> BUILT FOR CLASS REPRESENTATIVES</p>
            <h1>Less roll call.<br /><span className="text-primary">More class time.</span></h1>
            <p className="landing-intro">Being the CR is already a full-time responsibility. Attendance shouldn’t be another spreadsheet to chase.</p>
            <p className="landing-description">SmartCR brings your class list, attendance and reports into one place. Mark who’s absent, keep track of every subject, and share the results.</p>
            <div className="flex flex-wrap items-center gap-3 mt-7">
              <Link to="/login?mode=signup" className="landing-cta">Set up your class <ArrowRight size={18} aria-hidden="true" /></Link>
              <InstallAppButton />
            </div>
            <p className="text-sm text-dark-60 mt-4">Use it in your browser or install it on your phone or computer.</p>
          </div>

          <div className="landing-preview" aria-label="Illustrative attendance preview with sample data">
            <div className="flex items-center justify-between gap-3 border-b border-border pb-5">
              <div><p className="text-xs uppercase tracking-widest text-dark-60 mb-2">YOUR CLASS, AT A GLANCE</p><h2 className="text-xl font-bold">Attendance, sorted.</h2></div>
              <span className="landing-sample">Sample</span>
            </div>
            <div className="grid grid-cols-3 gap-3 my-5">
              {[['Students', '40'], ['Present', '37'], ['Absent', '3']].map(([label, count]) => (
                <div key={label} className="rounded-xl bg-surface-muted p-3 sm:p-4"><p className="text-sm text-dark-60 mb-2">{label}</p><p className={`text-[28px] font-bold ${label === 'Absent' ? 'text-primary' : 'text-dark'}`}>{count}</p></div>
              ))}
            </div>
            <div className="flex items-center justify-between mb-3"><h3 className="font-semibold">Today’s subjects</h3><span className="text-xs text-dark-60">2 sessions</span></div>
            {['Computer Science', 'Mathematics'].map((subject, index) => (
              <div key={subject} className="flex items-center gap-3 py-4 border-b border-border">
                <span className="icon-tile w-10 h-10 shrink-0"><ClipboardCheck size={20} /></span>
                <div className="flex-1"><p className="font-semibold">{subject}</p><p className="text-sm text-dark-60 mt-1">{index === 0 ? '37 of 40 present' : '38 of 40 present'}</p></div>
                <CheckCircle2 size={20} className="text-status-success" aria-label="Completed" />
              </div>
            ))}
            <div className="landing-preview-note"><Check size={18} className="text-status-success shrink-0" /> Mark the absences. We’ll count the rest.</div>
          </div>
        </section>

        <section className="landing-wrap pb-16 sm:pb-24" aria-labelledby="why-title">
          <div className="landing-section-heading"><p className="landing-eyebrow">WHY SMARTCR EXISTS</p><h2 id="why-title">Your job is to represent the class.<br />Let the app handle the records.</h2><p>No scattered roll lists, repeated counting or last-minute report formatting. Just a clear record of who was there.</p></div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-8">
            {features.map(({ icon: Icon, title, text }) => <article key={title} className="premium-card p-6"><span className="icon-tile w-11 h-11 mb-5"><Icon size={22} aria-hidden="true" /></span><h3 className="text-lg font-semibold mb-3">{title}</h3><p className="text-dark-60 leading-relaxed">{text}</p></article>)}
          </div>
        </section>

        <section id="how-it-works" className="landing-workflow" aria-labelledby="workflow-title">
          <div className="landing-wrap py-12 sm:py-16">
            <div className="landing-section-heading"><p className="landing-eyebrow">FROM ROLL LIST TO REPORT</p><h2 id="workflow-title">Three steps. One less thing to manage.</h2></div>
            <ol className="grid md:grid-cols-3 gap-8 mt-9">
              {[
                ['Set up your class', 'Create an account, add your class details, then import students and add subjects.'],
                ['Take attendance', 'Choose a subject, mark absences, review your selections and complete the session.'],
                ['Track and share', 'Review session history, check subject percentages and export a report when you need it.'],
              ].map(([title, text], index) => <li key={title}><span className="text-primary text-sm font-bold">0{index + 1}</span><h3 className="text-xl font-semibold mt-3 mb-3">{title}</h3><p className="text-dark-60 leading-relaxed">{text}</p></li>)}
            </ol>
          </div>
        </section>

        <section className="landing-wrap py-14 sm:py-20 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div><h2 className="text-[28px] font-bold tracking-tight">Ready for the next roll call?</h2><p className="text-dark-60 mt-3">Set up once. Keep every class a little more organised.</p></div>
          <Link to="/login?mode=signup" className="landing-cta self-start shrink-0">Get started <ArrowRight size={18} aria-hidden="true" /></Link>
        </section>
      </main>
      <footer className="landing-wrap border-t border-border py-6 flex flex-wrap justify-between gap-3 text-sm text-dark-60"><p>SmartCR · Made for the CR behind every class.</p><Link to="/login" className="hover:text-dark">Already have an account? Sign in</Link></footer>
    </div>
  )
}
