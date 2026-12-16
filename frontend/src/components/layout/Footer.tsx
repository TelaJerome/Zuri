import { Link } from 'react-router-dom'
import { LABELS, SPECIALTIES } from '../ui/SpecialtyBadge'

export default function Footer() {
  return (
    <footer className="border-t border-line text-sm text-soft">
      <div className="max-w-6xl mx-auto px-5 md:px-6 pt-12 pb-24 grid grid-cols-2 md:grid-cols-4 gap-8">
        <div className="col-span-2 md:col-span-1">
          <p className="font-logo text-3xl text-anthracite mb-2">Zuri</p>
          <p className="max-w-[28ch]">La plateforme qui met en relation les clientes avec les professionnelles de la beauté.</p>
        </div>
        <FooterList title="Trouver une pro">
          {SPECIALTIES.map((s) => <Link key={s} to={`/professionnelles?specialty=${s}`}>{LABELS[s]}</Link>)}
        </FooterList>
        <FooterList title="Découvrir">
          <Link to="/carte">Carte</Link>
          <Link to="/boutique">Boutique</Link>
        </FooterList>
        <FooterList title="Professionnelles">
          <Link to="/inscription?role=pro">Créer mon espace pro</Link>
          <a href="https://www.autoentrepreneur.urssaf.fr" target="_blank" rel="noopener noreferrer">Créer son statut auto-entrepreneur</a>
        </FooterList>
        <p className="col-span-full text-xs">© {new Date().getFullYear()} Zuri, tous droits réservés</p>
      </div>
    </footer>
  )
}

function FooterList({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h4 className="text-anthracite font-medium mb-3">{title}</h4>
      <div className="flex flex-col items-start gap-2 [&>a:hover]:text-anthracite">{children}</div>
    </div>
  )
}
