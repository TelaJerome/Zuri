import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api, { DEMO_PREVIEW } from '../lib/api'
import { demoProsFor } from '../lib/demoPros'
import { HERO_PHOTO, PRO_PHOTO, SHOP_PHOTO, SPECIALTY_PHOTOS } from '../lib/photos'
import { ProProfile } from '../types'
import { LABELS, SPECIALTIES } from '../components/ui/SpecialtyBadge'
import SearchBar from '../components/pro/SearchBar'
import ProCard from '../components/pro/ProCard'

const FADE = '[mask-image:linear-gradient(#000_62%,transparent)] md:[mask-image:linear-gradient(90deg,transparent,#000_40%)]'
const wrap = 'max-w-6xl mx-auto px-5 md:px-6'
const title = 'text-3xl md:text-[2.5rem] leading-tight'

export default function Home() {
  const [pros, setPros] = useState<ProProfile[]>([])

  useEffect(() => {
    // Sans réponse du serveur, l'accueil s'affiche simplement sans cette partie
    // En aperçu démo, une pro fictive de chaque catégorie complète la sélection
    const demo = DEMO_PREVIEW ? demoProsFor({}).filter((_, i) => i % 5 === 0) : []
    api.get<ProProfile[]>('/pros')
      .then(({ data }) => setPros([...data, ...demo].slice(0, 6)))
      .catch(() => setPros(demo.slice(0, 6)))
  }, [])

  return (
    <div>
      <section className="relative bg-[#E7B7BC] overflow-hidden">
        <div className="absolute inset-x-0 top-0 h-[330px] md:h-auto md:inset-y-0 md:left-[44%]">
          <img src={HERO_PHOTO} alt="" className={`w-full h-full object-cover object-[50%_22%] ${FADE}`} />
        </div>
        <div className={`${wrap} relative pt-[300px] pb-8 md:py-14 md:min-h-[min(600px,78vh)] flex flex-col justify-center`}>
          <h1 className="text-[2.5rem] md:text-[clamp(3rem,5.4vw,4.3rem)] leading-[1.04] max-w-[11ch]">
            Votre beauté, entre de bonnes mains
          </h1>
          <p className="md:text-lg mt-3 md:mt-5 mb-6 md:mb-8 max-w-[36ch]">
            Trouvez une professionnelle près de chez vous et réservez en ligne, à toute heure.
          </p>
          <SearchBar />
        </div>
      </section>

      <section className={`${wrap} py-14 md:py-20`}>
        <h2 className={`${title} mb-8`}>De quoi avez-vous envie ?</h2>
        <div className="flex md:grid md:grid-cols-5 gap-4 overflow-x-auto -mx-5 px-5 md:mx-0 md:px-0 pb-2 snap-x scroll-px-5 md:scroll-px-0 no-scrollbar">
          {SPECIALTIES.map((s) => (
            <Link key={s} to={`/professionnelles?specialty=${s}`} className="group shrink-0 w-[42%] md:w-auto snap-start">
              <div className="aspect-[3/4] rounded-xl overflow-hidden bg-fog mb-3">
                <img src={SPECIALTY_PHOTOS[s]} alt="" loading="lazy" className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
              </div>
              <span className="text-[17px] font-medium">{LABELS[s]}</span>
            </Link>
          ))}
        </div>
      </section>

      {pros.length > 0 && (
        <section className={`${wrap} pb-14 md:pb-20`}>
          <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
            <h2 className={title}>Elles prennent soin de vous</h2>
            <Link to="/professionnelles" className="link">Toutes les voir</Link>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-8">
            {pros.map((pro) => <ProCard key={pro.id} pro={pro} />)}
          </div>
        </section>
      )}

      <section className="bg-fog py-14 md:py-20">
        <div className={`${wrap} grid md:grid-cols-3 gap-8 md:gap-10`}>
          {[
            ['Recherchez', 'Par prestation, par ville ou directement sur la carte.'],
            ['Réservez', 'Choisissez un créneau libre et créez votre compte en même temps.'],
            ['Profitez', 'Une question avant le rendez-vous ? Écrivez à votre pro.'],
          ].map(([name, text]) => (
            <div key={name} className="border-t-2 border-taupe pt-4">
              <h3 className="text-xl font-medium mb-1">{name}</h3>
              <p className="text-soft">{text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className={`${wrap} py-14 md:py-20 grid md:grid-cols-2 gap-8 md:gap-16 items-center`}>
        <img src={PRO_PHOTO} alt="Coiffeuse qui sèche les cheveux d'une cliente" loading="lazy" className="w-full aspect-[5/4] object-cover rounded-2xl" />
        <div>
          <h2 className={title}>Vous êtes professionnelle de la beauté ?</h2>
          <ul className="my-6 text-soft divide-y divide-line border-b border-line">
            <li className="py-3">Votre agenda en ligne, avec vos pauses et vos absences</li>
            <li className="py-3">Vos prestations, vos prix et vos photos</li>
            <li className="py-3">Vos clientes vous écrivent directement</li>
            <li className="py-3">Vos produits dans la boutique</li>
          </ul>
          <Link to="/inscription?role=pro" className="btn-primary">Créer mon espace pro</Link>
        </div>
      </section>

      <section className="bg-anthracite text-white py-14 md:py-20">
        <div className={`${wrap} grid md:grid-cols-2 gap-8 md:gap-16 items-center`}>
          <div>
            <h2 className={title}>La boutique des pros</h2>
            <p className="text-white/75 mt-4 mb-7 max-w-[44ch]">
              Les soins, le maquillage et les accessoires proposés par nos professionnelles.
            </p>
            <Link to="/boutique" className="btn-mute text-anthracite">Voir la boutique</Link>
          </div>
          <img src={SHOP_PHOTO} alt="" loading="lazy" className="w-full aspect-[16/10] object-cover rounded-2xl" />
        </div>
      </section>
    </div>
  )
}
