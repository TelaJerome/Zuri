import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { Circle, MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { ProProfile } from '../../types'
import { LABELS } from '../ui/SpecialtyBadge'
import { formatPrice } from '../../lib/format'

export type Coords = [number, number]
type LocatedPro = ProProfile & { lat: number; lng: number }

export const hasPosition = (p: ProProfile): p is LocatedPro => typeof p.lat === 'number' && typeof p.lng === 'number'

const userIcon = L.divIcon({
  className: '',
  html: '<div style="background:#3b82f6;width:16px;height:16px;border-radius:50%;border:3px solid white;box-shadow:0 2px 8px rgba(59,130,246,.5)"></div>',
  iconSize: [16, 16],
  iconAnchor: [8, 8],
})

const priceIcon = (pro: ProProfile) => {
  const price = pro.services?.[0]?.price
  return L.divIcon({ className: 'price-pin', html: price ? formatPrice(price) : '•', iconSize: [64, 30] })
}

// Cadre la carte sur les résultats, ou sur la zone autour de la cliente
function Framing({ points, around, visible }: { points: Coords[]; around: { center: Coords; radius: number } | null; visible: boolean }) {
  const map = useMap()
  const key = JSON.stringify([points, around])
  useEffect(() => {
    if (!visible) return
    map.invalidateSize()
    if (around) map.fitBounds(L.latLng(around.center).toBounds(around.radius * 2))
    else if (points.length === 1) map.setView(points[0], 13)
    else if (points.length > 1) map.fitBounds(L.latLngBounds(points), { padding: [50, 50], maxZoom: 13 })
  }, [key, visible, map])
  return null
}

interface Props {
  pros: ProProfile[]
  around: { center: Coords; radius: number } | null
  visible: boolean
}

export default function ProMap({ pros, around, visible }: Props) {
  const located = pros.filter(hasPosition)
  return (
    // isolate : les boutons de la carte restent sous le menu et les fenêtres
    <MapContainer center={[46.6, 2.4]} zoom={6} scrollWheelZoom={false} className="w-full h-full isolate">
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <Framing points={located.map((p) => [p.lat, p.lng])} around={around} visible={visible} />
      {around && (
        <>
          <Marker position={around.center} icon={userIcon} title="Votre position" />
          <Circle center={around.center} radius={around.radius} pathOptions={{ color: '#3b82f6', fillOpacity: 0.06, weight: 1 }} />
        </>
      )}
      {located.map((pro) => (
        <Marker key={pro.id} position={[pro.lat, pro.lng]} icon={priceIcon(pro)} title={pro.name}>
          <Popup>
            <span className="block font-sans text-sm">
              <strong className="block font-semibold text-base">{pro.name}</strong>
              <span className="block text-soft">{pro.specialties.map((s) => LABELS[s]).join(', ')}</span>
              <span className="block text-soft mb-2">{pro.address || pro.city}</span>
              <Link to={`/professionnelles/${pro.id}`} className="font-medium underline !text-gold">Voir la fiche</Link>
            </span>
          </Popup>
        </Marker>
      ))}
    </MapContainer>
  )
}
