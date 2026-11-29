import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  afterNextRender,
  effect,
  inject,
  input,
  output,
  untracked,
  viewChild,
} from '@angular/core';
import { Router } from '@angular/router';
import * as L from 'leaflet';
import { GeoPoint } from '../../../core/models/company.model';
import { ReferencePoint } from '../../../core/models/search.model';
import { DEFAULT_CENTER, addOsmTiles, pinIcon } from '../../../shared/components/map/map-config';
import { escapeHtml, formatDistance } from '../../../shared/pipes/format.pipes';
import { LocationGroup, SelectionSource } from '../map-search.store';

const REFERENCE_ICON = L.divIcon({
  className: 'va-reference',
  html: '<span class="va-reference__pulse"></span><span class="va-reference__dot"></span>',
  iconSize: [22, 22],
  iconAnchor: [11, 11],
});

/**
 * Mapa da busca por proximidade: ponto de referência, círculo do raio e um marcador por local
 * (vagas do mesmo estabelecimento agrupadas). Clicar no mapa define um novo ponto de referência.
 */
@Component({
  selector: 'va-results-map',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div #mapElement class="map" role="application" aria-label="Mapa de vagas. Clique no mapa para buscar a partir de um ponto."></div>`,
  styles: `
    :host { display: block; height: 100%; }
    .map { height: 100%; min-height: 320px; z-index: 0; }
  `,
})
export class ResultsMap implements OnDestroy {
  readonly reference = input<ReferencePoint | null>(null);
  readonly radiusKm = input.required<number>();
  readonly groups = input.required<LocationGroup[]>();
  readonly selectedJobId = input<number | null>(null);
  readonly selectionSource = input<SelectionSource | null>(null);
  /** Muda a cada nova busca: reenquadra o mapa no círculo do raio. */
  readonly searchVersion = input(0);

  readonly pointPick = output<GeoPoint>();
  readonly jobSelect = output<number>();

  private readonly router = inject(Router);
  private readonly mapElement = viewChild.required<ElementRef<HTMLDivElement>>('mapElement');
  private map?: L.Map;
  private referenceMarker?: L.Marker;
  private circle?: L.Circle;
  private readonly markersLayer = L.layerGroup();
  private readonly markers = new Map<number, { marker: L.Marker; group: LocationGroup }>();
  private resizeObserver?: ResizeObserver;
  private lastFittedVersion = -1;
  /** Enquadramento adiado: o mapa estava oculto (tamanho zero), como na visão "Lista" do celular. */
  private pendingFit = false;

  constructor() {
    afterNextRender(() => {
      this.initMap();
      this.drawReference();
      this.drawMarkers();
    });
    effect(() => {
      this.reference();
      this.radiusKm();
      untracked(() => this.drawReference());
    });
    effect(() => {
      this.groups();
      this.searchVersion();
      untracked(() => this.drawMarkers());
    });
    effect(() => {
      const selected = this.selectedJobId();
      const source = this.selectionSource();
      untracked(() => this.highlight(selected, source === 'list'));
    });
  }

  ngOnDestroy(): void {
    this.resizeObserver?.disconnect();
    this.map?.remove();
  }

  private initMap(): void {
    const start = this.reference() ?? DEFAULT_CENTER;
    this.map = L.map(this.mapElement().nativeElement).setView([start.latitude, start.longitude], 12);
    addOsmTiles(this.map);
    this.markersLayer.addTo(this.map);
    this.map.on('click', (e: L.LeafletMouseEvent) =>
      this.pointPick.emit({ latitude: round(e.latlng.lat), longitude: round(e.latlng.lng) }),
    );
    // Links dos popups: navegação interna do Angular (sem recarregar a página).
    this.map.on('popupopen', (e: L.PopupEvent) => {
      e.popup
        .getElement()
        ?.querySelectorAll<HTMLAnchorElement>('a[data-job-id]')
        .forEach((link) =>
          L.DomEvent.on(link, 'click', (event) => {
            L.DomEvent.preventDefault(event);
            void this.router.navigate(['/vagas', link.dataset['jobId']]);
          }),
        );
    });
    this.resizeObserver = new ResizeObserver(() => {
      this.map?.invalidateSize();
      if (this.pendingFit && this.isVisible()) {
        this.fitToRadius();
      }
    });
    this.resizeObserver.observe(this.mapElement().nativeElement);
  }

