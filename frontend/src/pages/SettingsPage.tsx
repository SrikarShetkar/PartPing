import { useState } from 'react'
import { Check, CloudOff, Database, Map, Save, Sparkles } from 'lucide-react'
import { PageHeader } from '../components/ui/PageHeader'
import { Panel } from '../components/ui/Panel'
import { Button } from '../components/ui/Button'
import { Badge } from '../components/ui/Badge'
import { Input, Select } from '../components/ui/Field'
import { Notice } from '../components/ui/Notice'
import { DemoBanner } from '../components/ui/DemoBanner'
import { useApi } from '../hooks/useApi'
import { healthApi } from '../services/api'
import { useOrganizations } from '../features/organizations/OrganizationContext'
import { cn } from '../utils/cn'

export function SettingsPage() {
  const { organizations, selectedOrganization, setSelectedOrganizationId, loading, error, reload } =
    useOrganizations()
  const [currency, setCurrency] = useState('INR')
  const [defaultLoss, setDefaultLoss] = useState('120000')
  const [notificationsEnabled, setNotificationsEnabled] = useState(true)
  const [saved, setSaved] = useState(false)

  const health = useApi(() => healthApi.check(), [])

  const save = (event: React.FormEvent) => {
    event.preventDefault()
    setSaved(true)
    window.setTimeout(() => setSaved(false), 3000)
  }

  const dbCheck = health.data?.checks.database
  const dbStatusTone =
    dbCheck?.status === 'ok' ? 'teal' : dbCheck?.status === 'error' ? 'red' : 'outline'
  const dbStatusLabel =
    dbCheck?.status === 'ok'
      ? 'Connected'
      : dbCheck?.status === 'error'
        ? 'Unreachable'
        : 'Not configured'

  const integrations = [
    {
      name: 'Supabase PostgreSQL',
      detail: dbCheck?.detail ?? 'Checking the backend…',
      icon: Database,
      status: dbStatusLabel,
      tone: dbStatusTone as 'teal' | 'red' | 'outline',
    },
    {
      name: 'AI extraction & normalization',
      detail: 'Gemini extraction with manual entry fallback',
      icon: Sparkles,
      status: 'Implemented',
      tone: 'teal' as const,
    },
    {
      name: 'Leaflet / OpenStreetMap',
      detail: 'Supplier distance and route context',
      icon: Map,
      status: 'Deferred — schematic map in use',
      tone: 'outline' as const,
    },
    {
      name: 'Supplier APIs',
      detail: 'Availability and confirmation webhooks',
      icon: CloudOff,
      status: 'Not connected',
      tone: 'outline' as const,
    },
  ]

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Workspace"
        title="Settings"
        description="Operational defaults, organization scope and integration status. Preferences are held in this browser session only."
      />

      <DemoBanner>
        Demonstration environment — the workspace scope is a client-side selection, not authentication.
      </DemoBanner>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <form onSubmit={save} className="space-y-4 xl:col-span-2">
          <Panel eyebrow="Workspace profile" title="Plant defaults">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Select
                label="Active organization"
                value={selectedOrganization?.id ?? ''}
                onChange={(event) => setSelectedOrganizationId(event.target.value)}
                hint="Scopes the dashboard, requests, inventory, reservations and activity screens."
                disabled={loading}
              >
                {organizations.map((organization) => (
                  <option key={organization.id} value={organization.id}>
                    {organization.name}
                  </option>
                ))}
              </Select>
              <Select
                label="Display currency"
                value={currency}
                onChange={(event) => setCurrency(event.target.value)}
                hint="Presentation only. Records store INR; no FX conversion is performed."
              >
                <option value="INR">INR — Indian rupee (₹)</option>
                <option value="USD" disabled>
                  USD — available in a later phase
                </option>
              </Select>
              <Input
                label="Default production loss per hour"
                type="number"
                min={0}
                inputMode="numeric"
                value={defaultLoss}
                onChange={(event) => setDefaultLoss(event.target.value)}
                hint="Pre-fills the downtime cost preview on the matching screen."
              />
              <div>
                <span className="label-base">Operational alerts</span>
                <label className="flex items-center gap-2.5 rounded-md border border-slate-200 px-3 py-2">
                  <input
                    type="checkbox"
                    checked={notificationsEnabled}
                    onChange={(event) => setNotificationsEnabled(event.target.checked)}
                    className="size-4 accent-teal-600"
                  />
                  <span className="text-xs text-navy-800">Notify on critical request escalation</span>
                </label>
              </div>
            </div>
            {error ? (
              <Notice tone="warning" className="mt-3">
                Organizations could not be loaded: {error}{' '}
                <button
                  type="button"
                  onClick={reload}
                  className="font-semibold underline underline-offset-2"
                >
                  Try again
                </button>
              </Notice>
            ) : null}
            <div className="mt-4 flex items-center gap-3 border-t border-slate-100 pt-3">
              <Button type="submit" variant="primary" icon={<Save className="size-4" aria-hidden="true" />}>
                Save preferences
              </Button>
              {saved ? (
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-deep">
                  <Check className="size-3.5" aria-hidden="true" />
                  Applied to this demo session only
                </span>
              ) : (
                <span className="text-[11px] text-slate-400">Nothing is persisted to a database.</span>
              )}
            </div>
          </Panel>

          <Panel eyebrow="Live status" title="Integrations" noPadding>
            {health.loading ? (
              <p className="px-4 py-6 text-center text-xs text-slate-400">Checking services…</p>
            ) : health.error ? (
              <div className="p-4">
                <Notice tone="critical" title="Backend unreachable">
                  {health.error} Start the backend with <code>npm run dev</code> inside{' '}
                  <code>backend/</code> and try again.
                </Notice>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {integrations.map((integration) => {
                  const Icon = integration.icon
                  return (
                    <li key={integration.name} className="flex items-center gap-3 px-4 py-3">
                      <span
                        className={cn(
                          'flex size-8 shrink-0 items-center justify-center rounded-md',
                          integration.tone === 'teal'
                            ? 'bg-teal-50 text-teal-deep'
                            : integration.tone === 'red'
                              ? 'bg-red-50 text-critical'
                              : 'bg-slate-100 text-slate-500',
                        )}
                      >
                        <Icon className="size-4" aria-hidden="true" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-navy-900">{integration.name}</p>
                        <p className="mt-0.5 truncate text-[11px] text-slate-500" title={integration.detail}>
                          {integration.detail}
                        </p>
                      </div>
                      <Badge tone={integration.tone} className="shrink-0">
                        {integration.status}
                      </Badge>
                    </li>
                  )
                })}
              </ul>
            )}
            <div className="border-t border-slate-100 px-4 py-2.5">
              <p className="text-[10px] text-slate-400">
                The frontend never holds Supabase credentials. All database access goes through the
                Express backend with the service-role key.
              </p>
            </div>
          </Panel>
        </form>

        <div className="space-y-4">
          <Panel eyebrow="Demo controls" title="Role and organization">
            <div className="space-y-2.5">
              <div className="rounded-md border border-slate-200 p-3">
                <p className="text-xs font-semibold text-navy-900">Organization switcher</p>
                <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
                  Available in the top bar. It scopes the demonstration workspace around one
                  organization. It is not authentication — the backend trusts API callers equally in
                  Phase 2.
                </p>
              </div>
              <div className="rounded-md border border-slate-200 p-3">
                <p className="text-xs font-semibold text-navy-900">Role switcher</p>
                <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
                  Toggles the dashboard between the factory and supplier desk views. Presentation only.
                </p>
              </div>
            </div>
          </Panel>

          <Panel eyebrow="Build" title="Phase 2 foundation">
            <dl className="space-y-2">
              {[
                ['Frontend', 'React 19 · Vite · Tailwind CSS 4'],
                ['Backend', 'Express 5 · TypeScript · Zod · Supabase JS'],
                ['Database', 'Supabase PostgreSQL (service-role, backend only)'],
                ['API', 'GET /health · organizations · parts · inventory · requests · offers · reservations · dashboard · activity'],
                ['Version', '0.2.0'],
              ].map(([label, value]) => (
                <div
                  key={label}
                  className="flex items-baseline justify-between gap-3 border-b border-slate-100 pb-2 last:border-0"
                >
                  <dt className="shrink-0 text-[11px] font-medium text-slate-500">{label}</dt>
                  <dd className="text-right text-[11px] font-semibold text-navy-900">{value}</dd>
                </div>
              ))}
            </dl>
          </Panel>

          <Notice tone="info">
            Reservations change only through the transactional database functions (reserve, cancel,
            confirm, expire). No screen can fake a hold.
          </Notice>
        </div>
      </div>
    </div>
  )
}
