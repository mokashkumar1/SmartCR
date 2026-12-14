import { Cloud, CloudOff, AlertCircle, CheckCircle2 } from 'lucide-react'

export default function AttendanceSaveStatus({ draft, saving, error }) {
  const { online, localSaved, syncState, hasMarks, retrySync } = draft
  let message = 'Ready to mark attendance'
  let Icon = Cloud
  if (saving) message = 'Finishing your session… Keep this page open.'
  else if (!localSaved) { message = 'This device couldn’t save a draft. Keep this page open until you finish saving.'; Icon = AlertCircle }
  else if (!online) { message = hasMarks ? 'Offline · Draft saved on this device. Reconnect to finish.' : 'Offline · Reconnect to start syncing.'; Icon = CloudOff }
  else if (syncState === 'synced') { message = 'Draft synced · Complete the session to save the final report.'; Icon = CheckCircle2 }
  else if (syncState === 'error') { message = 'Sync failed · Draft saved on this device. Try syncing again.'; Icon = AlertCircle }
  else if (hasMarks) message = syncState === 'syncing' ? 'Syncing draft… Saved on this device.' : 'Draft saved on this device · Waiting to sync…'

  return <div className="attendance-save-status" aria-live="polite" aria-atomic="true">
    <div className={`flex items-start gap-2 ${!localSaved || error ? 'text-status-error' : 'text-dark-60'}`}><Icon size={17} className="shrink-0 mt-0.5" /><p className="text-sm leading-relaxed">{message}</p></div>
    {error && <p role="alert" className="text-sm text-status-error mt-2">{error}</p>}
    {!localSaved && !saving && <button type="button" onClick={retrySync} className="text-sm font-semibold text-primary min-h-11 mt-1">Retry draft save</button>}
    {online && syncState === 'error' && !saving && !error && <button type="button" onClick={retrySync} className="text-sm font-semibold text-primary min-h-11 mt-1">Retry sync</button>}
  </div>
}
