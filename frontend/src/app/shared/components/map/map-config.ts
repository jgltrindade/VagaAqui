import * as L from 'leaflet';
import { GeoPoint } from '../../../core/models/company.model';

/** Centro de Florianópolis: ponto inicial quando ainda não há localização definida. */
export const DEFAULT_CENTER: GeoPoint = { latitude: -27.5949, longitude: -48.5482 };

/**
 * Tiles do OpenStreetMap com a atribuição obrigatória. A política de uso dos tiles públicos
 * não permite tráfego intenso: em produção com volume, configure um provedor próprio.
 */
export function addOsmTiles(map: L.Map): L.TileLayer {
  return L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>',
  }).addTo(map);
}

/** Marcador em SVG (sem imagens externas, evitando o problema de caminhos de ícones do Leaflet em bundlers). */
export function pinIcon(variant: 'primary' | 'accent' | 'selected' = 'primary', label?: string): L.DivIcon {
  const badge = label ? `<span class="va-pin__badge">${label}</span>` : '';
  return L.divIcon({
    className: `va-pin va-pin--${variant}`,
    html:
      '<svg viewBox="0 0 32 40" aria-hidden="true"><path d="M16 0C7.2 0 0 7 0 15.7 0 27.4 16 40 16 40s16-12.6 16-24.3C32 7 24.8 0 16 0z"/>' +
      '<circle cx="16" cy="15.5" r="6" fill="#fff"/></svg>' + badge,
    iconSize: [32, 40],
    iconAnchor: [16, 40],
    popupAnchor: [0, -36],
  });
}
