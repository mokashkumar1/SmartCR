import { useId, useRef, useState } from 'react'
import { Download, X } from 'lucide-react'
import { useInstallStore } from '../../store/installStore'
import Button from './Button'

export default function InstallAppButton({ className = '' }) {
  const { prompt, installed } = useInstallStore()
  const [busy, setBusy] = useState(false)
  const dialog = useRef(null)
  const titleId = useId()
  const isAppleMobile = /iPad|iPhone|iPod/.test(navigator.userAgent)
    || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

  async function install() {
    if (!prompt) {
      dialog.current.showModal()
      return
    }
    setBusy(true)
    try {
      await prompt.prompt()
      const { outcome } = await prompt.userChoice
      useInstallStore.setState({ prompt: null, ...(outcome === 'accepted' ? { installed: true } : {}) })
    } catch {
      useInstallStore.setState({ prompt: null })
      dialog.current.showModal()
    } finally {
      setBusy(false)
    }
  }

  if (installed) return null

  return (
    <>
      <Button type="button" variant="neutral" size="lg" className={`gap-2 ${className}`} disabled={busy} onClick={install}>
        <Download size={18} aria-hidden="true" /> {busy ? 'Opening…' : 'Install app'}
      </Button>
      <dialog ref={dialog} aria-labelledby={titleId} className="install-dialog" onClick={(event) => {
        if (event.target === event.currentTarget) event.currentTarget.close()
      }}>
        <div className="flex items-center justify-between gap-4 mb-4">
          <h2 id={titleId} className="text-xl font-bold">Install SmartCR</h2>
          <button type="button" aria-label="Close install instructions" className="p-3 rounded-xl hover:bg-surface-muted" onClick={() => dialog.current.close()}><X size={20} /></button>
        </div>
        <p className="text-dark-60 leading-relaxed mb-5">Keep attendance a tap away with an app icon and a dedicated window.</p>
        {isAppleMobile ? (
          <p className="leading-relaxed">Open this website in Safari, tap <strong>Share</strong>, choose <strong>Add to Home Screen</strong>, then tap <strong>Add</strong>.</p>
        ) : (
          <div className="space-y-4 leading-relaxed">
            <p><strong>On a phone:</strong> open your browser menu and look for <strong>Install app</strong> or <strong>Add to Home screen</strong>.</p>
            <p><strong>On a computer:</strong> look for an install icon in the address bar or an install option in your browser menu. In Safari on Mac, look under File for <strong>Add to Dock</strong>.</p>
            <p className="text-sm text-dark-60">If no install option appears, try Chrome or Edge, or keep using SmartCR in this browser. Installation availability depends on your browser and device.</p>
          </div>
        )}
        <p className="text-sm text-dark-60 mt-5">An internet connection is needed to sign in and sync attendance.</p>
      </dialog>
    </>
  )
}
