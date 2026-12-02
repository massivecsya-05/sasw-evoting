import { Link, NavLink, Outlet } from 'react-router-dom'
import { configError, isDemoMode } from '../lib/config'

function NoticeBanner() {
  if (isDemoMode) {
    return (
      <div className="notice-banner" role="status">
        <span className="notice-banner__tag">Preview</span>
        Sample data only — connect Supabase to run the real election.
      </div>
    )
  }
  if (configError && import.meta.env.DEV) {
    return (
      <div className="notice-banner" role="status">
        <span className="notice-banner__tag">Setup</span>
        {configError}
      </div>
    )
  }
  return null
}

export function Layout() {
  return (
    <div className="app">
      <header className="site-header">
        <div className="shell site-header__inner">
          <Link to="/" className="brand" aria-label="SASW Elections home">
            <img className="brand__mark" src="/images/dmi-crest.jpg" alt="" />
            <span className="brand__text">
              <span className="brand__title">SASW Elections</span>
              <span className="brand__sub">DMI LL Campus</span>
            </span>
          </Link>
          <nav className="site-nav" aria-label="Primary">
            <NavLink to="/" end>
              Home
            </NavLink>
            <NavLink to="/results">Results</NavLink>
            <NavLink to="/vote" className="nav-cta">
              Vote
            </NavLink>
          </nav>
        </div>
      </header>

      <NoticeBanner />

      <main className="site-main">
        <Outlet />
      </main>

      <footer className="site-footer">
        <div className="shell footer-inner">
          <span>Student Association of Social Workers · DMI LL Campus</span>
          <Link to="/results">Results</Link>
        </div>
      </footer>
    </div>
  )
}
