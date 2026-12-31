import { CustomSelect, type CustomSelectOption } from '@/components/ui/custom-select'

export type AnimatedSelectOption = CustomSelectOption

export type AnimatedSelectProps = {
  label: string
  value: string
  options: AnimatedSelectOption[]
  onChange: (value: string) => void
  placeholder?: string
  disabled?: boolean
  className?: string
}

/** @deprecated Prefer CustomSelect. Kept as a compatibility adapter for existing call sites. */
export function AnimatedSelect({
  label,
  value,
  options,
  onChange,
  placeholder,
  disabled = false,
  className = ''
}: AnimatedSelectProps) {
  return (
    <div className={`animated-select ${className}`.trim()}>
    <CustomSelect
      label={label}
      value={value}
      options={options}
      onChange={(event) => onChange(event.target.value)}
      placeholder={placeholder}
      disabled={disabled}
      className="animated-select__control"
      size="lg"
    />
    </div>
  )
}
