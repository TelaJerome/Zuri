import prisma from './prisma'
import { addDays } from './slots'
import { Mail, sendMail } from './mail'

// Emails d'un rendez-vous : demande envoyée (cliente), nouvelle demande (pro), réponse de la pro (cliente)

const euros = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' })
const weekday = (day: string) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString('fr-FR', { weekday: 'long', timeZone: 'UTC' })

const load = (id: string) =>
  prisma.appointment.findUnique({
    where: { id },
    include: {
      service: { select: { name: true, price: true } },
      client: { select: { email: true, name: true, phone: true } },
      pro: { select: { name: true, address: true, postalCode: true, city: true, user: { select: { email: true } } } },
    },
  })
type Loaded = NonNullable<Awaited<ReturnType<typeof load>>>

function when(a: Loaded) {
  const day = a.date.toISOString().slice(0, 10)
  const date = a.date.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
  // Après minuit, on précise la nuit pour éviter une erreur de jour
  const night = a.startTime < '06:00' ? `\n(nuit de ${weekday(addDays(day, -1))} à ${weekday(day)})` : ''
  return `${date}\nde ${a.startTime} à ${a.endTime}${night}`
}

const place = (a: Loaded) =>
  a.pro.address ? `${a.pro.address}, ${a.pro.postalCode ?? ''} ${a.pro.city}`.replace(/\s+/g, ' ') : a.pro.city

const recap = (a: Loaded): Mail['rows'] => [
  ['Prestation', a.service.name],
  ['Date', when(a)],
  ['Avec', a.pro.name],
  ['Lieu', place(a)],
  ['Prix', euros.format(a.service.price)],
]

// Un email raté est noté dans les journaux, sans jamais faire échouer le rendez-vous
async function deliver(mails: Mail[]) {
  const results = await Promise.allSettled(mails.map(sendMail))
  for (const r of results) if (r.status === 'rejected') console.error('Email non envoyé', r.reason?.message ?? r.reason)
}

export async function mailNewRequest(id: string) {
  const a = await load(id)
  if (!a?.client) return
  const due = a.depositDueAt?.toLocaleString('fr-FR', {
    weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris',
  })
  const deposit = a.depositAmount ? euros.format(a.depositAmount) : null
  const client = a.client.name || a.client.email
  await deliver([
    {
      to: a.client.email,
      subject: `Votre demande est envoyée à ${a.pro.name}`,
      title: 'Votre demande est bien partie',
      intro: `${a.pro.name} a reçu votre demande de rendez-vous. Vous recevrez un email dès sa réponse.`,
      rows: [...recap(a), ['Acompte', deposit]],
      note: deposit && `Pensez à payer l'acompte de ${deposit} avant le ${due}, sinon votre rendez-vous risque d'être annulé. Le bouton de paiement est dans « Mes rendez-vous ».`,
      button: { label: 'Voir mes rendez-vous', path: '/mes-rendez-vous' },
    },
    {
      to: a.pro.user.email,
      subject: `Nouvelle demande de rendez-vous : ${client}`,
      title: 'Nouvelle demande de rendez-vous',
      intro: `${client} souhaite prendre rendez-vous. Confirmez ou refusez sa demande depuis votre agenda.`,
      rows: [
        ['Cliente', client],
        ['Téléphone', a.client.phone],
        ['Prestation', a.service.name],
        ['Date', when(a)],
        ['Prix', euros.format(a.service.price)],
        ['Acompte', deposit],
        ['Message', a.notes],
      ],
      note: deposit && 'Vérifiez que l\'acompte est arrivé sur votre PayPal avant de confirmer.',
      button: { label: 'Répondre à la demande', path: '/pro/dashboard' },
    },
  ])
}

// previous distingue une demande refusée d'un rendez-vous confirmé puis annulé
export async function mailProAnswer(id: string, previous: string) {
  const a = await load(id)
  if (!a?.client) return
  const answer =
    a.status === 'CONFIRMED'
      ? { subject: `Rendez-vous confirmé avec ${a.pro.name}`, title: 'Votre rendez-vous est confirmé', intro: `${a.pro.name} a confirmé votre rendez-vous. À bientôt !` }
      : previous === 'CONFIRMED'
        ? { subject: `Rendez-vous annulé par ${a.pro.name}`, title: 'Votre rendez-vous est annulé', intro: `${a.pro.name} a dû annuler votre rendez-vous.` }
        : { subject: `${a.pro.name} n'a pas pu accepter votre demande`, title: 'Votre demande n\'a pas été acceptée', intro: `${a.pro.name} n'est pas disponible pour ce rendez-vous. Vous pouvez choisir un autre créneau.` }
  const confirmed = a.status === 'CONFIRMED'
  await deliver([{
    to: a.client.email,
    ...answer,
    rows: recap(a),
    note: !confirmed && a.depositAmount ? `Si vous avez déjà payé l'acompte, contactez ${a.pro.name} par la messagerie Zuri pour le remboursement.` : null,
    button: confirmed
      ? { label: 'Voir mon rendez-vous', path: '/mes-rendez-vous' }
      : { label: 'Choisir un autre créneau', path: `/professionnelles/${a.proId}` },
  }])
}
