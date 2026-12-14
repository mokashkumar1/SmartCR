import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Home, BookOpen, Users, BarChart3, AlertTriangle, Settings, CheckCircle2, LogOut, Sun, Moon } from 'lucide-react'
import { useAuthStore } from '../../store/authStore'
import { useThemeStore } from '../../store/themeStore'
import InstallAppButton from '../ui/InstallAppButton'
import { navigationSection } from '../../lib/navigation'
import { showToast } from '../ui/Toast'

const links = [
  ['/', 'Overview', Home], ['/classes', 'Classes', BookOpen], ['/students', 'Students', Users],
  ['/history', 'Reports', BarChart3], ['/low-attendance', 'Low attendance', AlertTriangle], ['/settings', 'Settings', Settings],
]

export default function Sidebar() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const section = navigationSection(pathname)
  const profile = useAuthStore(state => state.profile)
  const signOut = useAuthStore(state => state.signOut)
  const [signingOut, setSigningOut] = useState(false)
  const { theme, toggleTheme } = useThemeStore()
  const handleSignOut = async () => {
    if (signingOut) return
    setSigningOut(true)
    try {
      await signOut()
      navigate('/login', {replace: true})
    } catch {
      showToast('Couldn’t sign out. Please try again.', 'error')
    } finally {
      setSigningOut(false)
    }
  }
  return (
    <aside className="desktop-sidebar">
      <Link to="/" className="flex items-center gap-3 text-[24px] font-heading font-semibold tracking-tight"><span className="landing-logo"><CheckCircle2 size={25} /></span>SmartCR</Link>
      <div className="mt-9 mb-7 rounded-xl border border-border bg-surface-muted p-4">
        <p className="text-xs uppercase tracking-widest text-dark-60 mb-2">Your classroom</p>
        <p className="font-semibold break-words">{profile ? `${profile.batch} ${profile.dept_code}` : 'Welcome to SmartCR'}</p>
        <p className="text-sm text-dark-60 mt-1">{profile ? `Section ${profile.section} · ${profile.cr_name}` : 'A little less admin. More class time.'}</p>
      </div>
      <nav aria-label="Desktop navigation" className="space-y-1">
        {links.map(([to, label, Icon]) => <Link key={to} to={to} aria-current={section === to ? (pathname === to ? 'page' : 'location') : undefined} className={`sidebar-link ${section === to ? 'sidebar-link-active' : ''}`}><Icon size={20} aria-hidden="true" />{label}</Link>)}
      </nav>
      <div className="mt-auto pt-7 space-y-3">
        <InstallAppButton className="w-full text-sm" />
        <button onClick={toggleTheme} className="sidebar-link w-full" aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}>{theme === 'dark' ? <Sun size={20} /> : <Moon size={20} />}{theme === 'dark' ? 'Light appearance' : 'Dark appearance'}</button>
        <button type="button" onClick={handleSignOut} disabled={signingOut} className="sidebar-link w-full text-sm text-status-error disabled:opacity-50 disabled:cursor-not-allowed"><LogOut size={20} aria-hidden="true" />{signingOut ? 'Signing out…' : 'Sign out'}</button>
      </div>
    </aside>
  )
}
