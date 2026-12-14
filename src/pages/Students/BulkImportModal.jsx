import { useEffect, useRef, useState } from 'react'
import { useStudentsStore } from '../../store/studentsStore'
import { parseStudentCSV } from '../../lib/csvParser'
import Button from '../../components/ui/Button'
import Modal from '../../components/ui/Modal'
import { showToast } from '../../components/ui/Toast'
import { Upload, Copy } from 'lucide-react'

export default function BulkImportModal({ onClose, onImported }) {
  const [text, setText] = useState('')
  const [filename, setFilename] = useState('')
  const [preview, setPreview] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)
  const input = useRef(null)
  const previewSection = useRef(null)
  const addStudentsBulk = useStudentsStore(state => state.addStudentsBulk)
  useEffect(() => {
    if (preview?.students.length) previewSection.current?.scrollIntoView({block: 'nearest'})
  }, [preview])

  const chooseFile = async event => {
    const file = event.target.files?.[0]
    if (!file) return
    setError('')
    try {
      if (file.size > 2 * 1024 * 1024) throw new Error('Choose a CSV file smaller than 2 MB.')
      setText(await file.text())
      setFilename(file.name)
      setPreview(null)
    } catch (error) {
      setError(error.message || 'Couldn’t read this file. Try pasting the list instead.')
    } finally {
      event.target.value = ''
    }
  }
  const copyPrompt = async () => {
    try {
      await navigator.clipboard.writeText('Extract the student roll numbers and full names from this image or document. First ask whether I want all, even, or odd roll numbers. Then return one student per line as RollNumber, Full Name, without headings or Markdown. If a name is missing, return the roll number alone.')
      setCopied(true)
      setError('')
    } catch {
      setError('Couldn’t copy the prompt. Check your browser’s clipboard permission and try again.')
    }
  }
  const parse = () => {
    setError('')
    if (!text.trim()) { setError('Upload a CSV or paste your student list first.'); return }
    const result = parseStudentCSV(text)
    setPreview(result)
    if (!result.students.length) setError('No valid students found. Use one roll number and name per line, separated by a comma.')
  }
  const importStudents = async () => {
    if (loading || !preview?.students.length) return
    setLoading(true)
    setError('')
    try {
      await addStudentsBulk(preview.students)
      onImported()
      showToast(`Imported ${preview.students.length} students${preview.skipped ? ` · skipped ${preview.skipped} repeated entries` : ''}`)
    } catch (error) {
      setError(error.message || 'Couldn’t import the list. Your preview is still here; try again.')
    } finally {
      setLoading(false)
    }
  }

  return <Modal title="Import students" titleId="bulk-import-title" closeLabel="Close bulk import dialog" onClose={onClose} busy={loading} footer={<>
    <Button variant="neutral" disabled={loading} onClick={onClose}>Cancel</Button>
    {preview?.students.length ? <Button onClick={importStudents} disabled={loading}>{loading ? 'Importing…' : `Import ${preview.students.length} students`}</Button> : <Button onClick={parse} disabled={!text.trim() || loading}>Preview students</Button>}
  </>}>
    <div className="space-y-5">
      <div><p className="text-sm text-dark-60 mb-3">Upload a CSV or paste your class list. Review the preview before adding anyone.</p><input ref={input} type="file" accept=".csv,.txt,text/csv,text/plain" onChange={chooseFile} className="hidden" aria-label="Student CSV file" /><Button variant="neutral" className="w-full gap-2" disabled={loading} onClick={() => input.current.click()}><Upload size={18} />Choose CSV file</Button>{filename && <p role="status" className="text-sm text-dark-60 break-words mt-2">Loaded: {filename}</p>}</div>
      <div><label htmlFor="student-csv" className="block text-sm font-medium mb-2">Student list</label><p id="csv-format" className="text-xs text-dark-60 mb-3">One student per line: roll number, full name. CSV headers are optional.</p><textarea disabled={loading} id="student-csv" aria-describedby="csv-format" value={text} onChange={event => { setText(event.target.value); setPreview(null); setError('') }} placeholder={'24CS030, Moksh Kumar\n24CS031, Ali Khan'} className="input-premium min-h-32 w-full p-3 font-mono resize-y" /></div>
      {error && <p role="alert" className="text-sm text-status-error">{error}</p>}
      {preview?.students.length > 0 && <section ref={previewSection} aria-label="Student import preview" className="border-t border-border pt-4"><p role="status" className="text-sm font-medium mb-3">{preview.students.length} students ready{preview.skipped ? ` · ${preview.skipped} repeated entries skipped` : ''}</p><div className="max-h-52 overflow-y-auto space-y-2">{preview.students.map((student,index) => <div key={index} className="rounded-xl bg-surface-muted p-3"><p className="font-medium text-sm break-words">{student.roll_number}</p><p className="text-sm text-dark-60 break-words mt-1">{student.name}</p></div>)}</div></section>}
      <details className="border-t border-border pt-4"><summary className="text-sm text-dark-60 cursor-pointer min-h-11">Starting from an image or PDF?</summary><p className="text-sm text-dark-60 mt-2 mb-3">Copy this prompt into ChatGPT or Gemini with your document, then paste the extracted list above. Check the preview for mistakes.</p><Button variant="neutral" disabled={loading} onClick={copyPrompt} className="gap-2"><Copy size={16} />{copied ? 'Prompt copied' : 'Copy extraction prompt'}</Button>{copied && <span role="status" className="sr-only">Prompt copied to clipboard</span>}</details>
    </div>
  </Modal>
}
