import { useEffect, useRef } from 'react'
import { X } from 'lucide-react'

export default function Modal({ title, titleId, closeLabel, onClose, initialFocus, busy = false, children, footer }) {
  const dialog = useRef(null)
  useEffect(() => {
    const element = dialog.current
    const previousFocus = document.activeElement
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    element.showModal()
    if (initialFocus) element.querySelector(initialFocus)?.focus({preventScroll: true})
    return () => {
      element.close()
      document.body.style.overflow = previousOverflow
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus({preventScroll: true})
    }
  }, [initialFocus])

  return <dialog ref={dialog} className="modal-dialog" aria-labelledby={titleId} aria-busy={busy} onKeyDown={event => {
    if (event.key !== 'Tab') return
    const controls = [...event.currentTarget.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])')].filter(element => element.getClientRects().length > 0)
    const first = controls[0]
    const last = controls[controls.length - 1]
    if (!first) { event.preventDefault(); return }
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus() }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus() }
  }} onCancel={event => {
    event.preventDefault()
    if (!busy) onClose()
  }} onClick={event => {
    if (event.target === event.currentTarget && !busy) onClose()
  }}>
    <div className="modal-panel">
      <header className="flex items-center justify-between gap-4 px-5 sm:px-6 py-4 border-b border-border shrink-0">
        <h2 id={titleId} className="text-xl font-semibold leading-tight">{title}</h2>
        <button type="button" disabled={busy} onClick={onClose} aria-label={closeLabel} className="grid place-items-center h-11 w-11 shrink-0 rounded-xl text-dark-60 hover:bg-surface-muted disabled:opacity-50"><X size={20} aria-hidden="true" /></button>
      </header>
      <div className="px-5 sm:px-6 py-5 overflow-y-auto min-h-0 flex-1">{children}</div>
      <footer className="modal-footer flex flex-wrap justify-end gap-3 px-5 sm:px-6 py-4 border-t border-border shrink-0">{footer}</footer>
    </div>
  </dialog>
}
