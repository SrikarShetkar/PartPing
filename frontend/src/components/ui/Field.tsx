import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react'
import { useId } from 'react'
import { cn } from '../../utils/cn'

interface FieldWrapperProps {
  label: string
  htmlFor: string
  hint?: string
  error?: string
  optional?: boolean
  children: ReactNode
}

function FieldWrapper({ label, htmlFor, hint, error, optional, children }: FieldWrapperProps) {
  return (
    <div>
      <label htmlFor={htmlFor} className="label-base">
        {label}
        {optional ? <span className="ml-1 font-normal text-slate-400">optional</span> : null}
      </label>
      {children}
      {hint && !error ? <p className="mt-1.5 text-xs text-slate-500">{hint}</p> : null}
      {error ? (
        <p className="mt-1.5 text-xs font-medium text-critical" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  )
}

interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'id'> {
  label: string
  hint?: string
  error?: string
  optional?: boolean
}

export function Input({ label, hint, error, optional, className, ...rest }: InputProps) {
  const id = useId()
  return (
    <FieldWrapper label={label} htmlFor={id} hint={hint} error={error} optional={optional}>
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        className={cn('input-base', error && 'border-critical focus:border-critical focus:ring-critical/20', className)}
        {...rest}
      />
    </FieldWrapper>
  )
}

interface TextareaProps extends Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'id'> {
  label: string
  hint?: string
  error?: string
  optional?: boolean
}

export function Textarea({ label, hint, error, optional, className, ...rest }: TextareaProps) {
  const id = useId()
  return (
    <FieldWrapper label={label} htmlFor={id} hint={hint} error={error} optional={optional}>
      <textarea
        id={id}
        aria-invalid={error ? true : undefined}
        className={cn('input-base min-h-24 resize-y', error && 'border-critical', className)}
        {...rest}
      />
    </FieldWrapper>
  )
}

interface SelectProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'id'> {
  label: string
  hint?: string
  error?: string
  optional?: boolean
}

export function Select({ label, hint, error, optional, className, children, ...rest }: SelectProps) {
  const id = useId()
  return (
    <FieldWrapper label={label} htmlFor={id} hint={hint} error={error} optional={optional}>
      <select id={id} aria-invalid={error ? true : undefined} className={cn('input-base', error && 'border-critical', className)} {...rest}>
        {children}
      </select>
    </FieldWrapper>
  )
}
