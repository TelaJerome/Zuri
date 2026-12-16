import { useEffect } from 'react'
import { useMap } from 'react-leaflet'
import L from 'leaflet'
import { maplibreGL } from '@maplibre/maplibre-gl-leaflet'
import { setWorkerUrl } from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import 'maplibre-gl/dist/maplibre-gl.css'

setWorkerUrl(workerUrl)

// Fond de carte OpenFreeMap : gratuit, sans clé, usage commercial autorisé
const STYLE_URL = 'https://tiles.openfreemap.org/styles/bright'

const OSM = '<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a>'

// Routes claires et fond doux, pour que les prix ressortent
function roadColor(id: string) {
  if (!/^(highway|bridge|tunnel)-/.test(id) || /path|railway|track/.test(id)) return null
  if (id.endsWith('-casing')) return /motorway|trunk/.test(id) ? '#E6D3A8' : '#E2DDD8'
  return /motorway|trunk/.test(id) ? '#FBEBC4' : '#FFFFFF'
}

export default function BaseMap() {
  const map = useMap()

  useEffect(() => {
    // En haut : en bas, les boutons flottants cacheraient la mention obligatoire des sources
    map.attributionControl.setPrefix(false).setPosition('topright')
    let layer: L.Layer
    try {
      const vector = maplibreGL({ style: STYLE_URL })
      vector.addTo(map)
      layer = vector

      // Couleurs adoucies, et noms des lieux en français quand ils existent
      const gl = vector.getMaplibreMap()
      gl.once('style.load', () => {
        for (const { id, type } of gl.getStyle().layers) {
          const color = type === 'line' && roadColor(id)
          if (color) gl.setPaintProperty(id, 'line-color', color)
          if (id === 'ferry') gl.setLayoutProperty(id, 'visibility', 'none')
          if (type === 'symbol' && JSON.stringify(gl.getLayoutProperty(id, 'text-field') ?? '').includes('name')) {
            gl.setLayoutProperty(id, 'text-field', ['coalesce', ['get', 'name:fr'], ['get', 'name']])
          }
        }
      })
    } catch {
      // Appareil sans accélération graphique : carte classique
      layer = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: OSM }).addTo(map)
    }
    return () => {
      layer.remove()
    }
  }, [map])

  return null
}
