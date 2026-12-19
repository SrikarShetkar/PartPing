export interface ActionMeta {
  label: string
  tone: string
}

/** Friendly labels and dot colours for activity-log actions. */
export const actionMeta: Record<string, ActionMeta> = {
  'request.created': { label: 'Emergency request raised', tone: 'bg-critical' },
  'request.updated': { label: 'Request updated', tone: 'bg-slate-400' },
  'request.matched': { label: 'Request matched', tone: 'bg-amber-brand' },
  'request.reserved': { label: 'Stock reserved for request', tone: 'bg-teal-brand' },
  'request.fulfilled': { label: 'Request fulfilled', tone: 'bg-teal-brand' },
  'request.cancelled': { label: 'Request cancelled', tone: 'bg-slate-400' },
  'request.open': { label: 'Request reopened', tone: 'bg-slate-400' },
  'offer.created': { label: 'Supplier offer received', tone: 'bg-amber-brand' },
  'offer.accepted': { label: 'Supplier offer accepted', tone: 'bg-teal-brand' },
  'reservation.created': { label: 'Stock reservation created', tone: 'bg-teal-brand' },
  'reservation.confirmed': { label: 'Reservation confirmed', tone: 'bg-teal-brand' },
  'reservation.cancelled': { label: 'Reservation cancelled', tone: 'bg-slate-400' },
  'reservation.expired': { label: 'Reservation expired', tone: 'bg-critical' },
  'inventory.created': { label: 'Inventory record added', tone: 'bg-slate-400' },
  'inventory.updated': { label: 'Inventory record updated', tone: 'bg-slate-400' },
  'inventory.archived': { label: 'Inventory record archived', tone: 'bg-amber-brand' },
  'inventory.deleted': { label: 'Inventory record deleted', tone: 'bg-slate-400' },
}

export function activityLabel(action: string): string {
  return actionMeta[action]?.label ?? action.replace(/[._]/g, ' ')
}
