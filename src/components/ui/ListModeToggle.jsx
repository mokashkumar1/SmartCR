import { clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'
import { REPORT_LIST_MODES } from '../../lib/shareUtils'

export default function ListModeToggle({ value, onChange, absentCount = 0, presentCount = 0 }) {
  const options = [
    { value: REPORT_LIST_MODES.ABSENTEES, label: `Absentees (${absentCount})` },
    { value: REPORT_LIST_MODES.PRESENTS, label: `Present (${presentCount})` },
  ]

  return (
    <div
      role="group"
      aria-label="Report list type"
      className="grid grid-cols-2 gap-1 rounded-md border border-border bg-surface-muted p-1"
    >
      {options.map((option) => {
        const isActive = value === option.value
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={isActive}
            onClick={() => onChange(option.value)}
            className={twMerge(
              clsx(
                'h-11 rounded-sm border px-3 text-sm font-semibold transition-fast',
                isActive
                  ? option.value === REPORT_LIST_MODES.ABSENTEES
                    ? 'border-status-error/30 bg-status-error-light text-status-error'
                    : 'border-status-success/30 bg-status-success-light text-status-success'
                  : 'border-transparent text-dark-60 hover:text-dark'
              )
            )}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}
