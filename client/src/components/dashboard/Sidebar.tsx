import type { NavigationItem } from './types'

type SidebarProps = {
  navigation: NavigationItem[]
}

export function Sidebar({ navigation }: SidebarProps) {
  return (
    <aside className="sidebar" aria-label="Inventory sections">
      <div className="sidebar__workspace">
        <div className="sidebar__workspace-badge">MW</div>
        <div>
          <p className="sidebar__workspace-title">Main Warehouse</p>
          <p className="sidebar__workspace-subtitle">Central hub</p>
        </div>
      </div>

      <nav className="sidebar__nav">
        {navigation.map((item) => (
          <a
            key={item.label}
            className={item.active ? 'sidebar__link sidebar__link--active' : 'sidebar__link'}
            href={item.href}
          >
            <span aria-hidden="true" className="sidebar__link-icon">
              •
            </span>
            {item.label}
          </a>
        ))}
      </nav>

      <div className="sidebar__footer">
        <a className="sidebar__footer-link" href="#support">
          Support
        </a>
        <button type="button" className="sidebar__sign-out">
          Sign out
        </button>
      </div>
    </aside>
  )
}
