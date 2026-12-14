import { create } from 'zustand'
import { supabase } from '../lib/supabase'

export const useAttendanceStore = create((set, get) => ({
  subjects: [],
  sessions: [],
  records: [],
  currentSession: null,
  loading: false,

  // Subjects
  fetchSubjects: async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return
      const { data, error } = await supabase
        .from('subjects')
        .select('*')
        .eq('user_id', user.id)
        .order('name', { ascending: true })
      if (error) throw error
      set({ subjects: data || [] })
    } catch (e) {
      console.error('Fetch subjects error', e)
    }
  },

  addSubject: async (name) => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) throw new Error('Not authenticated')
    const { data, error } = await supabase
      .from('subjects')
      .insert({ user_id: user.id, name })
      .select()
      .single()
    if (error) throw error
    set((state) => ({
      subjects: [...state.subjects, data].sort((a, b) => a.name.localeCompare(b.name)),
    }))
    return data
  },

  deleteSubject: async (subjectId) => {
    const { error } = await supabase
      .from('subjects')
      .delete()
      .eq('id', subjectId)
    if (error) throw error
    set((state) => ({
      subjects: state.subjects.filter((subject) => subject.id !== subjectId),
      sessions: state.sessions.filter((session) => session.subject_id !== subjectId),
      currentSession:
        state.currentSession?.subject_id === subjectId ? null : state.currentSession,
    }))
  },

  // Sessions
  fetchSessions: async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return
      const { data, error } = await supabase
        .from('sessions')
        .select('*')
        .eq('user_id', user.id)
        .order('date', { ascending: false })
      if (error) throw error
      const loadedSessions = data || []
      set((state) => ({
        sessions: loadedSessions,
        currentSession: state.currentSession || loadedSessions.find((session) => !session.completed) || null,
      }))
    } catch (e) {
      console.error('Fetch sessions error', e)
    }
  },

  fetchRecords: async (sessionId = null, strict = false) => {
    try {
      const { data: { user }, error: authError } = await supabase.auth.getUser()
      if (!user) {
        if (strict) throw authError || new Error('Your session has expired. Sign in again to load attendance.')
        return
      }
      const sessionIds = sessionId ? [sessionId] : get().sessions.map((s) => s.id)
      if (sessionIds.length === 0) return
      const { data, error } = await supabase
        .from('attendance_records')
        .select('*')
        .in('session_id', sessionIds)
      if (error) throw error
      if (sessionId) {
        set((state) => ({
          records: [
            ...state.records.filter((record) => record.session_id !== sessionId),
            ...(data || []),
          ],
        }))
      } else {
        set({ records: data || [] })
      }
    } catch (e) {
      console.error('Fetch records error', e)
      if (strict) throw e
    }
  },

  createSession: async (subjectId, totalStudents) => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) throw new Error('Not authenticated')
    const { data: existing, error: existingError } = await supabase
      .from('sessions')
      .select('*')
      .eq('user_id', user.id)
      .eq('subject_id', subjectId)
      .eq('completed', false)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle()
    if (existingError) throw existingError
    if (existing) {
      set({ currentSession: existing })
      return existing
    }
    const { data, error } = await supabase
      .from('sessions')
      .insert({ user_id: user.id, subject_id: subjectId, total_students: totalStudents, completed: false })
      .select()
      .single()
    if (error) throw error
    set((state) => ({
      sessions: [data, ...state.sessions],
      currentSession: data,
    }))
    return data
  },

  resumeSession: (session) => {
    set({ currentSession: session })
  },

  clearCurrentSession: () => set({ currentSession: null }),

  markAttendance: async (sessionId, studentId, status) => {
    const { data, error } = await supabase
      .from('attendance_records')
      .upsert({ session_id: sessionId, student_id: studentId, status }, { onConflict: 'session_id,student_id' })
      .select()
      .single()
    if (error) throw error
    set((state) => ({
      records: [
        ...state.records.filter((r) => !(r.session_id === sessionId && r.student_id === studentId)),
        data,
      ],
    }))
    return data
  },

  completeSession: async (sessionId, absentStudentIds = null) => {
    if (Array.isArray(absentStudentIds)) {
      const { error: rpcError } = await supabase.rpc('complete_attendance_session', {
        p_session_id: sessionId,
        p_absent_student_ids: absentStudentIds,
      })

      // Compatibility fallback until the database migration is applied.
      if (rpcError && ['PGRST202', '42883'].includes(rpcError.code)) {
        const { error: clearError } = await supabase
          .from('attendance_records')
          .delete()
          .eq('session_id', sessionId)
        if (clearError) throw clearError

        if (absentStudentIds.length > 0) {
          const { error: insertError } = await supabase
            .from('attendance_records')
            .insert(absentStudentIds.map((studentId) => ({
              session_id: sessionId,
              student_id: studentId,
              status: 'absent',
            })))
          if (insertError) throw insertError
        }
      } else if (rpcError) throw rpcError
    }
    const { data, error } = await supabase
      .from('sessions')
      .update({ completed: true, completed_at: new Date().toISOString() })
      .eq('id', sessionId)
      .select()
      .single()
    if (error) throw error
    set((state) => ({
      sessions: state.sessions.map((s) => (s.id === sessionId ? data : s)),
      currentSession: null,
    }))
    return data
  },

  deleteSession: async (sessionId) => {
    const { error } = await supabase.from('sessions').delete().eq('id', sessionId)
    if (error) throw error
    set((state) => ({
      sessions: state.sessions.filter((s) => s.id !== sessionId),
      records: state.records.filter((r) => r.session_id !== sessionId),
    }))
  },

  getSessionRecords: (sessionId) => {
    return get().records.filter((r) => r.session_id === sessionId)
  },

  getSubjectSessions: (subjectId) => {
    return get().sessions.filter((s) => s.subject_id === subjectId && s.completed)
  },
}))
