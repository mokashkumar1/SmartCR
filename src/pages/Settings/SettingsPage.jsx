import { useState } from 'react'
import { useAuthStore } from '../../store/authStore'
import { useStudentsStore } from '../../store/studentsStore'
import { useAttendanceStore } from '../../store/attendanceStore'
import { useThemeStore } from '../../store/themeStore'
import BottomNav from '../../components/layout/BottomNav'
import PageHeader from '../../components/layout/PageHeader'
import Button from '../../components/ui/Button'
import { showToast } from '../../components/ui/Toast'
import { LogOut, Download, Upload, Trash2, Save, Sun, Moon, ChevronDown } from 'lucide-react'
import { supabase } from '../../lib/supabase'

export default function SettingsPage() {
  const { profile, updateProfile, signOut } = useAuthStore()
  const { students } = useStudentsStore()
  const { subjects, sessions, records } = useAttendanceStore()
  const { theme, toggleTheme } = useThemeStore()

  const [crName, setCrName] = useState(profile?.cr_name || '')
  const [batch, setBatch] = useState(profile?.batch || '')
  const [deptCode, setDeptCode] = useState(profile?.dept_code || '')
  const [section, setSection] = useState(profile?.section || '')
  const [saving, setSaving] = useState(false)
  const assertSuccess = (result, action) => {
    if (result?.error) throw new Error(`${action}: ${result.error.message}`)
  }

  const handleSaveProfile = async (e) => {
    e.preventDefault()
    if (!crName.trim() || !batch.trim() || !deptCode.trim() || !section.trim()) {
      showToast('Fill all fields', 'error')
      return
    }
    setSaving(true)
    try {
      await updateProfile({
        cr_name: crName.trim(),
        batch: batch.trim(),
        dept_code: deptCode.trim(),
        section: section.trim(),
      })
      showToast('Profile updated')
    } catch (err) {
      showToast(err.message || 'Update failed', 'error')
    } finally {
      setSaving(false)
    }
  }

  const handleExport = () => {
    const data = {
      profile,
      students,
      subjects,
      sessions,
      records,
      exported_at: new Date().toISOString(),
    }
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `cr-attendance-backup-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
    showToast('Backup downloaded')
  }

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return

    const reader = new FileReader()
    reader.onload = async (event) => {
      try {
        const text = event.target.result
        const data = JSON.parse(text)
        if (!data.profile && !data.students) throw new Error('Invalid backup file')
        
        setSaving(true)
        showToast('Restoring backup, please wait...')

        // Execute upserts to Supabase tables
        if (!Array.isArray(data.students) || !Array.isArray(data.subjects) || !Array.isArray(data.sessions) || !Array.isArray(data.records)) {
          throw new Error('Backup file is incomplete or uses an unsupported format')
        }
        if (data.profile) assertSuccess(await supabase.from('profiles').upsert(data.profile), 'Profile restore failed')
        if (data.students.length) assertSuccess(await supabase.from('students').upsert(data.students), 'Student restore failed')
        if (data.subjects.length) assertSuccess(await supabase.from('subjects').upsert(data.subjects), 'Class restore failed')
        if (data.sessions.length) assertSuccess(await supabase.from('sessions').upsert(data.sessions), 'Session restore failed')
        if (data.records.length) assertSuccess(await supabase.from('attendance_records').upsert(data.records), 'Attendance restore failed')

        // Refresh all local stores to reflect restored data
        if (data.profile?.id) await useAuthStore.getState().fetchProfile(data.profile.id)
        await useStudentsStore.getState().fetchStudents()
        await useAttendanceStore.getState().fetchSubjects()
        await useAttendanceStore.getState().fetchSessions()
        await useAttendanceStore.getState().fetchRecords()

        showToast('Backup restored successfully!')
      } catch (err) {
        showToast(err.message || 'Restore failed', 'error')
      } finally {
        setSaving(false)
      }
    }
    reader.readAsText(file)
    e.target.value = null // Reset input so same file can be selected again
  }

  const handleStartNewSemester = async () => {
    if (!confirm('Start New Semester?\n\nThis will permanently delete all Subjects, Sessions, and Attendance records. Your Students list and Profile will be kept safe.\n\nAre you sure you want to continue?')) return
    setSaving(true)
    try {
      const user = useAuthStore.getState().user
      const sessionIds = useAttendanceStore.getState().sessions.map(s => s.id)
      
      showToast('Clearing semester data...')
      
      if (sessionIds.length > 0) {
        assertSuccess(await supabase.from('attendance_records').delete().in('session_id', sessionIds), 'Attendance cleanup failed')
      }
      assertSuccess(await supabase.from('sessions').delete().eq('user_id', user.id), 'Session cleanup failed')
      assertSuccess(await supabase.from('subjects').delete().eq('user_id', user.id), 'Class cleanup failed')

      await useAttendanceStore.getState().fetchSubjects()
      await useAttendanceStore.getState().fetchSessions()
      await useAttendanceStore.getState().fetchRecords()

      showToast('New semester started successfully!', 'success')
    } catch (err) {
      showToast(err.message || 'Failed to clear data', 'error')
    } finally {
      setSaving(false)
    }
  }

  const handleFactoryReset = async () => {
    if (!confirm('FACTORY RESET\n\nWARNING: This will delete absolutely EVERYTHING including your Students and Profile. This action is irreversible.\n\nAre you 100% sure?')) return
    if (!confirm('Final warning: All data will be wiped. Continue?')) return
    
    setSaving(true)
    try {
      const user = useAuthStore.getState().user
      const sessionIds = useAttendanceStore.getState().sessions.map(s => s.id)
      
      showToast('Wiping all data...')
      
      if (sessionIds.length > 0) {
        assertSuccess(await supabase.from('attendance_records').delete().in('session_id', sessionIds), 'Attendance cleanup failed')
      }
      assertSuccess(await supabase.from('sessions').delete().eq('user_id', user.id), 'Session cleanup failed')
      assertSuccess(await supabase.from('subjects').delete().eq('user_id', user.id), 'Class cleanup failed')
      assertSuccess(await supabase.from('students').delete().eq('user_id', user.id), 'Student cleanup failed')
      assertSuccess(await supabase.from('profiles').delete().eq('id', user.id), 'Profile cleanup failed')

      useStudentsStore.getState().clearStudents()
      useAuthStore.setState({ profile: null })
      await useAttendanceStore.getState().fetchSubjects()
      await useAttendanceStore.getState().fetchSessions()
      await useAttendanceStore.getState().fetchRecords()

      showToast('All data has been wiped.', 'success')
    } catch (err) {
      showToast(err.message || 'Failed to wipe data', 'error')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="app-shell">
      <PageHeader title="Settings" backTo="/" />
      <main className="page-wrap py-6">
        <div className="grid lg:grid-cols-[1.2fr_1fr] gap-6 items-start">
          <section className="premium-card p-5 sm:p-6" aria-labelledby="profile-title">
            <h2 id="profile-title" className="text-xl font-semibold">Your class profile</h2>
            <p className="text-sm text-dark-60 mt-2 mb-6">These details appear on your attendance reports.</p>
            <form onSubmit={handleSaveProfile} className="space-y-5">
              <div><label htmlFor="cr-name" className="block text-sm font-medium mb-2">Your name</label><input id="cr-name" value={crName} onChange={event => setCrName(event.target.value)} className="input-premium h-12 px-4" placeholder="Your full name" required disabled={saving} /></div>
              <div className="grid sm:grid-cols-3 gap-4">
                <div><label htmlFor="batch" className="block text-sm font-medium mb-2">Batch</label><input id="batch" value={batch} onChange={event => setBatch(event.target.value)} className="input-premium h-12 px-4" placeholder="e.g. 2026" required disabled={saving} /></div>
                <div><label htmlFor="department" className="block text-sm font-medium mb-2">Department</label><input id="department" value={deptCode} onChange={event => setDeptCode(event.target.value)} className="input-premium h-12 px-4" placeholder="e.g. CS" required disabled={saving} /></div>
                <div><label htmlFor="section" className="block text-sm font-medium mb-2">Section</label><input id="section" value={section} onChange={event => setSection(event.target.value)} className="input-premium h-12 px-4" placeholder="e.g. A" required disabled={saving} /></div>
              </div>
              <Button type="submit" disabled={saving} className="gap-2"><Save size={17} />{saving ? 'Saving…' : 'Save profile'}</Button>
            </form>
          </section>
          <div className="space-y-6">
            <section className="premium-card p-5 sm:p-6"><h2 className="text-xl font-semibold mb-4">Appearance</h2><div className="flex items-center justify-between gap-4"><div><p className="font-medium">Dark mode</p><p className="text-sm text-dark-60 mt-1">Choose what’s comfortable for you.</p></div><button type="button" role="switch" aria-checked={theme === 'dark'} aria-label="Dark mode" onClick={toggleTheme} className="grid place-items-center shrink-0 w-14 h-11 rounded-xl"><span className={`relative block w-12 h-7 rounded-full border border-border ${theme === 'dark' ? 'bg-primary/20' : 'bg-surface-muted'}`}><span className={`absolute top-0.5 left-0.5 w-6 h-6 rounded-full grid place-items-center transition-transform ${theme === 'dark' ? 'translate-x-5 bg-primary text-primary-text' : 'bg-surface-card text-dark shadow-sm'}`}>{theme === 'dark' ? <Moon size={14} /> : <Sun size={14} />}</span></span></button></div></section>
            <section className="premium-card p-5 sm:p-6"><h2 className="text-xl font-semibold">Backup and restore</h2><p className="text-sm text-dark-60 mt-2 mb-4">Keep a downloadable copy of your class and attendance data.</p><div className="flex flex-wrap gap-3"><Button variant="neutral" onClick={handleExport} disabled={saving} className="gap-2"><Download size={17} />Download backup</Button><input type="file" accept=".json" className="hidden" id="json-upload" aria-label="JSON backup file" onChange={handleFileUpload} /><Button variant="neutral" onClick={() => document.getElementById('json-upload').click()} disabled={saving} className="gap-2"><Upload size={17} />Restore backup</Button></div><p className="text-xs text-dark-60 mt-3">Backup files use JSON format.</p></section>
            <section className="premium-card p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4"><div><h2 className="text-xl font-semibold">Account</h2><p className="text-sm text-dark-60 mt-1">Sign out on this device.</p></div><Button variant="neutral" onClick={signOut} disabled={saving} className="gap-2"><LogOut size={17} />Sign out</Button></section>
          </div>
        </div>
        <details className="premium-card p-5 sm:p-6 mt-6 group">
          <summary className="min-h-11 flex items-center justify-between gap-4 cursor-pointer text-status-error font-semibold"><span>Manage or delete class data</span><ChevronDown size={20} aria-hidden="true" className="shrink-0 transition-transform group-open:rotate-180" /></summary>
          <p className="text-sm text-dark-60 mt-3 mb-5">Download a backup before clearing records. Deleted data cannot be recovered from the app.</p>
          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4"><div><h3 className="font-sans font-semibold">Start a new semester</h3><p className="text-sm text-dark-60 mt-1">Clears subjects and attendance. Keeps students and your profile.</p></div><Button variant="neutral" disabled={saving} onClick={handleStartNewSemester} className="self-start shrink-0 text-status-error border-status-error gap-2"><Trash2 size={17} />Clear semester</Button></div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-border pt-5"><div><h3 className="font-sans font-semibold">Reset all class data</h3><p className="text-sm text-dark-60 mt-1">Deletes students, subjects, attendance and your class profile.</p></div><Button variant="neutral" disabled={saving} onClick={handleFactoryReset} className="self-start shrink-0 text-status-error border-status-error gap-2"><Trash2 size={17} />Reset all data</Button></div>
          </div>
        </details>
      </main>
      <BottomNav />
    </div>
  )
}
