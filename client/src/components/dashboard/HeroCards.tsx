export function HeroCards() {
  return (
    <section className="hero-cards" aria-label="Key workflows">
      <article className="hero-card hero-card--featured">
        <p className="hero-card__label">Admin workspace</p>
        <h2>JWT auth, product CRUD, and stock management in one place.</h2>
        <p>
          Built on Express, TypeScript, Prisma, and PostgreSQL with a layered
          structure that stays maintainable as the system grows.
        </p>
      </article>

      <article className="hero-card">
        <p className="hero-card__label">Customer catalog</p>
        <h2>Fast browsing with filters, pagination, and product details.</h2>
        <p>
          The frontend is organized for reusable cards, responsive navigation,
          and scalable feature modules.
        </p>
      </article>
    </section>
  )
}
