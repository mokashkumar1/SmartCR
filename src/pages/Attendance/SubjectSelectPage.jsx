import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAttendanceStore } from '../../store/attendanceStore'
import { useStudentsStore } from '../../store/studentsStore'
import { useAuthStore } from '../../store/authStore'
import { Plus, AlertCircle, Zap, RotateCcw, BookOpen, Search, MoreVertical, Trash2 } from 'lucide-react'
import BottomNav from '../../components/layout/BottomNav'
import PageHeader from '../../components/layout/PageHeader'
import Button from '../../components/ui/Button'
import EmptyState from '../../components/ui/EmptyState'
import { showToast } from '../../components/ui/Toast'
import { loadDraft } from '../../lib/attendanceDraft'

export default function SubjectSelectPage() {
  const navigate = useNavigate()
  const { profile } = useAuthStore()
  const { subjects, fetchSubjects, addSubject, deleteSubject, currentSession, clearCurrentSession, deleteSession } = useAttendanceStore()
  const { students, fetchStudents } = useStudentsStore()
  
  const [newSubject, setNewSubject] = useState('')
  const [showAdd, setShowAdd] = useState(false)
  const [loading, setLoading] = useState(false)
  const [showResume, setShowResume] = useState(false)
  const [search, setSearch] = useState('')
  const [openMenuId, setOpenMenuId] = useState(null)

  useEffect(() => {
    fetchSubjects()
    fetchStudents()
  }, [fetchSubjects, fetchStudents])

  useEffect(() => {
    if (currentSession && !currentSession.completed) {
      setShowResume(true)
    } else {
      setShowResume(false)
    }
  }, [currentSession])

  const handleAddSubject = async (e) => {
    e.preventDefault()
    if (!newSubject.trim()) return
    setLoading(true)
    try {
      await addSubject(newSubject.trim())
      setNewSubject('')
      setShowAdd(false)
      showToast('Subject added')
    } catch (err) {
      showToast(err.message || 'Failed to add subject', 'error')
    } finally {
      setLoading(false)
    }
  }

  const handleSelectSubject = (subjectId, mode = 'take') => {
    if (students.length === 0) {
      showToast('Add students first!', 'error')
      navigate('/students')
      return
    }
    if (mode === 'quick') {
      navigate(`/quick/${subjectId}`)
    } else {
      navigate(`/take/${subjectId}`)
    }
  }

  const handleResume = () => {
    if (!currentSession) return
    navigate(`/${loadDraft(currentSession.id)?.mode === 'quick' ? 'quick' : 'take'}/${currentSession.subject_id}`)
  }

  const handleDiscard = async () => {
    if (!currentSession) return
    try {
      await deleteSession(currentSession.id)
      clearCurrentSession()
      setShowResume(false)
      showToast('Unfinished session discarded')
    } catch (err) {
      showToast(err.message || 'Could not discard session', 'error')
    }
  }

  const handleDeleteSubject = async (subject) => {
    const confirmed = window.confirm(
      `Delete "${subject.name}"?\n\nThis will also permanently delete its attendance history.`
    )
    if (!confirmed) return

    try {
      await deleteSubject(subject.id)
      setOpenMenuId(null)
      showToast('Class deleted')
    } catch (err) {
      showToast(err.message || 'Failed to delete class', 'error')
    }
  }

  const filteredSubjects = subjects.filter((subject) =>
    subject.name.toLowerCase().includes(search.trim().toLowerCase())
  )

  return (
    <div className="app-shell transition-colors duration-200">
      <PageHeader title="Classes" showBack={false} actions={!showAdd && (
          <button 
            onClick={() => setShowAdd(true)}
            className="min-h-11 text-[15px] font-semibold text-primary flex items-center bg-primary-light border border-primary/20 px-4 py-2.5 rounded-xl hover:border-primary transition-fast"
          >
            <Plus size={18} className="mr-1" /> Add
          </button>
        )} />
      <div className="page-wrap mt-5 mb-5"><div className="relative"><Search size={19} className="absolute left-4 top-1/2 -translate-y-1/2 text-dark-60"/><input value={search} onChange={(event) => setSearch(event.target.value)} className="input-premium h-12 pl-12 pr-4" placeholder="Search classes" aria-label="Search classes"/></div></div>

      <div className="page-wrap">
      {showResume && currentSession && (
        <div className="mb-6 p-4 bg-status-warning-light border border-status-warning/20 rounded-lg shadow-card">
          <div className="flex items-start gap-3">
            <RotateCcw size={18} className="text-status-warning mt-0.5 shrink-0" />
            <div className="flex-1">
              <p className="text-sm text-status-warning font-bold">Resume session?</p>
              <p className="text-sm text-status-warning mt-1">
                You have an unfinished attendance session.
              </p>
              <div className="flex gap-2 mt-3">
                <Button size="sm" variant="neutral" className="flex-1 bg-status-warning-light text-status-warning border border-status-warning hover:bg-surface-muted" onClick={handleResume}>Resume</Button>
                <Button size="sm" variant="ghost" className="text-status-warning hover:bg-status-warning/20 border-none" onClick={handleDiscard}>Discard</Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {students.length === 0 && (
        <div className="mb-6 p-4 bg-status-error-light border border-status-error/20 rounded-lg flex items-start gap-3 shadow-card">
          <AlertCircle size={18} className="text-status-error mt-0.5 shrink-0" />
          <div><p className="text-sm text-status-error font-medium">Add your class list before taking attendance.</p><button onClick={() => navigate('/students')} className="min-h-11 text-sm font-semibold text-status-error underline underline-offset-4">Go to students</button></div>
        </div>
      )}

      </div>

      {showAdd && (
        <form onSubmit={handleAddSubject} className="page-wrap mt-4 mb-6 scroll-mt-32">
          <input
            type="text"
            value={newSubject}
            onChange={(e) => setNewSubject(e.target.value)}
            placeholder="Class Name (e.g. Data Structures)"
            aria-label="Subject name"
            className="input-premium h-12 px-4 mb-3"
          />
          <div className="flex gap-2">
            <Button type="submit" disabled={loading} className="flex-1 rounded-md">Save</Button>
            <Button type="button" variant="neutral" onClick={() => setShowAdd(false)} className="flex-1 rounded-md">Cancel</Button>
          </div>
        </form>
      )}

      <div className="page-wrap space-y-4">
        {filteredSubjects.length === 0 ? (
          <EmptyState title={search ? 'No classes found' : 'One subject, one clear record'} subtitle={search ? 'Try a different search.' : 'Add a subject such as Mathematics. Each subject gets its own attendance history and reports.'} actionLabel={search ? 'Clear search' : 'Add your first subject'} onAction={search ? () => setSearch('') : () => setShowAdd(true)} />
        ) : (
          filteredSubjects.map((subj) => (
            <div key={subj.id} className="premium-card overflow-hidden">
              <div className="p-5 flex items-center justify-between border-b border-border">
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div className="bg-primary-light p-3 rounded-xl shrink-0">
                    <BookOpen size={22} className="text-primary" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-lg font-bold text-dark block break-words">{subj.name}</span>
                    <span className="text-sm font-medium text-dark-60 block mt-0.5">{profile ? `${profile.batch} · Section ${profile.section}` : `${students.length} students in your class`}</span>
                  </div>
                </div>
                <div className="relative shrink-0 ml-2">
                  <button
                    type="button"
                    aria-label={`More options for ${subj.name}`}
                    aria-expanded={openMenuId === subj.id}
                    onClick={() => setOpenMenuId(openMenuId === subj.id ? null : subj.id)}
                    className="grid place-items-center min-h-11 min-w-11 p-2 rounded-lg bg-surface-muted text-dark-60 hover:text-dark transition-fast"
                  >
                    <MoreVertical size={18}/>
                  </button>
                  {openMenuId === subj.id && (
                    <div className="absolute right-0 top-11 z-20 w-48 premium-card p-1.5 shadow-modal">
                      <button
                        type="button"
                        onClick={() => handleDeleteSubject(subj)}
                        className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-semibold text-status-error hover:bg-status-error-light transition-fast"
                      >
                        <Trash2 size={17} />
                        Delete class
                      </button>
                    </div>
                  )}
                </div>
              </div>
              <div className="px-5 py-4 bg-surface-muted/60 flex flex-wrap gap-3">
                <Button
                  size="md"
                  variant="primary"
                  className="flex-1"
                  onClick={() => handleSelectSubject(subj.id, 'take')}
                >
                  Take Attendance
                </Button>
                <Button
                  size="md"
                  variant="neutral"
                  className="flex-1"
                  onClick={() => handleSelectSubject(subj.id, 'quick')}
                >
                  <Zap size={16} className="mr-1.5" /> Quick Mark
                </Button>
              </div>
            </div>
          ))
        )}
      </div>

      <BottomNav />
    </div>
  )
}
