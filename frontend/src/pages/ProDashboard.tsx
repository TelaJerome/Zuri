import { useEffect, useRef, useState } from 'react'
import { APPOINTMENTS_CHANGED, usePendingRequests } from '../lib/appointments'
import { format } from 'date-fns'
import { fr } from 'date-fns/locale'
import api from '../lib/api'
import { resizeImage } from '../lib/image'
import { Appointment, Availability, ProProfile, Product, Service, UnavailablePeriod } from '../types'
import { useAuthStore } from '../lib/store'
import { LABELS } from '../components/ui/SpecialtyBadge'
import { useOpenConversation } from '../lib/messages'
import { ClientSocials, clientLabel } from '../components/ui/ClientIdentity'
import { SocialFields } from '../components/pro/ProSocials'
import SessionsEditor from '../components/pro/SessionsEditor'
import DepositEditor, { depositFormOf, depositPayload } from '../components/pro/DepositEditor'
import { formatPrice } from '../lib/format'
import { formatDeadline } from '../lib/deposit'

const DAYS = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi']

export default function ProDashboard() {
  const { user, setAuth } = useAuthStore()
  const [tab, setTab] = useState<'agenda' | 'profile' | 'products'>('agenda')
  const [appointments, setAppointments] = useState<Appointment[]>([])
  const [profile, setProfile] = useState<ProProfile | null>(user?.proProfile || null)
  const [products, setProducts] = useState<Product[]>([])
  // L'éditeur n'est affiché qu'avec le profil à jour : enregistrer une copie ancienne effacerait des données
  const [profileState, setProfileState] = useState<'loading' | 'ready' | 'error'>('loading')
  const openConversation = useOpenConversation()
  const requests = usePendingRequests()

  // Recharge l'agenda à l'ouverture et dès qu'une nouvelle demande arrive
  useEffect(() => {
    api.get<Appointment[]>('/appointments/pro')
      .then(({ data }) => setAppointments(data))
      .catch(() => {})
  }, [requests])

  useEffect(() => {
    api.get('/auth/me')
      .then(({ data }) => { setProfile(data.proProfile); setProfileState('ready') })
      .catch(() => setProfileState('error'))

    api.get<Product[]>('/products')
      .then(({ data }) => {
        const proId = user?.proProfile?.id
        if (proId) setProducts(data.filter((p: Product) => p.proId === proId))
      })
      .catch(() => {
        if (user?.proProfile?.products) setProducts(user.proProfile.products as Product[])
      })
  }, [])

  const STATUS_LABELS: Record<string, { label: string; class: string }> = {
    PENDING: { label: 'En attente', class: 'bg-amber-50 text-amber-700 border-amber-200' },
    CONFIRMED: { label: 'Confirmé', class: 'bg-green-50 text-green-700 border-green-200' },
    CANCELLED: { label: 'Annulé', class: 'bg-red-50 text-red-700 border-red-200' },
  }

  // Mêmes demandes que la bulle du menu : à venir et sans réponse
  const today = format(new Date(), 'yyyy-MM-dd')
  const upcoming = appointments.filter((a) => a.date.slice(0, 10) >= today && a.status !== 'CANCELLED')
  const pending = appointments.filter((a) => a.status === 'PENDING' && a.date.slice(0, 10) >= today).length

  function handleProfileSave(updated: ProProfile) {
    setProfile(updated)
    if (user) setAuth({ ...user, proProfile: updated }, localStorage.getItem('zuri_token') || '')
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-10">
      <div className="mb-8">
        <h1 className="text-3xl md:text-4xl mb-1">Mon espace pro</h1>
        <p className="text-soft">{profile?.name} · {profile?.city}</p>
      </div>

      {/* Stats rapides */}
      <div className="grid grid-cols-3 gap-4 mb-8">
        <div className="card p-4 text-center">
          <p className="text-3xl font-medium">{upcoming.length}</p>
          <p className="text-xs text-soft mt-1">RDV à venir</p>
        </div>
        <div className="card p-4 text-center">
          <p className="text-3xl font-medium">{profile?.services?.length || 0}</p>
          <p className="text-xs text-soft mt-1">Prestations</p>
        </div>
        <div className="card p-4 text-center">
          <p className="text-3xl font-medium">{products.length}</p>
          <p className="text-xs text-soft mt-1">Produits</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 mb-6 flex-wrap">
        {(['agenda', 'profile', 'products'] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-4 py-2 rounded-xl text-sm font-medium border transition-all ${
              tab === t ? 'bg-anthracite text-white border-anthracite' : 'bg-white border-line text-anthracite'
            }`}
          >
            {t === 'agenda' ? 'Mon agenda' : t === 'profile' ? 'Mon profil & prestations' : 'Mes produits'}
          </button>
        ))}
      </div>

      {/* Agenda */}
      {tab === 'agenda' && (
        <div className="space-y-4">
          {pending > 0 && (
            <div role="status" className="bg-rose rounded-xl px-4 py-3 text-sm">
              <span className="font-semibold">{pending > 1 ? `${pending} demandes attendent` : 'Une demande attend'} votre réponse.</span>{' '}
              Confirmez ou refusez {pending > 1 ? 'chaque demande' : 'la demande'} ci-dessous.
            </div>
          )}
          {profileState === 'ready' && profile && (
            <SessionsEditor sessions={profile.sessions || []} onSave={(sessions) => handleProfileSave({ ...profile, sessions })} />
          )}
          {appointments.length === 0 ? (
            <div className="text-center py-16">
              <p className="text-2xl text-soft mb-2">Aucun rendez-vous</p>
              <p className="text-sm text-soft">Les réservations apparaîtront ici</p>
            </div>
          ) : (
            appointments.map((apt) => {
              const status = STATUS_LABELS[apt.status]
              return (
                <div key={apt.id} className="card p-5">
                  <div className="flex flex-col sm:flex-row items-start justify-between gap-4">
                    <div className="min-w-0 max-w-full break-words">
                      <p className="font-medium">{apt.service?.name}</p>
                      {apt.client ? (
                        <p className="text-sm text-soft">
                          Cliente : <span className="font-medium text-anthracite">{clientLabel(apt.client)}</span>
                          {apt.client.name && <span className="text-soft"> ({apt.client.email})</span>} ·{' '}
                          <ClientSocials client={apt.client} />
                          {(apt.client.instagram || apt.client.snapchat) && ' · '}
                          <button
                            onClick={() => openConversation({ clientId: apt.client!.id }).catch(() => {})}
                            className="text-gold font-medium hover:underline"
                          >
                            Écrire à la cliente
                          </button>
                        </p>
                      ) : (
                        <p className="text-sm text-soft">
                          Cliente (sans compte, à contacter par téléphone ou email) :{' '}
                          {apt.guestName} · {apt.guestEmail} · {apt.guestPhone}
                        </p>
                      )}
                      <p className="text-sm font-medium text-gold mt-1">
                        {format(new Date(apt.date), 'EEEE d MMMM', { locale: fr })} · {apt.startTime} → {apt.endTime}
                      </p>
                      {apt.status === 'PENDING' && apt.depositAmount && apt.depositDueAt && (
                        <p className="text-sm mt-2">
                          Acompte de <span className="font-semibold">{formatPrice(apt.depositAmount)}</span> à vérifier sur votre PayPal.{' '}
                          {new Date(apt.depositDueAt) < new Date()
                            ? <span className="text-red-700">Délai dépassé depuis le {formatDeadline(apt.depositDueAt)}.</span>
                            : <span className="text-soft">À payer avant le {formatDeadline(apt.depositDueAt)}.</span>}
                        </p>
                      )}
                      {apt.notes && <p className="text-xs text-soft mt-1 italic">"{apt.notes}"</p>}
                    </div>
                    <div className="flex flex-col items-start sm:items-end gap-3 flex-shrink-0">
                      <span className={`badge border text-xs ${status.class}`}>{status.label}</span>
                      {apt.status === 'PENDING' && (
                        <div className="flex gap-2">
                          <button
                            onClick={() => api.patch(`/appointments/${apt.id}/status`, { status: 'CONFIRMED' }).then(() =>
                              {
                              setAppointments(prev => prev.map(a => a.id === apt.id ? { ...a, status: 'CONFIRMED' } : a))
                              window.dispatchEvent(new Event(APPOINTMENTS_CHANGED))
                            }
                            )}
                            className="btn-primary"
                          >{apt.depositAmount ? 'Acompte reçu, confirmer' : 'Confirmer'}</button>
                          <button
                            onClick={() => api.patch(`/appointments/${apt.id}/status`, { status: 'CANCELLED' }).then(() =>
                              {
                              setAppointments(prev => prev.map(a => a.id === apt.id ? { ...a, status: 'CANCELLED' } : a))
                              window.dispatchEvent(new Event(APPOINTMENTS_CHANGED))
                            }
                            )}
                            className="btn-mute"
                          >Refuser</button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )
            })
          )}
        </div>
      )}

      {/* Profile + Prestations */}
      {tab === 'profile' && profileState !== 'ready' && (
        <p className="text-center py-16 text-sm text-soft">
          {profileState === 'loading' ? 'Chargement de votre profil…' : 'Votre profil n\'a pas pu être chargé. Rechargez la page.'}
        </p>
      )}
      {tab === 'profile' && profileState === 'ready' && profile && (
        <ProfileEditor
          profile={profile}
          onSave={handleProfileSave}
          onPhotoChange={(photoUrl) => setProfile(p => p && { ...p, photoUrl })}
          onGalleryChange={(gallery) => setProfile(p => p && { ...p, gallery })}
        />
      )}

      {/* Products */}
      {tab === 'products' && (
        <ProductsManager products={products} setProducts={setProducts} />
      )}
    </div>
  )
}

// ─── Photo upload helper ─────────────────────────────────────────────────────

function PhotoUpload({
  current,
  onSelect,
  endpoint = '/pros/me/images',
  size = 'lg',
  label = 'Changer la photo',
}: {
  current?: string | null
  onSelect: (url: string) => void
  // /pros/me/photo remplace la photo de profil ; /pros/me/images renvoie seulement l'adresse de l'image
  endpoint?: '/pros/me/photo' | '/pros/me/images'
  size?: 'sm' | 'lg'
  label?: string
}) {
  const ref = useRef<HTMLInputElement>(null)

  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    // Permet de rechoisir le même fichier après une erreur
    e.target.value = ''
    if (!file) return
    setUploading(true)
    setError('')
    try {
      const image = await resizeImage(file).catch(() => {
        throw new Error('Image illisible : essayez une photo JPG ou PNG.')
      })
      const formData = new FormData()
      formData.append('photo', image, 'photo.jpg')
      const { data } = await api.post<{ photoUrl: string }>(endpoint, formData)
      onSelect(data.photoUrl)
    } catch (err: any) {
      setError(err.response ? err.response.data?.message || 'L\'envoi a échoué, réessayez.' : err.message)
    } finally {
      setUploading(false)
    }
  }

  const sz = size === 'lg' ? 'w-28 h-28' : 'w-16 h-16'
  const iconSz = size === 'lg' ? 'w-10 h-10' : 'w-6 h-6'

  return (
    <div className="flex flex-col items-center gap-3">
      <div
        className={`${sz} rounded-2xl bg-fog overflow-hidden cursor-pointer relative group border-2 border-line hover:border-taupe transition-colors`}
        onClick={() => ref.current?.click()}
      >
        {current ? (
          <img src={current} alt="" className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <svg className={`${iconSz} text-taupe/40`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1}
                d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
            </svg>
          </div>
        )}
        <div className="absolute inset-0 bg-anthracite/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
          <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
              d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
          </svg>
        </div>
      </div>
      <button type="button" disabled={uploading} onClick={() => ref.current?.click()} className="text-xs text-gold hover:underline font-medium">
        {uploading ? 'Envoi…' : label}
      </button>
      {error && <p role="alert" className="text-xs text-red-600 text-center max-w-[10rem]">{error}</p>}
      <input ref={ref} type="file" accept="image/*" className="hidden" onChange={handleFile} />
    </div>
  )
}

// ─── Profile Editor ───────────────────────────────────────────────────────────

const MAX_GALLERY_PHOTOS = 8

// Photos de son travail : enregistrées dès l'ajout ou le retrait
function GalleryEditor({ gallery, onChange }: { gallery: string[]; onChange: (gallery: string[]) => void }) {
  const [error, setError] = useState('')

  async function save(next: string[]) {
    setError('')
    try {
      const { data } = await api.put<{ gallery: string[] }>('/pros/me/gallery', next)
      onChange(data.gallery)
    } catch (err: any) {
      setError(err.response?.data?.message || 'L\'enregistrement a échoué, réessayez.')
    }
  }

  return (
    <div className="card p-6">
      <h2 className="text-lg font-semibold">Photos de mon travail</h2>
      <p className="text-sm text-soft mb-5">
        Elles s'affichent en haut de votre fiche, après votre photo de profil. {MAX_GALLERY_PHOTOS} photos maximum.
      </p>
      <div className="flex flex-wrap gap-4 items-start">
        {gallery.map((url, i) => (
          <div key={url} className="flex flex-col items-center gap-3">
            <img src={url} alt={`Photo ${i + 1}`} className="w-28 h-28 rounded-2xl object-cover" />
            <button type="button" onClick={() => save(gallery.filter((u) => u !== url))} className="text-xs text-red-600 hover:underline font-medium">
              Retirer
            </button>
          </div>
        ))}
        {gallery.length < MAX_GALLERY_PHOTOS && <PhotoUpload onSelect={(url) => save([...gallery, url])} label="Ajouter une photo" />}
      </div>
      {error && <p role="alert" className="text-sm text-red-600 mt-3">{error}</p>}
    </div>
  )
}

function ProfileEditor({ profile, onSave, onPhotoChange, onGalleryChange }: {
  profile: ProProfile
  onSave: (p: ProProfile) => void
  // La photo est enregistrée dès l'envoi, sans attendre le bouton « Enregistrer »
  onPhotoChange: (photoUrl: string) => void
  onGalleryChange: (gallery: string[]) => void
}) {
  const [form, setForm] = useState({
    name: profile.name,
    bio: profile.bio || '',
    city: profile.city,
    address: profile.address || '',
    siret: profile.siret || '',
    postalCode: profile.postalCode || '',
    photoUrl: profile.photoUrl || '',
    instagram: profile.instagram || '',
    tiktok: profile.tiktok || '',
    snapchat: profile.snapchat || '',
  })
  const [deposit, setDeposit] = useState(() => depositFormOf(profile))
  // Adresse telle que trouvée par le géocodage, affichée après l'enregistrement
  const [located, setLocated] = useState('')
  const [services, setServices] = useState<Service[]>(profile.services || [])
  const [availabilities, setAvailabilities] = useState<Availability[]>(
    profile.availabilities || []
  )
  const [unavailablePeriods, setUnavailablePeriods] = useState<UnavailablePeriod[]>(
    // L'API renvoie des dates complètes, les champs de date attendent AAAA-MM-JJ
    (profile.unavailableDates || []).map(p => ({ ...p, startDate: p.startDate.slice(0, 10), endDate: p.endDate.slice(0, 10) }))
  )
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [saveError, setSaveError] = useState('')

  // Plages d'un jour, dans l'ordre de la journée (2 au maximum : matin et après-midi)
  function rangesOf(day: number) {
    return availabilities
      .filter(a => a.dayOfWeek === day)
      .sort((a, b) => a.startTime.localeCompare(b.startTime))
  }

  function newRange(day: number, startTime: string, endTime: string): Availability {
    return { id: `new-${day}-${Date.now()}-${Math.random()}`, proId: profile.id, dayOfWeek: day, startTime, endTime }
  }

  function toggleDay(day: number) {
    setAvailabilities(prev => {
      if (prev.some(a => a.dayOfWeek === day)) return prev.filter(a => a.dayOfWeek !== day)
      return [...prev, newRange(day, '09:00', '18:00')]
    })
  }

  // Coupe la journée en deux plages, avec une pause de 12:00 à 14:00 par défaut
  function addBreak(day: number) {
    const [first] = rangesOf(day)
    if (!first) return
    const afternoonEnd = first.endTime > '14:00' ? first.endTime : '18:00'
    setAvailabilities(prev => [
      ...prev.map(a => (a.id === first.id ? { ...a, endTime: '12:00' } : a)),
      newRange(day, '14:00', afternoonEnd),
    ])
  }

  function removeRange(id: string) {
    setAvailabilities(prev => prev.filter(a => a.id !== id))
  }

  function updateRange(id: string, field: 'startTime' | 'endTime', value: string) {
    setAvailabilities(prev => prev.map(a => (a.id === id ? { ...a, [field]: value } : a)))
  }

  // Même contrôle que le serveur : début avant fin, pas de chevauchement entre les plages d'un jour
  function dayError(day: number) {
    const ranges = rangesOf(day)
    if (ranges.some(r => !r.startTime || !r.endTime || r.startTime >= r.endTime)) {
      return 'Chaque plage doit finir après son début.'
    }
    if (ranges.length === 2 && ranges[1].startTime < ranges[0].endTime) {
      return 'L\'après-midi doit commencer après la fin du matin.'
    }
    return ''
  }

  function updateService(index: number, field: keyof Service, value: string | number) {
    setServices(prev => prev.map((s, i) => i === index ? { ...s, [field]: value } : s))
  }

  function addService() {
    const newService: Service = {
      id: `new-${Date.now()}`,
      proId: profile.id,
      name: '',
      price: 0,
      durationMinutes: 60,
      description: '',
    }
    setServices(prev => [...prev, newService])
  }

  function removeService(index: number) {
    setServices(prev => prev.filter((_, i) => i !== index))
  }

  function handleServicePhoto(index: number, url: string) {
    setServices(prev => prev.map((s, i) => i === index ? { ...s, photoUrl: url } : s))
  }

  async function save() {
    setSaveError('')
    const invalidDay = [0, 1, 2, 3, 4, 5, 6].find(d => dayError(d))
    if (invalidDay !== undefined) {
      setSaveError(`${DAYS[invalidDay]} : ${dayError(invalidDay)}`)
      return
    }
    if (services.some(s => s.name.trim().length < 2 || !(s.price > 0))) {
      setSaveError('Chaque prestation doit avoir un nom et un prix.')
      return
    }
    setSaving(true)
    try {
      const { data: savedProfile } = await api.put<ProProfile & { located: string | null }>('/pros/me/profile', {
        name: form.name, bio: form.bio, city: form.city, address: form.address, postalCode: form.postalCode,
        siret: form.siret, instagram: form.instagram, tiktok: form.tiktok, snapchat: form.snapchat,
        deposit: depositPayload(deposit),
      })
      // Le serveur ne garde que le pseudo, même si la pro a collé un lien
      const socials = {
        instagram: savedProfile.instagram || '', tiktok: savedProfile.tiktok || '', snapchat: savedProfile.snapchat || '',
      }
      setForm((f) => ({ ...f, ...socials }))
      setDeposit(depositFormOf(savedProfile))
      if (savedProfile.located) setLocated(savedProfile.located)
      const { data: savedServices } = await api.put<Service[]>('/pros/me/services', services.map(s => ({
        id: s.id.startsWith('new-') ? undefined : s.id,
        name: s.name, price: s.price, durationMinutes: s.durationMinutes, description: s.description,
        photoUrl: s.photoUrl,
      })))
      // Les nouvelles prestations reçoivent leur identifiant définitif
      setServices(savedServices)
      await api.put('/pros/me/availabilities', availabilities.map(a => ({
        dayOfWeek: a.dayOfWeek, startTime: a.startTime, endTime: a.endTime,
      })))
      await api.put('/pros/me/unavailable-periods', unavailablePeriods.map(p => ({
        startDate: p.startDate, endDate: p.endDate, reason: p.reason,
      })))
      const updated = {
        ...profile, ...form, ...socials,
        depositEnabled: savedProfile.depositEnabled, paypalMe: savedProfile.paypalMe,
        depositValue: savedProfile.depositValue, depositPercent: savedProfile.depositPercent,
        depositHours: savedProfile.depositHours, depositTerms: savedProfile.depositTerms,
        lat: savedProfile.lat, lng: savedProfile.lng,
        services: savedServices, availabilities, unavailableDates: unavailablePeriods,
      }
      onSave(updated)
      setSaved(true)
      setTimeout(() => setSaved(false), 2500)
    } catch (err: any) {
      const fields = err.response?.data?.errors?.fieldErrors ?? {}
      const fieldError = (fields.instagram ?? fields.tiktok ?? fields.snapchat ?? fields.deposit)?.[0]
      setSaveError(fieldError || err.response?.data?.message || 'L\'enregistrement a échoué, réessayez.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-6">

      {/* Photo de profil */}
      <div className="card p-6">
        <h2 className="text-lg font-semibold mb-5">Photo de profil</h2>
        <PhotoUpload
          current={form.photoUrl}
          onSelect={(url) => { setForm(f => ({ ...f, photoUrl: url })); onPhotoChange(url) }}
          endpoint="/pros/me/photo"
          size="lg"
          label="Cliquer pour changer la photo"
        />
      </div>

      <GalleryEditor gallery={profile.gallery || []} onChange={onGalleryChange} />

      {/* Infos générales */}
      <div className="card p-6 space-y-4">
        <h2 className="text-lg font-semibold">Informations générales</h2>
        <div>
          <label className="label">Nom affiché</label>
          <input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </div>
        <div>
          <label className="label">Adresse des prestations</label>
          <input className="input" value={form.address} autoComplete="street-address"
            placeholder="12 rue des Lilas (laisser vide si vous vous déplacez chez les clientes)"
            onChange={(e) => setForm({ ...form, address: e.target.value })} />
          <p className="text-xs text-soft mt-1.5">
            Elle sera visible sur votre fiche et servira à vous placer sur la carte.
            Sans adresse, vous apparaissez au centre de votre ville.
          </p>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="label">Code postal</label>
            <input className="input" value={form.postalCode} inputMode="numeric" maxLength={5} placeholder="75011"
              onChange={(e) => setForm({ ...form, postalCode: e.target.value.replace(/\D/g, '') })} />
          </div>
          <div className="col-span-2">
            <label className="label">Ville</label>
            <input className="input" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
          </div>
        </div>
        {located && (
          <p className="text-xs text-green-700">📍 Position sur la carte : {located}</p>
        )}
        <div>
          <label className="label">Bio</label>
          <textarea className="input h-28 resize-none" value={form.bio}
            onChange={(e) => setForm({ ...form, bio: e.target.value })}
            placeholder="Parlez de votre expérience, vos spécialités..."
          />
        </div>
        <SocialFields value={form} onChange={(changed) => setForm({ ...form, ...changed })} />
        <div>
          <label className="label">
            SIRET <span className="text-soft">(facultatif)</span>
            {profile.siretVerified && form.siret === profile.siret && (
              <span className="ml-2 text-green-600 text-xs">✓ Vérifié</span>
            )}
          </label>
          <input className="input" value={form.siret} inputMode="numeric" maxLength={14} placeholder="14 chiffres"
            onChange={(e) => setForm({ ...form, siret: e.target.value.replace(/\s/g, '') })} />
          <p className="text-xs text-soft mt-1.5">
            Visible uniquement par vous et l'équipe Zuri, jamais par les clientes.
          </p>
        </div>
        <div>
          <label className="label">Spécialités</label>
          <div className="flex flex-wrap gap-2">
            {profile.specialties.map((s) => (
              <span key={s} className="badge bg-rose text-anthracite">{LABELS[s]}</span>
            ))}
          </div>
        </div>
      </div>

      <DepositEditor value={deposit} onChange={setDeposit} />

      {/* Prestations */}
      <div className="card p-6">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-semibold">Mes prestations</h2>
          <button type="button" onClick={addService} className="btn-primary text-xs">
            + Ajouter une prestation
          </button>
        </div>

        {services.length === 0 ? (
          <p className="text-sm text-soft text-center py-6">
            Aucune prestation — cliquez sur "+ Ajouter" pour commencer
          </p>
        ) : (
          <div className="space-y-4">
            {services.map((service, i) => (
              <div key={service.id} className="border border-line rounded-2xl p-4 space-y-3">
                <div className="flex items-center gap-4">
                  {/* Photo prestation */}
                  <div className="flex-shrink-0">
                    <PhotoUpload
                      current={service.photoUrl}
                      onSelect={(url) => handleServicePhoto(i, url)}
                      size="sm"
                      label="Photo"
                    />
                  </div>

                  <div className="flex-1 space-y-2">
                    <div>
                      <label className="label">Nom de la prestation</label>
                      <input
                        className="input"
                        placeholder="ex : Soin visage hydratant"
                        value={service.name}
                        onChange={(e) => updateService(i, 'name', e.target.value)}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="label">Prix (€)</label>
                        <input
                          type="number"
                          className="input"
                          value={service.price}
                          onChange={(e) => updateService(i, 'price', parseFloat(e.target.value) || 0)}
                        />
                      </div>
                      <div>
                        <label className="label">Durée (min)</label>
                        <input
                          type="number"
                          className="input"
                          value={service.durationMinutes}
                          onChange={(e) => updateService(i, 'durationMinutes', parseInt(e.target.value) || 30)}
                        />
                      </div>
                    </div>
                    <div>
                      <label className="label">Description (optionnel)</label>
                      <input
                        className="input"
                        placeholder="Détails de la prestation..."
                        value={service.description || ''}
                        onChange={(e) => updateService(i, 'description', e.target.value)}
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => removeService(i)}
                    className="text-red-400 hover:text-red-600 flex-shrink-0 p-1"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                        d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                    </svg>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Disponibilités */}
      <div className="card p-6">
        <h2 className="text-lg font-semibold mb-5">Mes disponibilités</h2>
        <p className="text-xs text-soft mb-4">
          Cochez les jours où vous travaillez et définissez vos horaires. Pour faire une pause dans la journée,
          ajoutez une deuxième plage : aucun rendez-vous ne sera proposé entre les deux.
        </p>
        <div className="space-y-3">
          {[1, 2, 3, 4, 5, 6, 0].map((day) => {
            const ranges = rangesOf(day)
            const active = ranges.length > 0
            const error = dayError(day)
            return (
              <div key={day} className={`flex items-start gap-4 rounded-xl px-4 py-3 border transition-colors ${active ? 'border-taupe/40 bg-cream' : 'border-line bg-white'}`}>
                <button
                  type="button"
                  onClick={() => toggleDay(day)}
                  aria-label={active ? `${DAYS[day]} : passer en repos` : `${DAYS[day]} : travailler ce jour`}
                  className={`w-10 h-6 mt-1.5 rounded-full transition-colors flex-shrink-0 relative ${active ? 'bg-gold' : 'bg-[#CFC9C4]'}`}
                >
                  <span className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${active ? 'translate-x-4' : 'translate-x-0.5'}`} />
                </button>
                <span className={`w-20 mt-2 text-sm font-medium flex-shrink-0 ${active ? 'text-anthracite' : 'text-soft'}`}>
                  {DAYS[day]}
                </span>
                {active ? (
                  <div className="flex-1 space-y-2">
                    {ranges.map((range, i) => (
                      <div key={range.id}>
                        {i === 1 && (
                          <p className="text-[11px] text-soft mb-2">
                            Pause de {ranges[0].endTime} à {range.startTime}
                          </p>
                        )}
                        <div className="flex items-center gap-2 flex-wrap">
                          <input
                            type="time"
                            value={range.startTime}
                            onChange={(e) => updateRange(range.id, 'startTime', e.target.value)}
                            className="input py-1.5 text-sm w-28"
                          />
                          <span className="text-soft text-sm">→</span>
                          <input
                            type="time"
                            value={range.endTime}
                            onChange={(e) => updateRange(range.id, 'endTime', e.target.value)}
                            className="input py-1.5 text-sm w-28"
                          />
                          {i === 1 && (
                            <button
                              type="button"
                              onClick={() => removeRange(range.id)}
                              className="text-xs text-red-500 hover:underline"
                            >
                              Supprimer la pause
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                    {ranges.length === 1 && (
                      <button
                        type="button"
                        onClick={() => addBreak(day)}
                        className="text-xs text-gold font-medium hover:underline"
                      >
                        + Ajouter une pause
                      </button>
                    )}
                    {error && <p role="alert" className="text-xs text-red-600">{error}</p>}
                  </div>
                ) : (
                  <span className="text-xs text-soft italic mt-2">Repos</span>
                )}
              </div>
            )
          })}
        </div>
      </div>

      {/* Plages d'indisponibilité */}
      <div className="card p-6">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className="text-lg font-semibold">Congés & indisponibilités</h2>
            <p className="text-xs text-soft mt-1">Bloquez une période entière (vacances, formation, etc.)</p>
          </div>
          <button
            type="button"
            onClick={() => setUnavailablePeriods(prev => [...prev, {
              id: `new-${Date.now()}`, proId: profile.id,
              startDate: format(new Date(), 'yyyy-MM-dd'),
              endDate: format(new Date(), 'yyyy-MM-dd'),
              reason: '',
            }])}
            className="btn-primary text-xs"
          >
            + Ajouter
          </button>
        </div>

        {unavailablePeriods.length === 0 ? (
          <p className="text-sm text-soft text-center py-4">Aucune période bloquée</p>
        ) : (
          <div className="space-y-3">
            {unavailablePeriods.map((period, i) => (
              <div key={period.id} className="flex items-center gap-3 bg-red-50 border border-red-200 rounded-xl px-4 py-3">
                <div className="flex-1 grid grid-cols-2 gap-2">
                  <div>
                    <label className="label text-xs">Du</label>
                    <input
                      type="date"
                      value={period.startDate}
                      onChange={(e) => setUnavailablePeriods(prev => prev.map((p, j) => j === i ? { ...p, startDate: e.target.value } : p))}
                      className="input py-1.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="label text-xs">Au</label>
                    <input
                      type="date"
                      value={period.endDate}
                      min={period.startDate}
                      onChange={(e) => setUnavailablePeriods(prev => prev.map((p, j) => j === i ? { ...p, endDate: e.target.value } : p))}
                      className="input py-1.5 text-sm"
                    />
                  </div>
                  <div className="col-span-2">
                    <input
                      className="input py-1.5 text-sm"
                      placeholder="Raison (optionnel) : vacances, formation..."
                      value={period.reason || ''}
                      onChange={(e) => setUnavailablePeriods(prev => prev.map((p, j) => j === i ? { ...p, reason: e.target.value } : p))}
                    />
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setUnavailablePeriods(prev => prev.filter((_, j) => j !== i))}
                  className="text-red-400 hover:text-red-600 flex-shrink-0"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                      d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                  </svg>
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Bouton save */}
      {saveError && (
        <div role="alert" className="bg-red-50 border border-red-200 text-red-700 rounded-xl px-4 py-3 text-sm">
          {saveError}
        </div>
      )}
      <button onClick={save} disabled={saving} className="btn-primary w-full py-3">
        {saving ? 'Enregistrement...' : saved ? '✓ Enregistré !' : 'Enregistrer toutes les modifications'}
      </button>
    </div>
  )
}

// ─── Products Manager ─────────────────────────────────────────────────────────

function ProductsManager({ products, setProducts }: {
  products: Product[]
  setProducts: React.Dispatch<React.SetStateAction<Product[]>>
}) {
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState({ name: '', category: 'SOIN', price: '', stock: '', description: '', photoUrl: '' })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function create() {
    if (form.name.trim().length < 2 || !(parseFloat(form.price) > 0)) {
      setError('Le produit doit avoir un nom et un prix.')
      return
    }
    setError('')
    setSaving(true)
    try {
      const { data } = await api.post<Product>('/products', {
        name: form.name, category: form.category,
        price: parseFloat(form.price), stock: parseInt(form.stock) || 0, description: form.description,
        photoUrl: form.photoUrl || undefined,
      })
      setProducts(p => [data, ...p])
      setShowForm(false)
      setForm({ name: '', category: 'SOIN', price: '', stock: '', description: '', photoUrl: '' })
    } catch (err: any) {
      setError(err.response?.data?.message || 'L\'ajout a échoué, réessayez.')
    } finally {
      setSaving(false)
    }
  }

  async function remove(id: string) {
    setError('')
    try {
      await api.delete(`/products/${id}`)
      setProducts(p => p.filter(x => x.id !== id))
    } catch {
      setError('La suppression a échoué, réessayez.')
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h2 className="text-lg font-semibold">Mes produits</h2>
        <button onClick={() => setShowForm(!showForm)} className="btn-primary text-xs">
          + Ajouter un produit
        </button>
      </div>

      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}

      {showForm && (
        <div className="card p-5 space-y-4">
          <h3 className="font-medium text-sm">Nouveau produit</h3>

          {/* Photo produit */}
          <div className="flex justify-center">
            <PhotoUpload
              current={form.photoUrl}
              onSelect={(url) => setForm(f => ({ ...f, photoUrl: url }))}
              size="lg"
              label="Ajouter une photo"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2">
              <label className="label">Nom du produit</label>
              <input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div>
              <label className="label">Catégorie</label>
              <select className="input" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                {['SOIN', 'MAQUILLAGE', 'PARFUM', 'ACCESSOIRE', 'AUTRE'].map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Prix (€)</label>
              <input type="number" className="input" value={form.price}
                onChange={(e) => setForm({ ...form, price: e.target.value })} />
            </div>
            <div>
              <label className="label">Stock</label>
              <input type="number" className="input" value={form.stock}
                onChange={(e) => setForm({ ...form, stock: e.target.value })} />
            </div>
            <div className="col-span-2">
              <label className="label">Description</label>
              <textarea className="input h-16 resize-none" value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </div>
          </div>
          <div className="flex gap-2">
            <button onClick={create} disabled={saving} className="btn-primary text-xs">
              {saving ? 'Ajout...' : 'Ajouter'}
            </button>
            <button onClick={() => setShowForm(false)} className="btn-ghost text-xs">Annuler</button>
          </div>
        </div>
      )}

      {products.length === 0 && !showForm ? (
        <div className="text-center py-12 text-soft">
          <p className="text-lg font-semibold mb-1">Aucun produit</p>
          <p className="text-sm">Ajoutez vos premiers produits à vendre</p>
        </div>
      ) : (
        <div className="space-y-3">
          {products.map((p) => (
            <div key={p.id} className="card p-4 flex items-center gap-4">
              <div className="w-14 h-14 rounded-xl bg-fog overflow-hidden flex-shrink-0">
                {p.photoUrl ? (
                  <img src={p.photoUrl} alt={p.name} className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <svg className="w-6 h-6 text-taupe/30" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1}
                        d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                    </svg>
                  </div>
                )}
              </div>
              <div className="flex-1">
                <p className="font-medium text-sm">{p.name}</p>
                <p className="text-xs text-soft">{p.category} · {formatPrice(p.price)} · {p.stock} en stock</p>
              </div>
              <button onClick={() => remove(p.id)} className="text-red-400 hover:text-red-600">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                    d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
