import { useId, type SelectHTMLAttributes } from 'react'
import { ChevronDownIcon } from './icons'
import fieldStyles from './TextField.module.css'
import styles from './SelectField.module.css'

type SelectFieldProps = {
  label: string
  options: ReadonlyArray<{ value: string | number; label: string }>
} & SelectHTMLAttributes<HTMLSelectElement>

/** Liste déroulante de la maquette (« Select Field ») : un vrai <select> accessible. */
export default function SelectField({ label, options, id, ...selectProps }: SelectFieldProps) {
  const generatedId = useId()
  const selectId = id ?? generatedId

  return (
    <div className={fieldStyles.field}>
      <label htmlFor={selectId} className={fieldStyles.label}>
        {label}
      </label>
      <div className={styles.wrapper}>
        <select id={selectId} className={`${fieldStyles.input} ${styles.select}`} {...selectProps}>
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <span className={styles.chevron}>
          <ChevronDownIcon />
        </span>
      </div>
    </div>
  )
}
