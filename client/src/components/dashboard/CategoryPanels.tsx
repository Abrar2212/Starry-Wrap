import { useState } from 'react'

type Category = { id: string; name: string }
type Props = { categories: Category[]; onProductAdded: (id: string) => void }

export function CategoryPanels({ categories, onProductAdded }: Props) {
  const [message, setMessage] = useState('')
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setMessage('')
    const form = new FormData(event.currentTarget)
    const response = await fetch('/api/inventory/products', { method: 'POST', body: form })
    const body = await response.json()
    setMessage(response.ok ? 'Product added to inventory.' : body.message ?? 'Unable to add product.')
    if (response.ok) { event.currentTarget.reset(); onProductAdded(body.id) }
  }
  return <section className="category-column" aria-label="Add inventory item">
    <article className="panel panel--meta" id="categories">
      <h2>Add inventory item</h2>
      <form className="stock-form" onSubmit={submit}>
        <label><span>Item name</span><input name="name" minLength={2} placeholder="e.g. Moon Cat Keyring" required /></label>
        <div className="stock-form__grid">
          <label><span>Selling price</span><input name="price" type="number" min="0" step="0.01" defaultValue="0" required /></label>
          <label><span>Restock level</span><input name="minimumStock" type="number" min="0" defaultValue="5" required /></label>
        </div>
        <label><span>Category</span><select name="categoryId" defaultValue=""><option value="">Uncategorized</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
        <label><span>Description</span><textarea name="description" rows={2} placeholder="Colour, material, collection..." /></label>
        <label><span>Product photos (up to 5)</span><input name="images" type="file" accept="image/*" multiple /></label>
        <button className="button-primary" type="submit">Add product</button>
        {message && <span role="status">{message}</span>}
      </form>
    </article>
    <article className="panel panel--meta"><h2>Product categories</h2><div className="tag-list">{categories.map((category) => <span className="tag" key={category.id}>{category.name}</span>)}</div></article>
    <article className="panel panel--alert"><div className="panel__alert-content"><h2>Restock alerts</h2><p>Products at or below their restock level are marked on the live inventory dashboard.</p><div className="alert-meter" aria-hidden="true"><div className="alert-meter__fill" /></div></div></article>
  </section>
}
