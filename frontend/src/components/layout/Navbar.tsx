import { Link, NavLink, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuthStore, useCartStore } from '../../lib/store'
import { useUnreadCount } from '../../lib/messages'
import { useAppointmentUpdates, usePendingRequests } from '../../lib/appointments'
import { LABELS, SPECIALTIES } from '../ui/SpecialtyBadge'
import SearchBar from '../pro/SearchBar'

const PAGES = [
  { to: '/professionnelles', label: 'Prendre rendez-vous' },
  { to: '/carte', label: 'Carte' },
  { to: '/boutique', label: 'Boutique' },
]

const pageLink = ({ isActive }: { isActive: boolean }) =>
  isActive ? 'text-gold font-medium' : 'hover:text-gold transition-colors'

const counter = 'absolute -top-1 -right-1 bg-gold text-white text-[11px] min-w-[1.125rem] h-[1.125rem] px-1 rounded-full flex items-center justify-center font-medium'
const userLink = 'btn-ghost relative !px-2 sm:!px-3 whitespace-nowrap'

export default function Navbar() {
  const { user, logout } = useAuthStore()
  const cartItems = useCartStore((s) => s.items)
  const unread = useUnreadCount()
  const requests = usePendingRequests() ?? 0
  const answers = useAppointmentUpdates().length
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [params] = useSearchParams()

  const cartCount = cartItems.reduce((n, i) => n + i.quantity, 0)
  // Sur la page de recherche, la barre de recherche prend la place des rubriques
  const onResults = pathname === '/professionnelles'

  function handleLogout() {
    logout()
    navigate('/')
  }

  return (
    <>
      <header className="bg-white border-b border-line sticky top-0 z-50">
        <div className="max-w-[85rem] mx-auto px-4 md:px-6 h-16 flex items-center gap-3 md:gap-7">
          <Link to="/" className="font-logo text-[2.1rem] leading-none pb-1">Zuri</Link>

          {onResults ? (
            <SearchBar compact />
          ) : (
            <nav aria-label="Rubriques" className="hidden lg:flex items-center gap-5 text-[15px]">
              {SPECIALTIES.map((s) => (
                <Link key={s} to={`/professionnelles?specialty=${s}`} className="hover:text-gold transition-colors">{LABELS[s]}</Link>
              ))}
              <NavLink to="/boutique" className={pageLink}>Boutique</NavLink>
            </nav>
          )}

          {/* Pendant une recherche sur téléphone, seule la recherche reste en haut */}
          <div className={`ml-auto items-center gap-1 sm:gap-2 ${onResults ? 'hidden md:flex' : 'flex'}`}>
            {(cartCount > 0 || pathname === '/boutique') && (
              <Link to="/panier" aria-label={`Panier, ${cartCount} article${cartCount > 1 ? 's' : ''}`} className="btn-ghost relative !px-2">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
                    d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
                </svg>
                {cartCount > 0 && <span className={counter}>{cartCount}</span>}
              </Link>
            )}

            {user ? (
              <>
                {user.role !== 'ADMIN' && (
                  <Link to="/messages" className={userLink}>
                    Messages
                    {unread > 0 && <span className={counter}>{unread > 9 ? '9+' : unread}</span>}
                  </Link>
                )}
                {user.role === 'CLIENT' && (
                  <Link to="/mes-rendez-vous" className={userLink}
                    aria-label={answers > 0 ? `Mes rendez-vous, ${answers} réponse${answers > 1 ? 's' : ''}` : undefined}>
                    Mes RDV
                    {answers > 0 && <span className={counter}>{answers > 9 ? '9+' : answers}</span>}
                  </Link>
                )}
                {user.role === 'PRO' && (
                  <Link to="/pro/dashboard" className={userLink}
                    aria-label={requests > 0 ? `Mon espace, ${requests} demande${requests > 1 ? 's' : ''} de rendez-vous` : undefined}>
                    Mon espace
                    {requests > 0 && <span className={counter}>{requests > 9 ? '9+' : requests}</span>}
                  </Link>
                )}
                {user.role === 'ADMIN' && <Link to="/admin" className={userLink}>Admin</Link>}
                <button onClick={handleLogout} aria-label="Déconnexion" title="Déconnexion" className="btn-mute !px-3">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75}
                      d="M17 16l4-4m0 0l-4-4m4 4H9m4 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                  </svg>
                </button>
              </>
            ) : (
              <>
                <Link to="/inscription?role=pro" className="btn-mute hidden md:inline-flex whitespace-nowrap">Je suis professionnelle</Link>
                <Link to="/inscription" className="btn-ghost md:hidden">S'inscrire</Link>
                <Link to="/connexion" className="btn-primary">Connexion</Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Sur téléphone et tablette, les pages passent sur une deuxième ligne, qui défile avec la page */}
      <nav aria-label="Pages" className="lg:hidden flex justify-around border-b border-line px-2 text-[15px]">
        {PAGES.map((p) => {
          const onMap = onResults && params.get('vue') === 'carte'
          const isActive = p.to === '/carte' ? onMap : pathname === p.to && !onMap
          return <Link key={p.to} to={p.to} aria-current={isActive ? 'page' : undefined} className={`${pageLink({ isActive })} px-3 py-3 whitespace-nowrap`}>{p.label}</Link>
        })}
      </nav>
    </>
  )
}
