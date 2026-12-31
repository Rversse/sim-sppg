import { Children, Fragment, isValidElement, useId, useState, type ReactNode } from 'react'
import { Check, ChevronDown, Search } from 'lucide-react'
import { Select } from '@base-ui/react/select'

type NativeOptionProps = {
  value?: string
  label?: string
  disabled?: boolean
  children?: ReactNode
}

type CustomSelectChangeEvent = {
  target: { value: string }
}

export type CustomSelectOption = {
  value: string
  label: ReactNode
  disabled?: boolean
  group?: string
}

type ParsedOption = CustomSelectOption & { textLabel: string }

export type CustomSelectProps = {
  options?: CustomSelectOption[]
  label?: string
  value?: string
  defaultValue?: string
  onChange?: (event: CustomSelectChangeEvent) => void
  children?: ReactNode
  placeholder?: string
  disabled?: boolean
  required?: boolean
  name?: string
  id?: string
  className?: string
  'aria-label'?: string
  'aria-labelledby'?: string
  searchable?: boolean
  size?: 'sm' | 'md' | 'lg'
}

function getText(node: ReactNode): string {
  if (node === null || node === undefined || typeof node === 'boolean') return ''
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(getText).join('')
  if (isValidElement<{ children?: ReactNode }>(node)) return getText(node.props.children)
  return ''
}

function parseOptions(children: ReactNode, group?: string): ParsedOption[] {
  const result: ParsedOption[] = []

  function visit(nodes: ReactNode, currentGroup?: string) {
    Children.forEach(nodes, (child) => {
      if (!isValidElement<NativeOptionProps>(child)) return

      if (child.type === Fragment) {
        visit(child.props.children, currentGroup)
        return
      }

      if (child.type === 'optgroup') {
        const groupLabel = String((child.props as NativeOptionProps & { label?: string }).label ?? '')
        visit(child.props.children, groupLabel || currentGroup)
        return
      }

      if (child.type !== 'option') return

      const label = child.props.label ?? child.props.children ?? ''
      const value = child.props.value === undefined ? getText(label) : String(child.props.value)
      result.push({
        value,
        label,
        textLabel: getText(label),
        disabled: child.props.disabled,
        group: currentGroup
      })
    })
  }

  visit(children, group)
  return result
}

export function CustomSelect({
  value,
  defaultValue,
  onChange,
  children,
  placeholder,
  disabled = false,
  required = false,
  name,
  id,
  className = '',
  'aria-label': ariaLabel,
  'aria-labelledby': ariaLabelledBy,
  label,
  options: suppliedOptions,
  searchable = false,
  size = 'md'
}: CustomSelectProps) {
  const generatedId = useId()
  const options = suppliedOptions ?? parseOptions(children)
  const emptyOptionValue = '__custom_select_empty_option__'
  const normalizedValue = (optionValue: string) => optionValue === '' ? emptyOptionValue : optionValue
  const valueProps = value === undefined
    ? { defaultValue: defaultValue === '' ? (options.some((option) => option.value === '') ? emptyOptionValue : null) : defaultValue ?? null }
    : { value: value === '' ? (options.some((option) => option.value === '') ? emptyOptionValue : null) : value }
  const selectedLabel = placeholder ?? 'Pilih'
  const [searchQuery, setSearchQuery] = useState('')
  const visibleOptions = options.filter((option) =>
    !searchable || getText(option.label).toLocaleLowerCase().includes(searchQuery.trim().toLocaleLowerCase())
  )
  const items = options.map((option) => ({
    value: normalizedValue(option.value),
    label: option.label
  }))

  const groups: Array<{ label?: string; options: CustomSelectOption[] }> = []
  visibleOptions.forEach((option) => {
    const last = groups[groups.length - 1]
    if (last && last.label === option.group) last.options.push(option)
    else groups.push({ label: option.group, options: [option] })
  })

  const popup = (
    <Select.Portal>
      <Select.Positioner
        className="custom-select__positioner"
        sideOffset={6}
        alignItemWithTrigger={false}
      >
        <Select.Popup className="custom-select__popup">
          {searchable ? (
            <div className="custom-select__search">
              <Search aria-hidden="true" />
              <input aria-label="Cari pilihan" placeholder="Cari..." value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} />
            </div>
          ) : null}
          <Select.List className="custom-select__list">
            {groups.map((group, groupIndex) => (
              <Select.Group className="custom-select__group" key={group.label ?? `group-${groupIndex}`}>
                {group.label ? (
                  <Select.GroupLabel className="custom-select__group-label">
                    {group.label}
                  </Select.GroupLabel>
                ) : null}
                {group.options.map((option) => (
                  <Select.Item
                    key={option.value}
                    value={normalizedValue(option.value)}
                    disabled={option.disabled}
                    className="custom-select__item"
                  >
                    <Select.ItemText className="custom-select__item-text">
                      {option.label}
                    </Select.ItemText>
                    <Select.ItemIndicator className="custom-select__indicator">
                      <Check aria-hidden="true" />
                    </Select.ItemIndicator>
                  </Select.Item>
                ))}
              </Select.Group>
            ))}
          </Select.List>
          {searchable && visibleOptions.length === 0 ? (
            <div className="custom-select__empty">Tidak ada pilihan yang cocok.</div>
          ) : null}
        </Select.Popup>
      </Select.Positioner>
    </Select.Portal>
  )

  const control = (
    <Select.Root
      {...valueProps}
      onValueChange={(nextValue) => onChange?.({ target: { value: nextValue === emptyOptionValue ? '' : String(nextValue ?? '') } })}
      disabled={disabled}
      required={required}
      name={name}
      items={items}
    >
      <Select.Trigger
        id={id ?? generatedId}
        className={`custom-select__trigger custom-select__trigger--${size} ${label ? 'custom-select__trigger--labelled' : ''} ${className}`.trim()}
        aria-label={ariaLabel ?? label}
        aria-labelledby={ariaLabelledBy}
        aria-required={required || undefined}
      >
        {label ? <span className="custom-select__label">{label}</span> : null}
        <span className={label ? 'custom-select__value custom-select__value--labelled' : 'custom-select__value'}>
          <Select.Value placeholder={selectedLabel} />
        </span>
        <Select.Icon className="custom-select__icon">
          <ChevronDown aria-hidden="true" />
        </Select.Icon>
      </Select.Trigger>
      {popup}
    </Select.Root>
  )

  return control
}
