import type { ReactNode, ThHTMLAttributes } from 'react'
import { cn } from '../../utils/cn'

interface TableProps {
  children: ReactNode
  className?: string
  minWidth?: number
  fixed?: boolean
}

export function Table({ children, className, minWidth = 720, fixed = false }: TableProps) {
  return (
    <div className={cn('scroll-thin w-full overflow-x-auto', className)}>
      <table
        className={cn('w-full border-collapse text-left', fixed && 'table-fixed')}
        style={{ minWidth }}
      >
        {children}
      </table>
    </div>
  )
}

export function THead({ children }: { children: ReactNode }) {
  return <thead className="border-b border-slate-200 bg-slate-50/80">{children}</thead>
}

export function TH({ children, className, ...rest }: ThHTMLAttributes<HTMLTableCellElement>) {
  return (
    <th scope="col" className={cn('table-th', className)} {...rest}>
      {children}
    </th>
  )
}

export function TBody({ children }: { children: ReactNode }) {
  return <tbody className="divide-y divide-slate-100">{children}</tbody>
}

export function TD({
  children,
  className,
  title,
}: {
  children?: ReactNode
  className?: string
  title?: string
}) {
  return (
    <td className={cn('table-td align-middle', className)} title={title}>
      {children}
    </td>
  )
}
