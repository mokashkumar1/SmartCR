import { ArrowLeft } from 'lucide-react'
import { useNavigate } from 'react-router-dom'

export default function PageHeader({ title, subtitle, backTo, showBack = true, onBack, backDisabled = false, actions }) {
  const navigate = useNavigate()

  return (
    <header className="page-header sticky top-0 z-40 border-b border-border pt-[env(safe-area-inset-top)]">
      <div className="page-wrap flex items-center min-h-[68px] py-3 gap-3">
        {showBack && (
          <button
            type="button"
            disabled={backDisabled}
            onClick={() => onBack ? onBack() : (backTo ? navigate(backTo) : navigate(-1))}
            className="grid place-items-center shrink-0 h-11 w-11 p-0 rounded-xl bg-surface-muted hover:text-primary transition-colors text-dark-60 disabled:opacity-50 disabled:cursor-not-allowed"
            aria-label="Go back"
          >
            <ArrowLeft size={20} aria-hidden="true" />
          </button>
        )}
        <div className="min-w-0 flex-1"><h1 className="text-xl sm:text-2xl font-semibold leading-tight tracking-tight text-dark break-words">{title}</h1>{subtitle && <p className="text-sm text-dark-60 leading-snug mt-1 break-words">{subtitle}</p>}</div>
        {actions && <div className="shrink-0">{actions}</div>}
      </div>
    </header>
  )
}
