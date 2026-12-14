import { useEffect, useState, useRef } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useAttendanceStore } from '../../store/attendanceStore'
import { useStudentsStore } from '../../store/studentsStore'
import { useAuthStore } from '../../store/authStore'
import PageHeader from '../../components/layout/PageHeader'
import Button from '../../components/ui/Button'
import ListModeToggle from '../../components/ui/ListModeToggle'
import { showToast } from '../../components/ui/Toast'
import { buildWhatsAppReport, getAutoReportListMode, REPORT_LIST_MODES, shareReport } from '../../lib/shareUtils'
import { Share2, Copy, CheckCircle, XCircle, Home, FileText, Image as ImageIcon, FileSpreadsheet } from 'lucide-react'
import { format } from 'date-fns'

export default function SummaryPage() {
  const { sessionId } = useParams()
  const navigate = useNavigate()
  const { sessions, records, subjects, fetchSessions, fetchRecords, fetchSubjects } = useAttendanceStore()
  const { students, fetchStudents } = useStudentsStore()
  const { profile } = useAuthStore()

  const [shared, setShared] = useState(false)
  const [isExporting, setIsExporting] = useState(false)
  const [listMode, setListMode] = useState(null)
  const exportRef = useRef(null)

  useEffect(() => {
    setListMode(null)
    const loadSummary = async () => {
      await Promise.all([fetchSessions(), fetchSubjects(), fetchStudents()])
      await fetchRecords(sessionId)
    }
    loadSummary()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId])

  const session = sessions.find((s) => s.id === sessionId)
  const sessionRecords = records.filter((r) => r.session_id === sessionId)
  const subject = subjects.find((s) => s.id === session?.subject_id)

  const totalStudents = session?.total_students ?? students.length
  const absentStudentIds = new Set(sessionRecords.filter((r) => r.status === 'absent').map((r) => r.student_id))
  const absentees = sessionRecords
    .filter((r) => r.status === 'absent')
    .map((r) => students.find((s) => s.id === r.student_id))
    .filter(Boolean)
  const presents = students
    .slice(0, totalStudents)
    .filter((student) => !absentStudentIds.has(student.id))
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
    
    students.slice(0, totalStudents).forEach((student) => {
      const status = absentStudentIds.has(student.id) ? 'absent' : 'present'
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
      // Ensure DOM, fonts, and React renders are 100% stable before capture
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
      // Ensure DOM, fonts, and React renders are 100% stable before capture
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

  if (!session) {
    return (
      <div className="min-h-screen bg-surface-bg flex items-center justify-center text-dark-60">
        Loading session...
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
    <div className="min-h-screen bg-surface-bg pb-8 transition-colors duration-200 overflow-x-hidden">
      <PageHeader title="Attendance Summary" backTo="/" />

      <div className="page-wrap py-6 space-y-6">
        {session.completed && <div role="status" className="flex items-center gap-3 rounded-xl bg-status-success-light border border-status-success p-4 text-status-success"><CheckCircle size={22} className="shrink-0" /><div><p className="font-semibold">Attendance saved</p><p className="text-sm mt-1">Your session is complete. Review or share the report below.</p></div></div>}
        
        {/* Responsive UI view (Not exported) */}
        <div className="space-y-6 p-1 -m-1">
          <div className="bg-surface-card border border-border rounded-lg p-5 text-center shadow-card">
            <h2 className="text-xl font-bold text-dark mb-1">{subjectName}</h2>
            <p className="text-sm font-medium text-dark-60">
              {format(new Date(session.date), 'EEEE, d MMMM yyyy')}
            </p>
            <div className="mt-4 flex items-center justify-center gap-4">
              <div className="flex flex-col items-center">
                <div className="text-2xl font-bold text-status-success">{presentCount}</div>
                <div className="text-xs font-semibold text-dark-60 uppercase tracking-wider">Present</div>
              </div>
              <div className="w-px h-10 bg-border" />
              <div className="flex flex-col items-center">
                <div className="text-2xl font-bold text-status-error">{absentees.length}</div>
                <div className="text-xs font-semibold text-dark-60 uppercase tracking-wider">Absent</div>
              </div>
              <div className="w-px h-10 bg-border" />
              <div className="flex flex-col items-center">
                <div className="text-2xl font-bold text-dark">{totalStudents}</div>
                <div className="text-xs font-semibold text-dark-60 uppercase tracking-wider">Total</div>
              </div>
              <div className="w-px h-10 bg-border" />
              <div className="flex flex-col items-center">
                <div className="text-2xl font-bold text-dark">
                  {totalStudents > 0 ? ((presentCount / totalStudents) * 100).toFixed(1) : 0}%
                </div>
                <div className="text-xs font-semibold text-dark-60 uppercase tracking-wider">Rate</div>
              </div>
            </div>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-dark-60 mb-3 uppercase tracking-wider">
              {isPresentsMode ? `Present (${reportList.length})` : `Absentees (${reportList.length})`}
            </h3>
            {reportList.length === 0 ? (
              isPresentsMode ? (
                <div className="flex items-center gap-2 text-status-error bg-status-error-light border border-status-error/20 rounded-md p-4 shadow-sm">
                  <XCircle size={18} />
                  <span className="text-sm font-medium">All absent (0/{totalStudents})</span>
                </div>
              ) : (
                <div className="flex items-center gap-2 text-status-success bg-status-success-light border border-status-success/20 rounded-md p-4 shadow-sm">
                  <CheckCircle size={18} />
                  <span className="text-sm font-medium">All present ({totalStudents}/{totalStudents})</span>
                </div>
              )
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
                {reportList.map((s) => (
                  <div
                    key={s.id}
                    className={
                      isPresentsMode
                        ? 'flex items-center justify-between p-3 bg-status-success-light border border-status-success/20 rounded-md shadow-sm'
                        : 'flex items-center justify-between p-3 bg-status-error-light border border-status-error/20 rounded-md shadow-sm'
                    }
                  >
                    <div className="flex-1 min-w-0 pr-2">
                      <div className="font-bold text-dark mb-0.5 break-words">{s.roll_number}</div>
                      <div className="text-sm font-medium text-dark-60 pb-0.5 break-words">{s.name}</div>
                    </div>
                    {isPresentsMode ? (
                      <CheckCircle size={18} className="text-status-success shrink-0" />
                    ) : (
                      <XCircle size={18} className="text-status-error shrink-0" />
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="bg-surface-card border border-border rounded-lg p-5 shadow-card">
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

          <pre className="text-xs text-dark-60 whitespace-pre-wrap font-mono leading-relaxed mb-4 p-4 bg-surface-muted rounded-md border border-border overflow-x-auto shadow-inner">
            {reportText}
          </pre>
          
          <div className="grid grid-cols-2 gap-3 mb-3">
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

        <Button variant="outline" className="w-full" onClick={() => navigate('/')}>
          <Home size={18} className="mr-2" /> Back to Home
        </Button>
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
                      <div className="flex-1 min-w-0 pr-2">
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
