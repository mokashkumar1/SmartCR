import { useEffect, useState, useRef } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useAttendanceStore } from '../../store/attendanceStore'
import { useStudentsStore } from '../../store/studentsStore'
import { useAuthStore } from '../../store/authStore'
import PageHeader from '../../components/layout/PageHeader'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import ListModeToggle from '../../components/ui/ListModeToggle'
import { CheckCircle, XCircle, Trash2, Share2, Copy, FileText, Image as ImageIcon, FileSpreadsheet } from 'lucide-react'
import { showToast } from '../../components/ui/Toast'
import { format } from 'date-fns'
import { buildWhatsAppReport, getAutoReportListMode, REPORT_LIST_MODES, shareReport } from '../../lib/shareUtils'

export default function SessionDetailPage() {
  const { sessionId } = useParams()
  const navigate = useNavigate()
  const { sessions, records, subjects, fetchSessions, fetchRecords, fetchSubjects, deleteSession } = useAttendanceStore()
  const { students, fetchStudents } = useStudentsStore()
  const { profile } = useAuthStore()

  const [shared, setShared] = useState(false)
  const [isExporting, setIsExporting] = useState(false)
  const [listMode, setListMode] = useState(null)
  const exportRef = useRef(null)

  useEffect(() => {
    setListMode(null)
    const loadSession = async () => {
      await Promise.all([fetchSessions(), fetchSubjects(), fetchStudents()])
      await fetchRecords(sessionId)
    }
    loadSession()
  }, [fetchSessions, fetchRecords, fetchSubjects, fetchStudents, sessionId])

  const session = sessions.find((s) => s.id === sessionId)
  const sessionRecords = records.filter((r) => r.session_id === sessionId)
  const subject = subjects.find((s) => s.id === session?.subject_id)

  const absentRecords = sessionRecords.filter((r) => r.status === 'absent')
  const totalStudents = session?.total_students ?? students.length

  const getStudent = (id) => students.find((s) => s.id === id)

  // Absentees for export
  const absentees = absentRecords
    .map((r) => getStudent(r.student_id))
    .filter(Boolean)
  const absentStudentIds = new Set(absentRecords.map((record) => record.student_id))
  const presentRecords = students
    .filter((student) => !absentStudentIds.has(student.id))
    .slice(0, totalStudents)
    .map((student) => ({ student_id: student.id, status: 'present' }))
  const presents = presentRecords
    .map((r) => getStudent(r.student_id))
    .filter(Boolean)
  const presentCount = Math.max(0, totalStudents - absentees.length)

  const autoListMode = getAutoReportListMode({ presentCount, absentCount: absentees.length })
  const effectiveListMode = listMode ?? autoListMode
  const isPresentsMode = effectiveListMode === REPORT_LIST_MODES.PRESENTS
  const reportList = isPresentsMode ? presents : absentees

  const subjectName = subject?.name || 'Subject'
  const classInfo = profile ? `${profile.batch}${profile.dept_code}-${profile.section}` : 'Class'

  const reportText = buildWhatsAppReport({
    classInfo,
    subjectName,
    date: session?.date || new Date(),
    absentees,
    presents,
    totalStudents,
    presentCount,
    crName: profile?.cr_name || 'CR',
    listMode: effectiveListMode,
  })

  const handleShare = async () => {
    const result = await shareReport(reportText)
    if (result.success) {
      setShared(true)
      showToast(result.method === 'share' ? 'Shared!' : 'Copied to clipboard!')
    } else if (!result.aborted) {
      showToast('Could not share', 'error')
    }
  }

  const handleExportCSV = () => {
    let csv = `Subject,"${subjectName}"\n`
    csv += `Date,"${format(new Date(session?.date || new Date()), 'EEEE, d MMMM yyyy')}"\n`
    csv += `Class,"${classInfo}"\n\n`
    csv += `Roll Number,Name,Status\n`
    
    const absentIds = new Set(absentRecords.map((record) => record.student_id))
    students.slice(0, totalStudents).forEach((student) => {
      const status = absentIds.has(student.id) ? 'absent' : 'present'
      csv += `"${student.roll_number}","${student.name}","${status}"\n`
    })
    
    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `Attendance_${subjectName.replace(/\s+/g, '_')}_${format(new Date(session?.date || new Date()), 'yyyy-MM-dd')}.csv`
    a.click()
    URL.revokeObjectURL(url)
    showToast('CSV downloaded!')
  }

  const handleExportImage = async () => {
    if (!exportRef.current || isExporting) return
    setIsExporting(true)
    showToast('Generating Image...')
    try {
      const { default: html2canvas } = await import('html2canvas')
      if (document.fonts && document.fonts.ready) await document.fonts.ready
      await new Promise(resolve => setTimeout(resolve, 500))
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))

      const canvas = await html2canvas(exportRef.current, { 
        backgroundColor: '#ffffff', 
        scale: 2, 
        useCORS: true 
      })
      const dataUrl = canvas.toDataURL('image/jpeg', 0.9)
      const a = document.createElement('a')
      a.href = dataUrl
      a.download = `Attendance_${subjectName.replace(/\s+/g, '_')}_${format(new Date(session?.date || new Date()), 'yyyy-MM-dd')}.jpg`
      a.click()
      showToast('Image downloaded successfully!')
    } catch (err) {
      console.error(err)
      showToast('Failed to save image', 'error')
    } finally {
      setIsExporting(false)
    }
  }

  const handleExportPDF = async () => {
    if (!exportRef.current || isExporting) return
    setIsExporting(true)
    showToast('Generating PDF...')
    try {
      const [{ default: html2canvas }, { default: jsPDF }] = await Promise.all([
        import('html2canvas'),
        import('jspdf'),
      ])
      if (document.fonts && document.fonts.ready) await document.fonts.ready
      await new Promise(resolve => setTimeout(resolve, 500))
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))

      const pages = exportRef.current.querySelectorAll('.export-page')
      const pdf = new jsPDF('p', 'mm', 'a4')
      
      for (let i = 0; i < pages.length; i++) {
        const pageEl = pages[i]
        const canvas = await html2canvas(pageEl, { 
          backgroundColor: '#ffffff',
          scale: 2, 
          useCORS: true 
        })
        const imgData = canvas.toDataURL('image/jpeg', 0.8)
        
        if (i > 0) pdf.addPage()
        pdf.addImage(imgData, 'JPEG', 0, 0, 210, 297)
      }
      
      pdf.save(`Attendance_${subjectName.replace(/\s+/g, '_')}_${format(new Date(session?.date || new Date()), 'yyyy-MM-dd')}.pdf`)
      showToast('PDF downloaded successfully!')
    } catch (err) {
      console.error(err)
      showToast('Failed to save PDF', 'error')
    } finally {
      setIsExporting(false)
    }
  }

  const handleDelete = async () => {
    if (!window.confirm('Delete this session permanently?')) return
    try {
      await deleteSession(sessionId)
      showToast('Session deleted')
      navigate('/history')
    } catch (err) {
      showToast(err.message || 'Delete failed', 'error')
    }
  }

  if (!session) {
    return (
      <div className="min-h-screen bg-surface-bg flex items-center justify-center text-dark-60">
        Loading...
      </div>
    )
  }

  // Calculate chunks for A4 pagination
  const ITEMS_PER_PAGE = 39 // 13 rows * 3 columns
  const reportChunks = []
  if (reportList.length === 0) {
    reportChunks.push([])
  } else {
    for (let i = 0; i < reportList.length; i += ITEMS_PER_PAGE) {
      reportChunks.push(reportList.slice(i, i + ITEMS_PER_PAGE))
    }
  }

  return (
    <div className="min-h-screen bg-surface-bg pb-8 overflow-x-hidden transition-colors duration-200">
      <PageHeader title="Session Report" backTo="/history" />

      <div className="page-wrap py-6 space-y-6">
        <div className="bg-surface-card border border-border rounded-lg p-5 shadow-card">
          <div className="text-sm font-semibold text-dark-60 mb-1">Date</div>
          <div className="text-lg font-bold text-dark">
            {format(new Date(session.date), 'EEEE, d MMMM yyyy')}
          </div>
          <div className="text-sm font-semibold text-dark-60 mt-2">
            Subject: <span className="text-dark">{subjectName}</span>
          </div>
          <div className="mt-4 flex items-center gap-3">
            <Badge variant="success">{presentRecords.length} Present</Badge>
            <Badge variant="danger">{absentRecords.length} Absent</Badge>
          </div>
        </div>

        {/* Export Options */}
        <div className="bg-surface-card border border-border rounded-lg p-5 shadow-card">
          <h3 className="text-sm font-semibold text-dark-60 mb-3 uppercase tracking-wider">Export Report</h3>
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-dark-60 mb-3 uppercase tracking-wider">
              Report shows
            </h3>
            <ListModeToggle
              value={effectiveListMode}
              onChange={setListMode}
              absentCount={absentees.length}
              presentCount={presentCount}
            />
            <p className="mt-2 text-xs text-dark-60">
              Defaults to the shorter list. Everyone not listed is the opposite status.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3 mb-1">
            <Button disabled={isExporting} variant="neutral" className="w-full flex items-center justify-center gap-2 rounded-md" onClick={handleExportImage}>
              <ImageIcon size={16} /> Save Image
            </Button>
            <Button disabled={isExporting} variant="neutral" className="w-full flex items-center justify-center gap-2 rounded-md" onClick={handleExportPDF}>
              <FileText size={16} /> Save PDF
            </Button>
            <Button disabled={isExporting} variant="neutral" className="w-full flex items-center justify-center gap-2 rounded-md" onClick={handleExportCSV}>
              <FileSpreadsheet size={16} /> Save CSV
            </Button>
            <Button className="w-full flex items-center justify-center gap-2 rounded-md" onClick={handleShare}>
              {shared ? <Copy size={16} /> : <Share2 size={16} />}
              {shared ? 'Copied' : 'Copy Text'}
            </Button>
          </div>
        </div>

        {absentRecords.length > 0 && (
          <div>
            <h3 className="text-sm font-semibold text-dark-60 mb-3 uppercase tracking-wider">Absent</h3>
            <div className="space-y-2">
              {absentRecords.map((r) => {
                const s = getStudent(r.student_id)
                if (!s) return null
                return (
                  <div key={r.id} className="flex items-center justify-between p-3 bg-status-error-light border border-status-error/20 rounded-md shadow-sm">
                    <div className="min-w-0 flex-1 pr-2">
                      <div className="font-bold text-dark mb-0.5 break-words">{s.roll_number}</div>
                      <div className="text-sm font-medium text-dark-60 pb-0.5 break-words">{s.name}</div>
                    </div>
                    <XCircle size={18} className="text-status-error shrink-0" />
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {presentRecords.length > 0 && (
          <div>
            <h3 className="text-sm font-semibold text-dark-60 mb-3 uppercase tracking-wider">Present</h3>
            <div className="space-y-2">
              {presentRecords.map((r) => {
                const s = getStudent(r.student_id)
                if (!s) return null
                return (
                  <div key={r.id} className="flex items-center justify-between p-3 bg-status-success-light border border-status-success/20 rounded-md shadow-sm">
                    <div className="min-w-0 flex-1 pr-2">
                      <div className="font-bold text-dark mb-0.5 break-words">{s.roll_number}</div>
                      <div className="text-sm font-medium text-dark-60 pb-0.5 break-words">{s.name}</div>
                    </div>
                    <CheckCircle size={18} className="text-status-success shrink-0" />
                  </div>
                )
              })}
            </div>
          </div>
        )}

        <div className="pt-6 border-t border-border">
          <Button variant="danger" className="w-full" onClick={handleDelete}>
            <Trash2 size={18} className="mr-2" /> Delete Session
          </Button>
        </div>
      </div>

      {/* Hidden Off-Screen A4 Export Layout */}
      <div className="absolute top-[-9999px] left-[-9999px] opacity-0 pointer-events-none" aria-hidden="true">
        <div ref={exportRef} className="flex flex-col gap-4 bg-slate-100 p-8">
          {reportChunks.map((chunk, index) => (
            <div
              key={index}
              className="export-page bg-white w-[794px] min-h-[1123px] h-auto p-12 pb-24 box-border relative flex flex-col shadow-none border-0"
            >
              {/* Header */}
              <div className="text-center border-b border-slate-200 pb-6 mb-6">
                <h2 className="text-3xl font-bold text-slate-900 mb-2">{subjectName}</h2>
                <p className="text-lg text-slate-600 font-medium">
                  {format(new Date(session.date), 'EEEE, d MMMM yyyy')} • {classInfo}
                </p>
                <div className="mt-6 flex items-center justify-center gap-10">
                  <div className="flex flex-col items-center">
                    <div className="text-4xl font-bold text-green-600">{presentCount}</div>
                    <div className="text-sm font-bold text-slate-500 uppercase tracking-wider mt-1">Present</div>
                  </div>
                  <div className="flex flex-col items-center">
                    <div className="text-4xl font-bold text-red-600">{absentees.length}</div>
                    <div className="text-sm font-bold text-slate-500 uppercase tracking-wider mt-1">Absent</div>
                  </div>
                  <div className="flex flex-col items-center">
                    <div className="text-4xl font-bold text-slate-900">{totalStudents}</div>
                    <div className="text-sm font-bold text-slate-500 uppercase tracking-wider mt-1">Total</div>
                  </div>
                  <div className="flex flex-col items-center">
                    <div className="text-4xl font-bold text-slate-900">
                      {totalStudents > 0 ? ((presentCount / totalStudents) * 100).toFixed(1) : 0}%
                    </div>
                    <div className="text-sm font-bold text-slate-500 uppercase tracking-wider mt-1">Rate</div>
                  </div>
                </div>
              </div>

              {/* Report List Grid */}
              <h3
                className={
                  isPresentsMode
                    ? 'text-xl font-bold text-slate-800 mb-5 border-l-4 border-green-500 pl-3'
                    : 'text-xl font-bold text-slate-800 mb-5 border-l-4 border-red-500 pl-3'
                }
              >
                {isPresentsMode ? 'Present Students' : 'Absent Students'} ({reportList.length}) {reportChunks.length > 1 ? `- Page ${index + 1}` : ''}
              </h3>
              
              {chunk.length === 0 ? (
                isPresentsMode ? (
                  <div className="flex items-center gap-3 text-red-600 bg-red-50 p-6 rounded-xl border border-red-200">
                    <XCircle size={24} />
                    <span className="text-lg font-medium">All absent (0/{totalStudents})</span>
                  </div>
                ) : (
                  <div className="flex items-center gap-3 text-green-600 bg-green-50 p-6 rounded-xl border border-green-200">
                    <CheckCircle size={24} />
                    <span className="text-lg font-medium">All present ({totalStudents}/{totalStudents})</span>
                  </div>
                )
              ) : (
                <div className="grid grid-cols-3 gap-x-4 gap-y-3 flex-1 content-start">
                  {chunk.map((s) => (
                    <div
                      key={s.id}
                      className={
                        isPresentsMode
                          ? 'flex items-center justify-between p-3 bg-green-50/50 border border-green-100 rounded-lg'
                          : 'flex items-center justify-between p-3 bg-red-50/50 border border-red-100 rounded-lg'
                      }
                    >
                      <div className="min-w-0 flex-1 pr-2">
                        <div className="font-bold text-slate-900 text-[15px] mb-1 break-words">{s.roll_number}</div>
                        <div className="text-sm text-slate-600 font-medium pb-0.5 break-words">{s.name}</div>
                      </div>
                      {isPresentsMode ? (
                        <CheckCircle size={18} className="text-green-500 shrink-0" />
                      ) : (
                        <XCircle size={18} className="text-red-500 shrink-0" />
                      )}
                    </div>
                  ))}
                </div>
              )}
              
              {/* Footer Page Number */}
              <div className="absolute bottom-10 left-0 right-0 text-center text-sm font-bold text-slate-400">
                Page {index + 1} of {reportChunks.length}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
