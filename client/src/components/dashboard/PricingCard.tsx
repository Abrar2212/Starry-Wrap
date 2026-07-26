import type { InventoryProduct } from './types'

export function PricingCard({ product }: { product: InventoryProduct | null }) {
  return <section className="panel panel--pricing" aria-labelledby="pricing-title">
    <div className="panel__title-row"><h2 id="pricing-title">Item value</h2><span aria-hidden="true">✦</span></div>
    <div className="pricing-chart" aria-hidden="true"><span style={{ height: '50%' }} /><span style={{ height: '64%' }} /><span style={{ height: '58%' }} /><span style={{ height: '78%' }} /><span style={{ height: '88%' }} /><span style={{ height: '92%' }} /></div>
    <div className="pricing-summary">
      <div><span>Current retail</span><strong>৳{Number(product?.price ?? 0).toFixed(2)}</strong></div>
      <div><span>Stock value</span><strong>৳{(Number(product?.price ?? 0) * Number(product?.stock ?? 0)).toFixed(2)}</strong></div>
    </div>
    <p className="panel__description">Prices and quantities are stored in your inventory database.</p>
  </section>
}
