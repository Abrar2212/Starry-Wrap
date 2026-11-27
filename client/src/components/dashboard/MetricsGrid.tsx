import type { Metric } from './types'

type MetricsGridProps = {
  metrics: Metric[]
}

export function MetricsGrid({ metrics }: MetricsGridProps) {
  return (
    <section className="metrics-grid" aria-label="Inventory metrics">
      {metrics.map((metric) => (
        <article
          className={`metric-card ${metric.tone === 'crimson' ? 'metric-card--crimson' : ''}`}
          key={metric.label}
        >
          <span>{metric.label}</span>
          <strong>{metric.value}</strong>
        </article>
      ))}
    </section>
  )
}
