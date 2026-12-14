import { useState } from 'react'
import { useStudentsStore } from '../../store/studentsStore'
import Button from '../../components/ui/Button'
import Modal from '../../components/ui/Modal'
import { showToast } from '../../components/ui/Toast'

export default function AddStudentModal({ student, onClose, onSaved }) {
  const [roll, setRoll] = useState(student?.roll_number || '')
  const [name, setName] = useState(student?.name || '')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const { addStudent, updateStudent } = useStudentsStore()

  const handleSubmit = async event => {
    event.preventDefault()
    if (loading) return
    if (!roll.trim() || !name.trim()) { setError('Enter a roll number and student name.'); return }
    setLoading(true)
    setError('')
    try {
      if (student) await updateStudent(student.id, {roll_number: roll.trim(), name: name.trim()})
      else await addStudent(roll.trim(), name.trim())
      onSaved()
      showToast(student ? 'Student updated' : 'Student added')
    } catch (error) {
      setError(error.message || 'Couldn’t save this student. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return <Modal title={student ? 'Edit student' : 'Add student'} titleId="student-dialog-title" closeLabel="Close student dialog" onClose={onClose} initialFocus="#student-roll" busy={loading} footer={<>
    <Button type="button" variant="neutral" disabled={loading} onClick={onClose}>Cancel</Button>
    <Button type="submit" form="student-form" disabled={loading}>{loading ? 'Saving…' : student ? 'Save changes' : 'Add student'}</Button>
  </>}>
    <form id="student-form" onSubmit={handleSubmit} className="space-y-5">
      <p className="text-sm text-dark-60">Use the roll number from your class list so each student is easy to identify.</p>
      <div><label htmlFor="student-roll" className="block text-sm font-medium mb-2">Roll number</label><input id="student-roll" value={roll} onChange={event => setRoll(event.target.value)} placeholder="e.g. 24CS030" autoComplete="off" disabled={loading} className="input-premium h-12 px-4" required /></div>
      <div><label htmlFor="student-name" className="block text-sm font-medium mb-2">Full name</label><input id="student-name" value={name} onChange={event => setName(event.target.value)} placeholder="Student’s full name" autoComplete="off" disabled={loading} className="input-premium h-12 px-4" required /></div>
      {error && <p role="alert" className="text-sm text-status-error">{error}</p>}
    </form>
  </Modal>
}
