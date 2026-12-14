import { format } from 'date-fns'

export const REPORT_LIST_MODES = {
  ABSENTEES: 'absentees',
  PRESENTS: 'presents',
}

// Show the shorter group by default: the reader can infer everyone not listed.
export function getAutoReportListMode({ presentCount = 0, absentCount = 0 }) {
  return absentCount <= presentCount ? REPORT_LIST_MODES.ABSENTEES : REPORT_LIST_MODES.PRESENTS
}

export function buildWhatsAppReport({
  classInfo,
  subjectName,
  date,
  absentees = [],
  presents = [],
  totalStudents,
  presentCount,
  crName,
  listMode = REPORT_LIST_MODES.ABSENTEES,
}) {
  const absentCount = absentees.length
  const presentTotal = presentCount ?? Math.max(0, totalStudents - absentCount)
  const percentage = totalStudents > 0 ? ((presentTotal / totalStudents) * 100).toFixed(1) : '0.0'
  const mode = listMode === REPORT_LIST_MODES.PRESENTS ? REPORT_LIST_MODES.PRESENTS : REPORT_LIST_MODES.ABSENTEES

  let text = `📋 Attendance Report
`
  text += `Class: ${classInfo} | Subject: ${subjectName}
`
  text += `Date: ${format(new Date(date), 'EEEE, d MMMM yyyy')}

`
  text += `Total: ${totalStudents} students
`
  text += `Present: ${presentTotal} (${percentage}%) | Absent: ${absentCount}

`

  if (mode === REPORT_LIST_MODES.PRESENTS) {
    if (presentTotal === 0) {
      text += `❌ All absent (0/${totalStudents})

`
    } else {
      const presentRolls = presents.map((s) => s.roll_number).join(', ')
      text += `✅ Present (${presentTotal}):
${presentRolls}

`
    }
  } else if (absentCount === 0) {
    text += `✅ All present (${totalStudents}/${totalStudents})

`
  } else {
    const absentRolls = absentees.map((s) => s.roll_number).join(', ')
    text += `❌ Absentees (${absentCount}):
${absentRolls}

`
  }

  text += `— CR: ${crName}`

  return text
}

export async function shareReport(text) {
  if (navigator.share) {
    try {
      await navigator.share({ title: 'Attendance Report', text })
      return { method: 'share', success: true }
    } catch (err) {
      if (err.name !== 'AbortError') {
        return copyToClipboard(text)
      }
      return { method: 'share', success: false, aborted: true }
    }
  } else {
    return copyToClipboard(text)
  }
}

async function copyToClipboard(text) {
  try {
    await navigator.clipboard.writeText(text)
    return { method: 'clipboard', success: true }
  } catch {
    return { method: 'clipboard', success: false }
  }
}
