export type Role = 'CLIENT' | 'PRO' | 'ADMIN'
export type Specialty = 'COIFFURE' | 'ESTHETIQUE' | 'NAIL_ART' | 'MASSAGE' | 'MAQUILLAGE'
export type AppointmentStatus = 'PENDING' | 'CONFIRMED' | 'CANCELLED'
export type OrderStatus = 'PENDING' | 'CONFIRMED' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED'
export type ProductCategory = 'SOIN' | 'MAQUILLAGE' | 'PARFUM' | 'ACCESSOIRE' | 'AUTRE'

export interface User {
  id: string
  email: string
  phone?: string
  // Clientes : nom et réseaux sociaux (facultatifs)
  name?: string | null
  instagram?: string | null
  snapchat?: string | null
  role: Role
  proProfile?: ProProfile
}

export interface UnavailablePeriod {
  id: string
  proId: string
  startDate: string
  endDate: string
  reason?: string
}

export interface ProProfile {
  id: string
  userId: string
  name: string
  specialties: Specialty[]
  bio?: string
  city: string
  // Lieu des prestations ; lat/lng sont calculés par le serveur à partir de l'adresse
  address?: string | null
  postalCode?: string | null
  lat?: number | null
  lng?: number | null
  photoUrl?: string
  // Photos de son travail, affichées sur sa fiche
  gallery?: string[]
  // Pseudos facultatifs, affichés sur sa fiche
  instagram?: string | null
  tiktok?: string | null
  snapchat?: string | null
  // Acompte facultatif ; paypalMe n'est reçu que par la pro elle-même
  depositEnabled?: boolean
  paypalMe?: string | null
  depositValue?: number | null
  depositPercent?: boolean
  depositHours?: number
  depositTerms?: string | null
  // Dans la liste des pros : prochains jours (dès aujourd'hui si une session a des places)
  nextDays?: { date: string; morning: boolean; afternoon: boolean; night: boolean }[]
  // Facultatifs et absents des réponses publiques : seuls la pro et l'admin les reçoivent
  siret?: string | null
  siretVerified?: boolean
  isActive: boolean
  rating?: number
  services?: Service[]
  availabilities?: Availability[]
  unavailableDates?: UnavailablePeriod[]
  sessions?: ProSession[]
  products?: Product[]
}

export interface Service {
  id: string
  proId: string
  name: string
  price: number
  durationMinutes: number
  description?: string | null
  photoUrl?: string | null
}

// Heures de Paris, « AAAA-MM-JJTHH:mm »
export interface Period {
  startsAt: string
  endsAt: string
}

// Ouverture exceptionnelle, qui peut passer minuit ; elle remplace les horaires habituels
export interface ProSession extends Period {
  id: string
  breaks: Period[]
}

export interface Availability {
  id: string
  proId: string
  dayOfWeek: number
  startTime: string
  endTime: string
}

export interface Appointment {
  id: string
  // null pour une réservation sans compte
  clientId: string | null
  guestName?: string | null
  guestEmail?: string | null
  guestPhone?: string | null
  proId: string
  serviceId: string
  date: string
  startTime: string
  endTime: string
  status: AppointmentStatus
  notes?: string
  // Acompte annoncé à la réservation ; le lien n'existe que pour la cliente, tant que c'est en attente
  depositAmount?: number | null
  depositDueAt?: string | null
  depositTerms?: string | null
  depositUrl?: string | null
  service?: Service
  pro?: ProProfile
  client?: User
}

export interface Product {
  id: string
  proId: string
  name: string
  category: ProductCategory
  price: number
  description?: string
  photoUrl?: string
  stock: number
  isActive: boolean
  pro?: { name: string; city: string }
}

export interface Order {
  id: string
  clientId: string
  total: number
  status: OrderStatus
  createdAt: string
  items: OrderItem[]
}

export interface OrderItem {
  id: string
  productId: string
  quantity: number
  priceAtPurchase: number
  product?: { name: string; photoUrl?: string }
}

export interface CartItem {
  product: Product
  quantity: number
}

// Avis laissé sur le site (espace admin)
export interface Feedback {
  id: string
  name: string | null
  rating: number
  message: string
  page: string | null
  createdAt: string
  user: { email: string; name: string | null; role: Role; proProfile: { name: string } | null } | null
}

export interface TimeSlot {
  time: string
  available: boolean
}

export interface Message {
  id: string
  conversationId: string
  senderId: string
  body: string
  readAt: string | null
  createdAt: string
}

export interface Conversation {
  id: string
  clientId: string
  proId: string
  lastMessageAt: string
  client: { id: string; email: string; name?: string | null; instagram?: string | null; snapchat?: string | null }
  pro: { id: string; name: string; photoUrl?: string | null; city: string }
  lastMessage: Message | null
  unreadCount: number
}
