import { Link, NavLink, useNavigate } from 'react-router-dom'
import { useAuthStore, useCartStore } from '../../lib/store'
import { useUnreadCount } from '../../lib/messages'

const PAGES = [
  { to: '/professionnelles', label: 'Professionnelles' },
  { to: '/carte', label: 'Carte' },
  { to: '/boutique', label: 'Boutique' },
]

const pageLink = ({ isActive }: { isActive: boolean }) =>
  isActive ? 'text-taupe font-medium' : 'text-anthracite/70 hover:text-anthracite transition-colors'

export default function Navbar() {
  const { user, logout } = useAuthStore()
  const cartItems = useCartStore((s) => s.items)
  const unread = useUnreadCount()
  const navigate = useNavigate()

  const cartCount = cartItems.reduce((n, i) => n + i.quantity, 0)

  function handleLogout() {
    logout()
    navigate('/')
  }

  return (
    <header className="bg-white/90 backdrop-blur-sm border-b border-rose/30 sticky top-0 z-50">
      <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
        <Link to="/" className="font-serif text-2xl text-anthracite tracking-wide">
          Zuri
        </Link>

        <nav className="hidden md:flex items-center gap-6 text-sm font-sans">
          {PAGES.map((p) => (
            <NavLink key={p.to} to={p.to} className={pageLink}>{p.label}</NavLink>
          ))}
        </nav>

        <div className="flex items-center gap-1 sm:gap-3">
          {/* Panier */}
          <Link to="/panier" className="relative p-2 hover:bg-rose rounded-xl transition-colors">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
                d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
            </svg>
            {cartCount > 0 && (
              <span className="absolute -top-1 -right-1 bg-taupe text-white text-[10px] w-4 h-4 rounded-full flex items-center justify-center font-medium">
                {cartCount}
              </span>
            )}
          </Link>

          {user ? (
            <div className="flex items-center gap-1 sm:gap-2">
              {(user.role === 'CLIENT' || user.role === 'PRO') && (
                <Link to="/messages" className="btn-ghost text-xs relative !px-2 sm:!px-4 whitespace-nowrap">
                  Messages
                  {unread > 0 && (
                    <span className="absolute -top-1 -right-1 bg-taupe text-white text-[10px] min-w-[1rem] h-4 px-1 rounded-full flex items-center justify-center font-medium">
                      {unread > 9 ? '9+' : unread}
                    </span>
                  )}
                </Link>
              )}
              {user.role === 'CLIENT' && (
                <Link to="/mes-rendez-vous" className="btn-ghost text-xs !px-2 sm:!px-4 whitespace-nowrap">
                  Mes RDV
                </Link>
              )}
              {user.role === 'PRO' && (
                <Link to="/pro/dashboard" className="btn-ghost text-xs !px-2 sm:!px-4 whitespace-nowrap">
                  Mon espace
                </Link>
              )}
              {user.role === 'ADMIN' && (
                <Link to="/admin" className="btn-ghost text-xs !px-2 sm:!px-4 whitespace-nowrap">
                  Admin
                </Link>
              )}
              <button onClick={handleLogout} aria-label="Déconnexion" className="btn-secondary text-xs !px-2 sm:!px-6">
                <span className="hidden sm:inline">Déconnexion</span>
                <svg className="w-4 h-4 sm:hidden" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
                    d="M17 16l4-4m0 0l-4-4m4 4H9m4 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                </svg>
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link to="/connexion" className="btn-ghost text-xs">
                Connexion
              </Link>
              <Link to="/inscription" className="btn-primary text-xs">
                S'inscrire
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* Sur téléphone, les pages passent sur une deuxième ligne */}
      <nav aria-label="Pages" className="md:hidden flex justify-around border-t border-rose/30 px-2 text-sm font-sans">
        {PAGES.map((p) => (
          <NavLink key={p.to} to={p.to} className={(s) => `${pageLink(s)} px-3 py-3`}>{p.label}</NavLink>
        ))}
      </nav>
    </header>
  )
}
