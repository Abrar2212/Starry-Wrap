import type { NavigationItem } from './types'

type AppHeaderProps = {
  navigation: NavigationItem[]
}

export function AppHeader({ navigation }: AppHeaderProps) {
  return (
    <header className="app-header" id="dashboard">
      <div className="app-header__brand">
        <div>
          <p className="app-header__eyebrow">Starry Warp</p>
         
        </div>
       
      </div>

      <div className="app-header__toolbar">
        <nav className="top-nav" aria-label="Primary">
          {navigation.map((item) => (
            <a
              key={item.label}
              className={item.active ? 'top-nav__link top-nav__link--active' : 'top-nav__link'}
              href={item.href}
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="search-chip" role="search">
          <span aria-hidden="true">⌕</span>
          <input type="text" placeholder="Search products..." />
        </div>

        <div className="toolbar-actions" aria-label="Quick actions">
          <button type="button">Notifications</button>
          <button type="button">Settings</button>
          <button type="button" className="button-primary">
            Quick Update
          </button>
        </div>
      </div>
    </header>
  )
}
