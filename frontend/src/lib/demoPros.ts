import { Availability, ProProfile, Service, Specialty } from '../types'

// Profils fictifs du mode démo (?demo=1) : ils montrent le site rempli, sans exister en base.
// Leur identifiant commence par « demo- » : la réservation et les messages sont bloqués pour eux.

const img = (id: string, w = 800, h = 600) =>
  `https://images.unsplash.com/photo-${id}?w=${w}&h=${h}&q=75&auto=format&fit=crop`

type Seed = {
  slug: string
  name: string
  specialties: Specialty[]
  city: string
  postalCode: string
  address: string
  lat: number
  lng: number
  rating: number
  bio: string
  instagram?: string
  tiktok?: string
  photos: string[] // la première sert de photo principale
  services: [string, number, number, string?][] // nom, prix, durée (min), description
  hours: [number[], string, string][] // jours (0 = dimanche), début, fin
}

const WEEK = [1, 2, 3, 4, 5]
const TUE_SAT = [2, 3, 4, 5, 6]

const SEEDS: Seed[] = [
  // ——— Coiffure ———
  {
    slug: 'nadia-braids', name: 'Nadia Braids Studio', specialties: ['COIFFURE'],
    city: 'Paris', postalCode: '75018', address: '24 rue Myrha', lat: 48.8867, lng: 2.3519, rating: 4.9,
    bio: 'Spécialiste des tresses africaines depuis 12 ans : Fulani, knotless, boho braids et cornrows. Mèches fournies, travail soigné et respect du cuir chevelu.',
    instagram: 'nadia.braids', tiktok: 'nadiabraids',
    photos: ['1527203561188-dae1bc1a417f', '1613099084406-4b9140fc780a', '1673470907547-1c0c6a996095', '1572955304332-bf714bd49add'],
    services: [
      ['Fulani braids', 120, 240, 'Cornrows sur le devant, tresses libres à l\'arrière, mèches incluses'],
      ['Boho knotless braids', 160, 300, 'Knotless avec mèches bouclées tout du long'],
      ['Cornrows simples (6 à 8)', 45, 75],
      ['Island twists avec boucles', 150, 270, 'Twists texturées, pointes bouclées'],
      ['Défaire des tresses', 35, 60],
    ],
    hours: [[TUE_SAT, '09:00', '19:00']],
  },
  {
    slug: 'maison-kenza', name: 'Maison Kenza Coiffure', specialties: ['COIFFURE'],
    city: 'Cergy', postalCode: '95000', address: '8 rue de la Croix Saint-Sylvère', lat: 49.0389, lng: 2.0612, rating: 4.7,
    bio: 'Salon mixte au cœur de Cergy-Préfecture. Coupes, colorations et lissages pour tous types de cheveux, du lisse au crépu.',
    instagram: 'maisonkenza',
    photos: ['1634449571010-02389ed0f9b0', '1580618672591-eb180b1a973f', '1633681926022-84c23e8cb2d6', '1595475884562-073c30d45670'],
    services: [
      ['Coupe + brushing', 42, 60],
      ['Coloration racines', 55, 75],
      ['Balayage', 120, 150, 'Éclaircissement à main levée, patine incluse'],
      ['Lissage brésilien', 180, 180],
      ['Soin profond kératine', 35, 30],
    ],
    hours: [[WEEK, '09:30', '19:00'], [[6], '09:00', '17:00']],
  },
  {
    slug: 'awa-locks', name: 'Awa Locks & Twists', specialties: ['COIFFURE'],
    city: 'Saint-Denis', postalCode: '93200', address: '15 rue de la République', lat: 48.9362, lng: 2.3574, rating: 4.8,
    bio: 'Locks, twists et coiffures protectrices à domicile ou en atelier. Je travaille vos cheveux naturels sans produits agressifs.',
    tiktok: 'awa.locks',
    photos: ['1636302925868-52075f44d810', '1606415918835-88d0614e75ad', '1592520113018-180c8bc831c9'],
    services: [
      ['Création de locks', 200, 360, 'Méthode crochet ou vanilles, selon la longueur'],
      ['Entretien locks (resserrage)', 70, 120],
      ['Senegalese twists', 130, 240],
      ['Vanilles sur cheveux naturels', 60, 120],
    ],
    hours: [[[1, 3, 5, 6], '10:00', '18:00']],
  },
  {
    slug: 'atelier-lou', name: 'L\'Atelier de Lou', specialties: ['COIFFURE', 'MAQUILLAGE'],
    city: 'Versailles', postalCode: '78000', address: '3 rue de la Paroisse', lat: 48.8069, lng: 2.1301, rating: 5.0,
    bio: 'Coiffeuse et maquilleuse spécialisée mariage : chignons, coiffures de soirée et essais en atelier. Je me déplace le jour J.',
    instagram: 'atelierdelou',
    photos: ['1774660810725-fb04e002003d', '1560869713-7d0a29430803', '1709477542149-f4e0e21d590b'],
    services: [
      ['Chignon de soirée', 65, 60],
      ['Coiffure mariée (avec essai)', 220, 150],
      ['Brushing wavy', 38, 45],
      ['Maquillage + coiffure invitée', 110, 90],
    ],
    hours: [[[3, 4, 5], '10:00', '19:00'], [[6], '08:00', '18:00']],
  },
  {
    slug: 'clara-colors', name: 'Clara Colors', specialties: ['COIFFURE'],
    city: 'Lyon', postalCode: '69002', address: '41 rue Mercière', lat: 45.7618, lng: 4.8306, rating: 4.6,
    bio: 'Coloriste passionnée : blonds polaires, cuivrés et colorations végétales. Diagnostic offert avant chaque prestation.',
    instagram: 'claracolors.lyon',
    photos: ['1600948836101-f9ffda59d250', '1580618672591-eb180b1a973f', '1595475884562-073c30d45670'],
    services: [
      ['Coloration végétale', 70, 90],
      ['Blond polaire (décoloration + patine)', 160, 210],
      ['Coupe femme', 40, 45],
      ['Patine seule', 30, 30],
    ],
    hours: [[TUE_SAT, '09:00', '18:30']],
  },

  // ——— Esthétique ———
  {
    slug: 'peau-de-soie', name: 'Institut Peau de Soie', specialties: ['ESTHETIQUE'],
    city: 'Paris', postalCode: '75011', address: '62 rue de la Roquette', lat: 48.8556, lng: 2.3755, rating: 4.8,
    bio: 'Institut de soins du visage et du corps. Protocoles personnalisés pour peaux sensibles, mates et noires, avec des produits français.',
    instagram: 'peaudesoie.paris',
    photos: ['1570172619644-dfd03ed5d881', '1552693673-1bf958298935', '1616394584738-fc6e612e71b9', '1731514771613-991a02407132'],
    services: [
      ['Soin visage éclat', 65, 60, 'Nettoyage, gommage enzymatique, masque et modelage'],
      ['Hydrafacial', 120, 60],
      ['Épilation sourcils + lèvre', 18, 20],
      ['Peeling doux anti-taches', 85, 45],
    ],
    hours: [[WEEK, '10:00', '19:30'], [[6], '10:00', '17:00']],
  },
  {
    slug: 'yasmine-skin', name: 'Yasmine Skin Care', specialties: ['ESTHETIQUE'],
    city: 'Cergy', postalCode: '95800', address: '2 place des Linandes', lat: 49.0471, lng: 2.0341, rating: 4.9,
    bio: 'Esthéticienne diplômée, spécialiste des peaux mates et foncées. Soins anti-imperfections et anti-taches, sans blanchiment.',
    tiktok: 'yasmine.skin',
    photos: ['1761718210089-ba3bb5ccb54f', '1761718209708-9ab9ba1c7252', '1761718209835-c8586b7dcac0'],
    services: [
      ['Soin anti-imperfections', 55, 50],
      ['Soin anti-taches', 70, 60],
      ['Extraction + masque purifiant', 45, 40],
      ['Épilation au fil (visage)', 20, 20],
    ],
    hours: [[[1, 2, 4, 5], '09:30', '18:30'], [[6], '09:00', '14:00']],
  },
  {
    slug: 'cocon-beaute', name: 'Le Cocon Beauté', specialties: ['ESTHETIQUE', 'MASSAGE'],
    city: 'Bordeaux', postalCode: '33000', address: '18 rue Notre-Dame', lat: 44.8486, lng: -0.5703, rating: 4.7,
    bio: 'Un petit cocon pour prendre soin de vous : soins du visage, épilations et massages relaxants dans une cabine chaleureuse.',
    instagram: 'lecoconbeaute',
    photos: ['1643684391140-c5056cfd3436', '1544717304-a2db4a7b16ee', '1782159981479-5e90597f284a'],
    services: [
      ['Épilation jambes complètes', 32, 40],
      ['Épilation maillot intégral', 30, 30],
      ['Soin visage cocooning', 60, 60],
      ['Massage du dos', 40, 30],
    ],
    hours: [[TUE_SAT, '09:00', '19:00']],
  },
  {
    slug: 'regard-ines', name: 'Regard by Inès', specialties: ['ESTHETIQUE'],
    city: 'Lille', postalCode: '59000', address: '9 rue de la Monnaie', lat: 50.6405, lng: 3.0629, rating: 4.9,
    bio: 'Experte du regard : rehaussement de cils, extensions et restructuration des sourcils. Résultat naturel et longue tenue.',
    instagram: 'regard.by.ines',
    photos: ['1713085085470-fba013d67e65', '1761718209793-cb6d348831e0', '1552693673-1bf958298935'],
    services: [
      ['Rehaussement de cils', 55, 60],
      ['Extensions cil à cil', 90, 120],
      ['Brow lift + teinture', 50, 45],
      ['Remplissage extensions', 50, 60],
    ],
    hours: [[[2, 3, 4, 5, 6], '10:00', '19:00']],
  },
  {
    slug: 'esthetique-mila', name: 'Mila Esthétique', specialties: ['ESTHETIQUE'],
    city: 'Nanterre', postalCode: '92000', address: '27 rue Maurice Thorez', lat: 48.8924, lng: 2.2071, rating: 4.5,
    bio: 'Esthéticienne à domicile dans les Hauts-de-Seine. Épilations, soins du visage et beauté des mains, chez vous et à votre rythme.',
    photos: ['1713824096348-c1956e6da321', '1570172619644-dfd03ed5d881', '1616394584738-fc6e612e71b9'],
    services: [
      ['Épilation demi-jambes + aisselles', 28, 35],
      ['Soin visage express', 40, 35],
      ['Teinture des cils', 18, 20],
      ['Forfait mariée (visage + épilations)', 95, 90],
    ],
    hours: [[WEEK, '08:30', '20:00']],
  },

  // ——— Nail Art ———
  {
    slug: 'gloss-nails', name: 'Gloss Nails Bar', specialties: ['NAIL_ART'],
    city: 'Paris', postalCode: '75010', address: '45 rue du Faubourg Saint-Denis', lat: 48.8722, lng: 2.3536, rating: 4.8,
    bio: 'Nail bar spécialisé en gel, capsules américaines et nail art à la main. Plus de 300 teintes et des designs sur mesure.',
    instagram: 'glossnailsbar', tiktok: 'glossnails',
    photos: ['1632345031435-8727f6897d53', '1777287216954-2b4b22bb6bf2', '1754799670312-8e7da8e40ad7', '1619607146034-5a05296c8f9a'],
    services: [
      ['Pose capsules gel', 55, 75],
      ['Semi-permanent mains', 30, 40],
      ['Nail art (10 ongles)', 20, 30, 'Dessins à la main, strass ou effet chrome'],
      ['Remplissage gel', 42, 60],
      ['Dépose + soin', 15, 20],
    ],
    hours: [[[1, 2, 3, 4, 5, 6], '10:00', '20:00']],
  },
  {
    slug: 'by-sarah-nails', name: 'Nails by Sarah', specialties: ['NAIL_ART'],
    city: 'Pontoise', postalCode: '95300', address: '11 rue de l\'Hôtel de Ville', lat: 49.0507, lng: 2.1008, rating: 5.0,
    bio: 'Prothésiste ongulaire certifiée, je travaille seule dans mon atelier pour prendre le temps qu\'il faut. Spécialité : ongles stiletto et babyboomer.',
    tiktok: 'nailsbysarah95',
    photos: ['1770210257340-dc2b0f44642a', '1610992015762-45dca7fa3a85', '1607779097040-26e80aa78e66'],
    services: [
      ['Babyboomer gel', 50, 75],
      ['Stiletto chablon', 65, 105],
      ['Semi-permanent pieds', 32, 45],
      ['French manucure', 38, 50],
    ],
    hours: [[[2, 3, 5], '09:30', '18:30'], [[6], '09:00', '16:00']],
  },
  {
    slug: 'studio-onyx', name: 'Studio Onyx', specialties: ['NAIL_ART'],
    city: 'Marseille', postalCode: '13006', address: '30 rue Paradis', lat: 43.2896, lng: 5.3784, rating: 4.7,
    bio: 'Nail art graphique et audacieux : léopard, chrome, 3D et french colorée. Chaque pose est une petite œuvre.',
    instagram: 'studio.onyx',
    photos: ['1777288390469-828f8816231c', '1604654894611-6973b376cbde', '1769687209448-025548dfca8b'],
    services: [
      ['Gel + nail art complet', 70, 90],
      ['Effet chrome', 45, 60],
      ['Semi-permanent couleur unie', 28, 40],
      ['Ongles 3D (2 ongles)', 15, 20],
    ],
    hours: [[TUE_SAT, '10:00', '19:00']],
  },
  {
    slug: 'douceur-ongles', name: 'Douceur d\'Ongles', specialties: ['NAIL_ART', 'ESTHETIQUE'],
    city: 'Toulouse', postalCode: '31000', address: '6 rue d\'Alsace-Lorraine', lat: 43.6045, lng: 1.4442, rating: 4.6,
    bio: 'Manucure russe, beauté des pieds et soins des mains. Un travail minutieux pour des ongles sains et élégants.',
    photos: ['1612887390768-fb02affea7a6', '1519014816548-bf5fe059798b', '1736434518489-0eb84070017f'],
    services: [
      ['Manucure russe', 45, 60],
      ['Beauté des pieds + semi', 48, 60],
      ['Soin paraffine mains', 25, 30],
      ['Semi-permanent mains', 30, 45],
    ],
    hours: [[WEEK, '09:00', '18:00']],
  },
  {
    slug: 'kim-nail-art', name: 'Kim Nail Art', specialties: ['NAIL_ART'],
    city: 'Argenteuil', postalCode: '95100', address: '19 boulevard Léon Feix', lat: 48.9472, lng: 2.2467, rating: 4.9,
    bio: 'Nail artist à domicile dans le Val-d\'Oise. Pose gel, capsules et designs tendance vus sur TikTok, au prix juste.',
    tiktok: 'kim.nailart',
    photos: ['1758178309407-6562d1687b01', '1604654894610-df63bc536371', '1632345031435-8727f6897d53'],
    services: [
      ['Pose gel sur ongles naturels', 40, 60],
      ['Capsules + design', 60, 90],
      ['Remplissage', 35, 50],
      ['Semi-permanent', 25, 35],
    ],
    hours: [[[1, 3, 4, 6, 0], '10:00', '19:00']],
  },

  // ——— Massage ———
  {
    slug: 'zen-mains', name: 'Zen entre vos mains', specialties: ['MASSAGE'],
    city: 'Paris', postalCode: '75015', address: '87 rue du Commerce', lat: 48.8449, lng: 2.2958, rating: 4.9,
    bio: 'Praticienne bien-être certifiée : massages californien, suédois et pierres chaudes. Une vraie parenthèse au calme, au cœur du 15e.',
    instagram: 'zenentrevosmains',
    photos: ['1600334089648-b0d9d3028eb2', '1544161515-4ab6ce6db874', '1620733723572-11c53f73a416', '1696841212541-449ca29397cc'],
    services: [
      ['Massage californien 1 h', 75, 60],
      ['Massage aux pierres chaudes', 95, 75],
      ['Massage suédois 1 h 30', 105, 90],
      ['Réflexologie plantaire', 55, 45],
    ],
    hours: [[[1, 2, 3, 4, 5, 6], '10:00', '20:00']],
  },
  {
    slug: 'karite-massage', name: 'Karité & Baobab', specialties: ['MASSAGE', 'ESTHETIQUE'],
    city: 'Montreuil', postalCode: '93100', address: '5 rue du Capitaine Dreyfus', lat: 48.8617, lng: 2.4434, rating: 4.8,
    bio: 'Massages africains traditionnels aux huiles naturelles et gommages au karité. Des soins inspirés des rituels d\'Afrique de l\'Ouest.',
    instagram: 'karite.baobab',
    photos: ['1775133262667-316bd4d9e5b5', '1515377905703-c4788e51af15', '1639162906614-0603b0ae95fd'],
    services: [
      ['Massage africain 1 h', 70, 60],
      ['Gommage au karité + enveloppement', 80, 75],
      ['Rituel complet (gommage + massage)', 130, 120],
      ['Massage tête et nuque', 35, 30],
    ],
    hours: [[[2, 3, 4, 5], '10:00', '19:00'], [[6], '09:00', '17:00']],
  },
  {
    slug: 'sportmassage-theo', name: 'Récup\' Massage', specialties: ['MASSAGE'],
    city: 'Cergy', postalCode: '95000', address: '14 avenue Bernard Hirsch', lat: 49.0356, lng: 2.0779, rating: 4.7,
    bio: 'Massages sportifs et deep tissue pour récupérer après l\'effort, soulager le dos et les tensions du quotidien.',
    photos: ['1745327883508-b6cd32e5dde5', '1741522509438-a120c0bb5e88', '1757689314932-bec6e9c39e51'],
    services: [
      ['Massage sportif 45 min', 55, 45],
      ['Deep tissue 1 h', 75, 60],
      ['Massage jambes lourdes', 45, 40],
      ['Forfait 5 séances (1 h)', 330, 60],
    ],
    hours: [[WEEK, '07:30', '21:00']],
  },
  {
    slug: 'lotus-nice', name: 'Lotus Bien-être', specialties: ['MASSAGE'],
    city: 'Nice', postalCode: '06000', address: '22 rue de France', lat: 43.6961, lng: 7.2622, rating: 4.6,
    bio: 'Massages balinais, thaï à l\'huile et drainage lymphatique, à deux pas de la Promenade des Anglais.',
    instagram: 'lotus.nice',
    photos: ['1519823551278-64ac92734fb1', '1598901986949-f593ff2a31a6', '1769184614133-e0cad8d2a1be'],
    services: [
      ['Massage balinais 1 h', 80, 60],
      ['Thaï à l\'huile', 85, 60],
      ['Drainage lymphatique', 90, 60],
      ['Kobido (lifting du visage)', 70, 45],
    ],
    hours: [[[1, 2, 3, 5, 6], '10:00', '19:00']],
  },
  {
    slug: 'maman-massage', name: 'Douce Attente', specialties: ['MASSAGE'],
    city: 'Rennes', postalCode: '35000', address: '7 rue de la Soif', lat: 48.1131, lng: -1.6800, rating: 5.0,
    bio: 'Massages prénatals et postnatals, avec une table adaptée et beaucoup de douceur. Formée au massage bébé pour les jeunes parents.',
    photos: ['1763982811968-14e8aba3be09', '1620733723572-11c53f73a416', '1544161515-4ab6ce6db874'],
    services: [
      ['Massage prénatal 1 h', 70, 60],
      ['Massage postnatal', 70, 60],
      ['Atelier massage bébé', 45, 60],
      ['Massage relaxant 45 min', 55, 45],
    ],
    hours: [[[1, 2, 4, 5], '09:30', '18:00']],
  },

  // ——— Maquillage ———
  {
    slug: 'glam-by-fatou', name: 'Glam by Fatou', specialties: ['MAQUILLAGE'],
    city: 'Paris', postalCode: '75019', address: '33 avenue Secrétan', lat: 48.8807, lng: 2.3757, rating: 4.9,
    bio: 'Make-up artist spécialisée peaux noires et métissées. Maquillage mariée, soirée et shooting, avec des teintes qui vous ressemblent vraiment.',
    instagram: 'glambyfatou', tiktok: 'glambyfatou',
    photos: ['1594465919760-441fe5908ab0', '1773688189414-7637b9b138e1', '1764333746348-1df13b3a4aae', '1596704017254-9b121068fb31'],
    services: [
      ['Maquillage soirée', 75, 60],
      ['Maquillage mariée (avec essai)', 250, 120],
      ['Maquillage shooting photo', 90, 75],
      ['Pose de faux cils', 15, 15],
    ],
    hours: [[[3, 4, 5, 6, 0], '09:00', '20:00']],
  },
  {
    slug: 'eclat-makeup', name: 'Éclat Make-up', specialties: ['MAQUILLAGE'],
    city: 'Cergy', postalCode: '95000', address: '1 rue des Chauffours', lat: 49.0412, lng: 2.0745, rating: 4.7,
    bio: 'Maquilleuse professionnelle pour vos événements : mariages, baptêmes, galas. Je me déplace dans tout le Val-d\'Oise.',
    instagram: 'eclat.makeup95',
    photos: ['1709477542149-f4e0e21d590b', '1512496015851-a90fb38ba796', '1583784561105-a674080f391e'],
    services: [
      ['Maquillage invitée', 55, 45],
      ['Maquillage mariée', 180, 90],
      ['Maquillage enfant (événement)', 20, 20],
      ['Forfait 3 invitées', 150, 120],
    ],
    hours: [[[5, 6, 0], '08:00', '20:00'], [[3], '14:00', '20:00']],
  },
  {
    slug: 'cours-maquillage-lea', name: 'Make-up School Léna', specialties: ['MAQUILLAGE'],
    city: 'Lyon', postalCode: '69006', address: '56 cours Franklin Roosevelt', lat: 45.7663, lng: 4.8467, rating: 4.8,
    bio: 'Cours de maquillage individuels pour apprendre les gestes adaptés à votre visage, avec vos propres produits.',
    instagram: 'makeupschool.lena',
    photos: ['1709477542170-f11ee7d471a0', '1596462502278-27bfdc403348', '1551723454-7565a1f5b161'],
    services: [
      ['Cours maquillage quotidien', 70, 90],
      ['Cours maquillage soirée', 85, 120],
      ['Analyse de la trousse + conseils', 45, 45],
      ['Maquillage naturel', 45, 45],
    ],
    hours: [[[2, 3, 4, 6], '10:00', '19:00']],
  },
  {
    slug: 'studio-bella', name: 'Studio Bella', specialties: ['MAQUILLAGE', 'ESTHETIQUE'],
    city: 'Strasbourg', postalCode: '67000', address: '12 rue des Grandes Arcades', lat: 48.5839, lng: 7.7455, rating: 4.6,
    bio: 'Maquillage et beauté du regard : maquillage semi-permanent des sourcils, microblading et maquillage événementiel.',
    photos: ['1620464003286-a5b0d79f32c2', '1516975080664-ed2fc6a32937', '1773688189414-7637b9b138e1'],
    services: [
      ['Microblading sourcils', 250, 150],
      ['Retouche microblading', 80, 60],
      ['Maquillage événement', 60, 50],
      ['Restructuration sourcils', 25, 30],
    ],
    hours: [[WEEK, '09:30', '18:30']],
  },
  {
    slug: 'artiste-yoko', name: 'Yoko Artistry', specialties: ['MAQUILLAGE'],
    city: 'Marseille', postalCode: '13001', address: '4 rue Saint-Ferréol', lat: 43.2951, lng: 5.3786, rating: 5.0,
    bio: 'Maquillage artistique, editorial et effets spéciaux pour shootings, clips et soirées à thème.',
    instagram: 'yoko.artistry', tiktok: 'yokoartistry',
    photos: ['1764333746348-1df13b3a4aae', '1596704017254-9b121068fb31', '1594465919760-441fe5908ab0'],
    services: [
      ['Maquillage editorial', 120, 90],
      ['Maquillage artistique (soirée)', 80, 75],
      ['Maquillage clip / tournage (demi-journée)', 300, 240],
      ['Paillettes et strass', 25, 20],
    ],
    hours: [[[4, 5, 6], '11:00', '21:00']],
  },
]