  private drawReference(): void {
    if (!this.map) {
      return;
    }
    const reference = this.reference();
    this.referenceMarker?.remove();
    this.circle?.remove();
    if (!reference) {
      return;
    }
    const center = L.latLng(reference.latitude, reference.longitude);
    this.circle = L.circle(center, {
      radius: this.radiusKm() * 1000,
      color: '#0f766e',
      weight: 2,
      fillColor: '#0f766e',
      fillOpacity: 0.07,
      interactive: false,
    }).addTo(this.map);
    this.referenceMarker = L.marker(center, { icon: REFERENCE_ICON, interactive: false, keyboard: false, zIndexOffset: 1000 })
      .addTo(this.map);
  }

  private drawMarkers(): void {
    if (!this.map) {
      return;
    }
    this.markersLayer.clearLayers();
    this.markers.clear();

    for (const group of this.groups()) {
      const count = group.jobs.length;
      const marker = L.marker([group.latitude, group.longitude], {
        icon: pinIcon('primary', count > 1 ? String(count) : undefined),
        title: count > 1 ? `${count} vagas neste local` : group.jobs[0].title,
        riseOnHover: true,
      })
        .bindPopup(popupHtml(group), { maxWidth: 280, autoPanPadding: [24, 24] })
        .on('click', () => this.jobSelect.emit(group.jobs[0].id));
      marker.addTo(this.markersLayer);
      this.markers.set(group.establishmentId, { marker, group });
    }

    // Reenquadra no raio apenas quando é uma nova busca (não ao carregar mais resultados).
    const version = this.searchVersion();
    if (this.circle && version !== this.lastFittedVersion) {
      this.lastFittedVersion = version;
      if (this.isVisible()) {
        this.fitToRadius();
      } else {
        this.pendingFit = true;
      }
    }
    this.highlight(this.selectedJobId(), false);
  }

  private fitToRadius(): void {
    this.pendingFit = false;
    if (this.map && this.circle) {
      this.map.fitBounds(this.circle.getBounds(), { padding: [24, 24] });
    }
  }

  private isVisible(): boolean {
    const element = this.mapElement().nativeElement;
    return element.clientWidth > 0 && element.clientHeight > 0;
  }

  private highlight(jobId: number | null, focus: boolean): void {
    for (const { marker, group } of this.markers.values()) {
      const selected = jobId !== null && group.jobs.some((j) => j.id === jobId);
      const count = group.jobs.length;
      marker.setIcon(pinIcon(selected ? 'selected' : 'primary', count > 1 ? String(count) : undefined));
      marker.setZIndexOffset(selected ? 500 : 0);
      if (selected && focus && this.map) {
        this.map.flyTo(marker.getLatLng(), Math.max(this.map.getZoom(), 15), { duration: 0.6 });
        marker.openPopup();
      }
    }
  }
}

function popupHtml(group: LocationGroup): string {
  const first = group.jobs[0];
  const heading = group.jobs.length > 1 ? `<p class="va-popup__count">${group.jobs.length} vagas neste local</p>` : '';
  const items = group.jobs
    .map(
      (job) =>
        `<li><a href="/vagas/${job.id}" data-job-id="${job.id}">${escapeHtml(job.title)}</a>` +
        `<span>${escapeHtml(job.companyName)}</span></li>`,
    )
    .join('');
  const distance = first.distanceKm !== null ? `<p class="va-popup__distance">${formatDistance(first.distanceKm)} do ponto de busca</p>` : '';
  return `<div class="va-popup">${heading}<ul>${items}</ul><p class="va-popup__place">${escapeHtml(first.neighborhood)}, ${escapeHtml(first.city)}</p>${distance}</div>`;
}

function round(value: number): number {
  return Math.round(value * 1e6) / 1e6;
}
