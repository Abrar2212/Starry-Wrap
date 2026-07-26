import { useCallback, useEffect, useMemo, useState } from 'react'
import { DashboardFooter } from './DashboardFooter'
import { MetricsGrid } from './MetricsGrid'
import { ProductOverview } from './ProductOverview'
import { PricingCard } from './PricingCard'
import { Sidebar } from './Sidebar'
import { CategoryPanels } from './CategoryPanels'
import { TransactionsTable } from './TransactionsTable'
import { AllProductsTable } from './AllProductsTable'
import { AppHeader } from './AppHeader'
import { sidebarNavigation, topNavigation } from './dashboard-data'
import type { InventoryProduct, Metric, Transaction } from './types'

export function DashboardLayout() {
  const [products, setProducts] = useState<InventoryProduct[]>([])
  const [categories, setCategories] = useState<{ id: string; name: string }[]>([])
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [selectedId, setSelectedId] = useState('')
  const loadInventory = useCallback(async () => {
    const [productResponse, categoryResponse, dashboardResponse] = await Promise.all([fetch('/api/inventory/products'), fetch('/api/inventory/categories'), fetch('/api/dashboard')])
    const nextProducts = await productResponse.json() as InventoryProduct[]
    setProducts(nextProducts); setCategories(await categoryResponse.json())
    setSelectedId((current) => current || nextProducts[0]?.id || '')
    if (dashboardResponse.ok) {
      const dashboard = await dashboardResponse.json()
      setTransactions(dashboard.movements.map((movement: { dateTime: string; action: string; productName: string; quantity: number; balance: number }) => ({ dateTime: new Date(movement.dateTime).toLocaleString(), action: `${movement.productName}: ${movement.action}`, userInitials: 'SW', userName: 'Inventory', change: `${movement.quantity > 0 ? '+' : ''}${movement.quantity} units`, balance: String(movement.balance), variant: movement.quantity >= 0 ? 'up' : 'down' })))
    }
  }, [])
  useEffect(() => { void loadInventory() }, [loadInventory])
  useEffect(() => { const timer = window.setInterval(() => void loadInventory(), 5000); return () => window.clearInterval(timer) }, [loadInventory])
  const selectedProduct = products.find((product) => product.id === selectedId) ?? products[0] ?? null
  const metrics: Metric[] = useMemo(() => [
    { label: 'Items in stock', value: `${products.reduce((sum, product) => sum + product.stock, 0)} units` },
    { label: 'Products', value: String(products.length) },
    { label: 'Low stock', value: String(products.filter((product) => product.stock <= product.minimumStock).length) },
    { label: 'Categories', value: String(categories.length) },
  ], [products, categories])
  return <div className="dashboard-shell"><AppHeader navigation={topNavigation} /><Sidebar navigation={sidebarNavigation} />
    <main className="dashboard-main"><div className="dashboard-main__inner">
      <div className="dashboard-breadcrumbs" aria-label="Breadcrumb"><span>Inventory</span><span>Toys &amp; gifts</span><strong>{selectedProduct?.name ?? 'New inventory'}</strong></div>
      <div className="dashboard-grid">
        <div className="dashboard-grid__span-8"><ProductOverview product={selectedProduct} onImagesUpdated={() => void loadInventory()} /></div>
        <div className="dashboard-grid__span-4"><PricingCard product={selectedProduct} /></div>
        <div className="dashboard-grid__span-12"><CategoryPanels categories={categories} onProductAdded={(id) => { setSelectedId(id); void loadInventory() }} /></div>
        <div className="dashboard-grid__span-12"><MetricsGrid metrics={metrics} /></div>
        <div className="dashboard-grid__span-12"><TransactionsTable transactions={transactions} /></div>
        <div className="dashboard-grid__span-12"><AllProductsTable products={products} categories={categories} onSelect={setSelectedId} /></div>
      </div>
    </div></main><DashboardFooter />
  </div>
}