const iso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

function build(seed: Seed): ProProfile {
  const id = `demo-${seed.slug}`
  const services: Service[] = seed.services
    .map(([name, price, durationMinutes, description], i) => ({ id: `${id}-s${i}`, proId: id, name, price, durationMinutes, description }))
  const availabilities: Availability[] = seed.hours.flatMap(([days, startTime, endTime], i) =>
    days.map((dayOfWeek) => ({ id: `${id}-a${i}-${dayOfWeek}`, proId: id, dayOfWeek, startTime, endTime }))
  )
  // Disponibilités des 3 prochains jours, comme le serveur les renvoie pour la liste
  const nextDays = [1, 2, 3].map((offset) => {
    const d = new Date()
    d.setDate(d.getDate() + offset)
    const ranges = availabilities.filter((a) => a.dayOfWeek === d.getDay())
    return {
      date: iso(d),
      morning: ranges.some((a) => a.startTime < '12:00'),
      afternoon: ranges.some((a) => a.endTime > '13:00'),
    }
  })
  return {
    id,
    userId: `${id}-user`,
    name: seed.name,
    specialties: seed.specialties,
    bio: seed.bio,
    city: seed.city,
    address: seed.address,
    postalCode: seed.postalCode,
    lat: seed.lat,
    lng: seed.lng,
    photoUrl: img(seed.photos[0]),
    gallery: seed.photos.slice(1).map((p) => img(p, 1000, 1000)),
    instagram: seed.instagram ?? null,
    tiktok: seed.tiktok ?? null,
    isActive: true,
    rating: seed.rating,
    services,
    availabilities,
    unavailableDates: [],
    products: [],
    nextDays,
  }
}

export const DEMO_PROS: ProProfile[] = SEEDS.map(build)

export const isDemoPro = (id?: string) => !!id && id.startsWith('demo-')

// Version « liste » : la prestation la moins chère seule, comme l'API
export function demoProsFor({ specialty, search, city }: { specialty?: string | null; search?: string; city?: string }) {
  const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  const q = norm(search || '')
  const c = norm(city || '')
  return DEMO_PROS
    .filter((p) => !specialty || p.specialties.includes(specialty as Specialty))
    .filter((p) => !c || norm(p.city).includes(c))
    .filter((p) => !q || norm([p.name, p.city, p.bio, ...(p.services || []).map((s) => s.name)].join(' ')).includes(q))
    .map((p) => ({ ...p, services: [...(p.services || [])].sort((a, b) => a.price - b.price).slice(0, 1) }))
}
