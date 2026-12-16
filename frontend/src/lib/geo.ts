import { ProProfile } from '../types'

export type Coords = [number, number]
export type LocatedPro = ProProfile & { lat: number; lng: number }

export const hasPosition = (p: ProProfile): p is LocatedPro => typeof p.lat === 'number' && typeof p.lng === 'number'
