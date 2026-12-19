import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { cn } from '../../utils/cn'

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'dark'
type Size = 'sm' | 'md' | 'lg'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: Size
  icon?: ReactNode
  trailingIcon?: ReactNode
}

const variantClasses: Record<Variant, string> = {
  primary:
    'bg-amber-brand text-navy-950 font-semibold hover:bg-amber-400 active:bg-amber-500 border border-amber-500/40 shadow-[0_1px_2px_rgba(16,28,43,0.12)]',
  secondary:
    'border border-slate-300 bg-white text-navy-800 hover:bg-slate-50 hover:border-slate-400 active:bg-slate-100',
  ghost: 'text-navy-700 hover:bg-slate-100 active:bg-slate-200',
  danger: 'border border-critical/30 bg-red-50 text-critical hover:bg-red-100 active:bg-red-100',
  dark: 'border border-white/10 bg-navy-800 text-white hover:bg-navy-700 active:bg-navy-600',
}

const sizeClasses: Record<Size, string> = {
  sm: 'h-8 px-3 text-xs gap-1.5 rounded-md',
  md: 'h-9 px-3.5 text-sm gap-2 rounded-md',
  lg: 'h-11 px-4 text-sm gap-2 rounded-md',
}

export function Button({
  variant = 'secondary',
  size = 'md',
  icon,
  trailingIcon,
  className,
  children,
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        'focus-ring inline-flex items-center justify-center whitespace-nowrap font-medium transition-colors disabled:pointer-events-none disabled:opacity-50',
        variantClasses[variant],
        sizeClasses[size],
        className,
      )}
      {...rest}
    >
      {icon}
      {children}
      {trailingIcon}
    </button>
  )
}
