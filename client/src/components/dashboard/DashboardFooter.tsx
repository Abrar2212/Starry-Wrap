export function DashboardFooter() {
  return (
    <footer className="dashboard-footer">
      <div className="dashboard-footer__inner">
        <div>
          <strong>Starry Wrap</strong>
          <p>Inventory &amp; catalog operations dashboard.</p>
        </div>
        <nav aria-label="Footer links">
          <a href="#dashboard">Overview</a>
          <a href="#all-products">Catalog</a>
          <a href="#add-category">Categories</a>
        </nav>
      </div>
    </footer>
  )
}
