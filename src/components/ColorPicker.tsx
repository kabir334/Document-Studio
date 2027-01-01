import { HEX_COLOR_RE } from '../domain/customTemplate'

const FALLBACK = '#1e3a5f'

function toPickerValue(value: string): string {
  if (HEX_COLOR_RE.test(value)) return value.toLowerCase()
  return FALLBACK
}

export function ColorPicker({
  label,
  value,
  onChange,
  layout = 'row',
}: {
  label?: string
  value: string
  onChange: (value: string) => void
  layout?: 'row' | 'stack'
}) {
  const pickerValue = toPickerValue(value)

  return (
    <label
      className={
        layout === 'stack'
          ? 'flex flex-col gap-2 text-sm text-app'
          : 'flex items-center gap-3 text-sm'
      }
    >
      {label && (
        <span className={layout === 'stack' ? '' : 'w-28 shrink-0 text-app-muted'}>{label}</span>
      )}
      <span className="flex min-w-0 flex-1 items-center gap-3">
        <input
          type="color"
          aria-label={label ? `${label} color picker` : 'Color picker'}
          value={pickerValue}
          onChange={(e) => onChange(e.target.value)}
          className="h-9 w-12 shrink-0 cursor-pointer rounded border border-app bg-transparent p-0.5"
        />
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          spellCheck={false}
          className="min-w-0 flex-1 rounded-lg border border-app bg-app-input px-2 py-1.5 font-mono text-xs text-app"
          maxLength={7}
          placeholder="#RRGGBB"
        />
      </span>
    </label>
  )
}
