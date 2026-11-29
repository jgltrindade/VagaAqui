import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  afterNextRender,
  effect,
  input,
  output,
  viewChild,
} from '@angular/core';
import * as L from 'leaflet';
import { GeoPoint } from '../../../core/models/company.model';
import { DEFAULT_CENTER, addOsmTiles, pinIcon } from './map-config';

/**
 * Mapa para marcar um ponto: clique no mapa ou arraste o marcador para ajustar.
 * Usado para confirmar a localização de estabelecimentos.
 */
@Component({
  selector: 'va-location-picker',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div #mapElement class="map" role="application" [attr.aria-label]="ariaLabel()"></div>`,
  styles: `
    :host { display: block; }
    .map {
      height: var(--va-map-height, 320px);
      border-radius: var(--va-radius-md);
      border: 1px solid var(--mat-sys-outline-variant);
      overflow: hidden;
      z-index: 0;
    }
  `,
})
export class LocationPicker implements OnDestroy {
  readonly position = input<GeoPoint | null>(null);
  readonly ariaLabel = input('Mapa: clique para marcar o local');
  /** Somente exibição (detalhes da vaga): sem clique nem arraste. */
  readonly readonly = input(false);
  readonly positionChange = output<GeoPoint>();

  private readonly mapElement = viewChild.required<ElementRef<HTMLDivElement>>('mapElement');
  private map?: L.Map;
  private marker?: L.Marker;
  private resizeObserver?: ResizeObserver;

  constructor() {
    afterNextRender(() => this.initMap());
    effect(() => this.syncMarker(this.position(), true));
  }

  ngOnDestroy(): void {
    this.resizeObserver?.disconnect();
    this.map?.remove();
  }

  private initMap(): void {
    const start = this.position() ?? DEFAULT_CENTER;
    this.map = L.map(this.mapElement().nativeElement, { zoomControl: true }).setView(
      [start.latitude, start.longitude],
      this.position() ? 17 : 12,
    );
    addOsmTiles(this.map);
    if (this.readonly()) {
      this.map.scrollWheelZoom.disable();
    } else {
      this.map.on('click', (event: L.LeafletMouseEvent) => this.select(event.latlng));
    }

    // O mapa pode nascer oculto (abas, layout responsivo): recalcula o tamanho quando o contêiner muda.
    this.resizeObserver = new ResizeObserver(() => this.map?.invalidateSize());
    this.resizeObserver.observe(this.mapElement().nativeElement);
    this.syncMarker(this.position(), false);
  }

  private select(latlng: L.LatLng): void {
    const point = { latitude: round(latlng.lat), longitude: round(latlng.lng) };
    this.syncMarker(point, false);
    this.positionChange.emit(point);
  }

  private syncMarker(point: GeoPoint | null, recenter: boolean): void {
    if (!this.map) {
      return;
    }
    if (!point) {
      this.marker?.remove();
      this.marker = undefined;
      return;
    }

    const latlng = L.latLng(point.latitude, point.longitude);
    if (!this.marker) {
      this.marker = L.marker(latlng, {
        icon: pinIcon('accent'),
        draggable: !this.readonly(),
        keyboard: !this.readonly(),
        title: 'Local de trabalho',
      })
        .addTo(this.map)
        .on('dragend', () => this.select(this.marker!.getLatLng()));
    } else {
      this.marker.setLatLng(latlng);
    }
    if (recenter) {
      this.map.setView(latlng, Math.max(this.map.getZoom(), 16));
    }
  }
}

function round(value: number): number {
  return Math.round(value * 1e6) / 1e6;
}
