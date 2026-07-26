import { useMemo, useState } from 'react'
import type { InventoryProduct } from './types'

type Props = { products: InventoryProduct[]; categories: { id: string; name: string }[]; onSelect: (id: string) => void }

export function AllProductsTable({ products, categories, onSelect }: Props) {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('')
  const visibleProducts = useMemo(() => products.filter((product) =>
    product.name.toLowerCase().includes(query.toLowerCase()) && (!category || product.categoryName === category),
  ), [products, query, category])
  return <section className="panel panel--table" id="inventory" aria-labelledby="products-title">
    <div className="panel__title-row"><h2 id="products-title">All products</h2><span>{visibleProducts.length} shown</span></div>
    <div className="product-filters">
      <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Filter by product name..." />
      <select value={category} onChange={(event) => setCategory(event.target.value)}><option value="">All categories</option>{categories.map((item) => <option key={item.id} value={item.name}>{item.name}</option>)}</select>
    </div>
    <div className="table-wrap"><table><thead><tr><th>Photo</th><th>Product</th><th>Category</th><th>Price</th><th>In stock</th><th>Status</th></tr></thead>
      <tbody>{visibleProducts.map((product) => <tr key={product.id} className="product-row" onClick={() => onSelect(product.id)}>
        <td>{product.images[0] ? <div className="product-photo-cell"><img className="product-thumb" src={product.images[0]} alt={`${product.name} thumbnail`} /><small>{product.images.length} photo{product.images.length === 1 ? '' : 's'}</small></div> : <span className="product-thumb product-thumb--empty">✦</span>}</td>
        <td><strong>{product.name}</strong><br /><small>{product.description || 'No description'}</small></td><td>{product.categoryName ?? 'Uncategorized'}</td><td>৳{Number(product.price).toFixed(2)}</td><td>{product.stock}</td><td className={product.stock <= product.minimumStock ? 'negative' : 'positive'}>{product.stock <= product.minimumStock ? 'Restock' : 'In stock'}</td>
      </tr>)}{visibleProducts.length === 0 && <tr><td colSpan={6}>No products match this filter.</td></tr>}</tbody>
    </table></div>
  </section>
}
