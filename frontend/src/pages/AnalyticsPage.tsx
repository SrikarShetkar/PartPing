import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Info, Timer, TrendingUp, Wallet } from 'lucide-react'
import { PageHeader } from '../components/ui/PageHeader'
import { Panel } from '../components/ui/Panel'
import { Badge } from '../components/ui/Badge'
import { DemoBanner } from '../components/ui/DemoBanner'
import { StatCard } from '../components/ui/StatCard'
import { weeklyImpact } from '../data/demo'
import { formatDecimal, formatINRCompact, formatNumber } from '../utils/format'

const tooltipStyle = {
  contentStyle: {
    border: '1px solid #e2e8f0',
    borderRadius: 6,
    fontSize: 12,
    boxShadow: '0 4px 12px rgba(16,28,43,0.08)',
  },
  cursor: { fill: 'rgba(13,148,136,0.06)' },
}

export function AnalyticsPage() {
  const totals = weeklyImpact.reduce(
    (acc, week) => ({
      requests: acc.requests + week.requests,
      fulfilled: acc.fulfilled + week.fulfilled,
      avoidedCost: acc.avoidedCost + week.avoidedCost,
      avoidedHours: acc.avoidedHours + week.avoidedHours,
    }),
    { requests: 0, fulfilled: 0, avoidedCost: 0, avoidedHours: 0 },
  )

  const fulfilmentRate = (totals.fulfilled / totals.requests) * 100
  const medianMatch = [...weeklyImpact].map((week) => week.timeToMatchMin).sort((a, b) => a - b)[3]
  const latest = weeklyImpact[weeklyImpact.length - 1]

  const timeToMatchData = weeklyImpact.map((week) => ({
    week: week.week,
    minutes: week.timeToMatchMin,
  }))

  const fulfilmentData = weeklyImpact.map((week) => ({
    week: week.week,
    requested: week.requests,
    fulfilled: week.fulfilled,
    rate: Math.round((week.fulfilled / week.requests) * 100),
  }))

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Operational impact"
        title="Impact Analytics"
        description="Measured workflow metrics are separated from estimated economic impact. Nothing on this page is a live backend aggregate — the series are synthetic."
      />

      <DemoBanner>
        This page still shows illustrative synthetic series — measured aggregates arrive with
        Phase 5 reporting. The counts on the Command Center are real database figures.
      </DemoBanner>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Median time to match"
          value={`${medianMatch} min`}
          icon={Timer}
          tone="teal"
          hint="Measured from demo logs"
          badge={<Badge tone="teal">Measured</Badge>}
        />
        <StatCard
          label="Time to confirmation"
          value="3.1 hrs"
          icon={TrendingUp}
          tone="default"
          hint="Latest week · median"
          badge={<Badge tone="teal">Measured</Badge>}
        />
        <StatCard
          label="Request fulfilment rate"
          value={`${formatDecimal(fulfilmentRate, 1)}%`}
          icon={TrendingUp}
          tone="amber"
          hint={`${totals.fulfilled} of ${totals.requests} demo requests`}
          badge={<Badge tone="teal">Measured</Badge>}
        />
        <StatCard
          label="Downtime hours avoided"
          value={formatNumber(totals.avoidedHours)}
          icon={Wallet}
          tone="teal"
          hint="Estimated across 8 weeks"
          badge={<Badge tone="amber">Estimated</Badge>}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <div className="space-y-4 xl:col-span-2">
          <Panel
            eyebrow="Estimated economic impact"
            title="Downtime cost avoided by week"
            action={<Badge tone="amber">Estimate</Badge>}
          >
            <div className="mb-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <p className="text-2xl font-semibold tracking-tight text-navy-900 tabular-nums">
                {formatINRCompact(totals.avoidedCost)}
              </p>
              <p className="text-xs text-slate-500">estimated across 8 weeks of demo activity</p>
            </div>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weeklyImpact} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke="#e2e8f0" strokeDasharray="3 3" />
                  <XAxis dataKey="week" tickLine={false} axisLine={false} tick={{ fontSize: 10, fill: '#64748b' }} />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    width={44}
                    tick={{ fontSize: 10, fill: '#64748b' }}
                    tickFormatter={(value: number) =>
                      value === 0 ? '0' : value >= 1_00_000 ? `${(value / 1_00_000).toFixed(1)}L` : `${Math.round(value / 1000)}k`
                    }
                  />
                  <Tooltip
                    {...tooltipStyle}
                    formatter={(value) => [formatINRCompact(Number(value)), 'Est. cost avoided']}
                    labelFormatter={(label) => `Week ${label}`}
                  />
                  <Bar dataKey="avoidedCost" fill="#F59E0B" radius={[3, 3, 0, 0]} maxBarSize={28} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <p className="mt-2 text-[10px] leading-relaxed text-slate-400">
              Estimated as avoided downtime hours × the production-loss rate recorded on each request.
              Synthetic values; not an audited financial figure.
            </p>
          </Panel>

          <Panel
            eyebrow="Measured workflow speed"
            title="Time to first compatible match"
            action={<Badge tone="teal">Measured</Badge>}
          >
            <div className="mb-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <p className="text-2xl font-semibold tracking-tight text-navy-900 tabular-nums">{medianMatch} min</p>
              <p className="text-xs text-slate-500">median across the 8-week demo series</p>
            </div>
            <div className="h-48 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={timeToMatchData} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke="#e2e8f0" strokeDasharray="3 3" />
                  <XAxis dataKey="week" tickLine={false} axisLine={false} tick={{ fontSize: 10, fill: '#64748b' }} />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    width={32}
                    domain={[0, 20]}
                    tick={{ fontSize: 10, fill: '#64748b' }}
                    tickFormatter={(value: number) => `${value}m`}
                  />
                  <Tooltip
                    {...tooltipStyle}
                    formatter={(value) => [`${value} min`, 'Time to match']}
                    labelFormatter={(label) => `Week ${label}`}
                  />
                  <Line
                    type="monotone"
                    dataKey="minutes"
                    stroke="#0D9488"
                    strokeWidth={2}
                    dot={{ r: 3, fill: '#0D9488', strokeWidth: 0 }}
                    activeDot={{ r: 4 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </Panel>

          <Panel
            eyebrow="Fulfilment"
            title="Requests raised vs fulfilled"
            action={<Badge tone="teal">Measured</Badge>}
          >
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={fulfilmentData} margin={{ top: 4, right: 4, left: 0, bottom: 0 }} barGap={2}>
                  <CartesianGrid vertical={false} stroke="#e2e8f0" strokeDasharray="3 3" />
                  <XAxis dataKey="week" tickLine={false} axisLine={false} tick={{ fontSize: 10, fill: '#64748b' }} />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    width={28}
                    tick={{ fontSize: 10, fill: '#64748b' }}
                  />
                  <Tooltip {...tooltipStyle} cursor={{ fill: 'rgba(16,28,43,0.03)' }} />
                  <Bar dataKey="requested" fill="#CBD5E1" radius={[3, 3, 0, 0]} maxBarSize={16} name="Requests raised" />
                  <Bar dataKey="fulfilled" radius={[3, 3, 0, 0]} maxBarSize={16} name="Fulfilled">
                    {fulfilmentData.map((entry) => (
                      <Cell key={entry.week} fill={entry.rate >= 85 ? '#0D9488' : '#F59E0B'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[10px] text-slate-500">
              <span className="inline-flex items-center gap-1">
                <span className="size-2 rounded-sm bg-slate-300" aria-hidden="true" /> Requests raised
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="size-2 rounded-sm bg-teal-brand" aria-hidden="true" /> Fulfilled (≥85%)
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="size-2 rounded-sm bg-amber-brand" aria-hidden="true" /> Fulfilled (&lt;85%)
              </span>
            </div>
          </Panel>
        </div>

        <div className="space-y-4">
          <Panel eyebrow="Estimated impact" title="Economic model">
            <div className="space-y-3">
              <div>
                <p className="text-[11px] font-medium text-slate-500">Estimated cost avoided</p>
                <p className="mt-1 text-xl font-semibold text-navy-900 tabular-nums">
                  {formatINRCompact(totals.avoidedCost)}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-medium text-slate-500">Estimated hours avoided</p>
                <p className="mt-1 text-xl font-semibold text-navy-900 tabular-nums">
                  {formatNumber(totals.avoidedHours)} h
                </p>
              </div>
              <div className="rounded-md bg-slate-50 px-3 py-2.5">
                <p className="font-mono text-[10px] leading-relaxed text-navy-800">
                  cost avoided = Σ (downtime hours avoided × production loss / hour)
                </p>
                <p className="mt-1.5 text-[10px] leading-relaxed text-slate-500">
                  Each request carries a plant-supplied loss rate. Estimates exclude scrap, overtime and
                  contractual penalties.
                </p>
              </div>
              <p className="text-[10px] leading-relaxed text-slate-400">
                This is a directional estimate, not an audited saving. Measured metrics come from workflow
                timestamps; economic impact is modelled from them.
              </p>
            </div>
          </Panel>

          <Panel eyebrow="This week" title="Latest demo week">
            <dl className="space-y-2.5">
              {[
                ['Requests raised', String(latest.requests)],
                ['Fulfilled', String(latest.fulfilled)],
                ['Time to match', `${latest.timeToMatchMin} min`],
                ['Est. cost avoided', formatINRCompact(latest.avoidedCost)],
                ['Est. hours avoided', `${latest.avoidedHours} h`],
              ].map(([label, value]) => (
                <div key={label} className="flex items-baseline justify-between gap-3 border-b border-slate-100 pb-2 last:border-0">
                  <dt className="text-[11px] font-medium text-slate-500">{label}</dt>
                  <dd className="text-xs font-semibold text-navy-900 tabular-nums">{value}</dd>
                </div>
              ))}
            </dl>
          </Panel>

          <Panel noPadding bodyClassName="p-3">
            <div className="flex items-start gap-2">
              <Info className="mt-0.5 size-3.5 shrink-0 text-teal-brand" aria-hidden="true" />
              <p className="text-[11px] leading-relaxed text-slate-500">
                Phase 2 will replace synthetic series with persisted workflow events. Metric definitions will
                remain stable so dashboards do not change meaning between phases.
              </p>
            </div>
          </Panel>
        </div>
      </div>
    </div>
  )
}
