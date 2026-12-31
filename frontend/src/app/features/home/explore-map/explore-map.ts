import { Location } from '@angular/common';
import { ChangeDetectionStrategy, Component, ElementRef, OnDestroy, afterNextRender, inject, signal, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import * as L from 'leaflet';
import { Subject, debounceTime, switchMap, catchError, of } from 'rxjs';
import { JobMapMarker, MapBounds } from '../../../core/models/search.model';
import { JobSearchService } from '../../../core/services/job-search.service';
import { DEFAULT_CENTER, addOsmTiles, pinIcon } from '../../../shared/components/map/map-config';
import { escapeHtml } from '../../../shared/pipes/format.pipes';

/**
 * Mapa de exploração da página inicial: mostra as vagas publicadas na área visível
 * (`GET /api/jobs/map`) e recarrega, com debounce, ao arrastar ou aproximar o mapa.
 */
@Component({
  selector: 'va-explore-map',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div #mapElement class="map" role="application" aria-label="Mapa com as vagas publicadas na região"></div>
    @if (message(); as m) {
      <p class="message" role="status">{{ m }}</p>
    }
  `,
  styles: `
    :host { display: block; position: relative; }
    .map { height: 420px; border-radius: var(--va-radius-lg); overflow: hidden; z-index: 0; box-shadow: var(--va-shadow-md); }
    .message {
      position: absolute; left: 50%; bottom: 16px; z-index: 500; transform: translateX(-50%);
      margin: 0; padding: 6px 14px; border-radius: 999px; background: var(--mat-sys-surface); box-shadow: var(--va-shadow-md);
      font: var(--mat-sys-label-large); white-space: nowrap;
    }
  `,
})
export class ExploreMap implements OnDestroy {
  private readonly api = inject(JobSearchService);
  private readonly router = inject(Router);
  private readonly location = inject(Location);
  private readonly mapElement = viewChild.required<ElementRef<HTMLDivElement>>('mapElement');
  private readonly boundsChanges = new Subject<MapBounds>();
  private readonly layer = L.layerGroup();
  private map?: L.Map;

  protected readonly message = signal<string | null>(null);

  constructor() {
    afterNextRender(() => this.init());
    this.boundsChanges
      .pipe(
        debounceTime(400),
        switchMap((bounds) => this.api.map(bounds).pipe(catchError(() => of(null)))),
      )
      .subscribe((response) => {
        if (!response) {
          this.layer.clearLayers();
          this.message.set('Aproxime o mapa para ver as vagas.');
          return;
        }
        this.draw(response.markers);
        this.message.set(
          response.markers.length === 0
            ? 'Nenhuma vaga nesta área. Arraste o mapa.'
            : response.truncated
              ? 'Mostrando as vagas mais recentes. Aproxime para ver todas.'
              : null,
        );
      });
  }

  ngOnDestroy(): void {
    this.boundsChanges.complete();
    this.map?.remove();
  }

  private init(): void {
    this.map = L.map(this.mapElement().nativeElement, { scrollWheelZoom: false }).setView(
      [DEFAULT_CENTER.latitude, DEFAULT_CENTER.longitude],
      11,
    );
    addOsmTiles(this.map);
    this.layer.addTo(this.map);
    this.map.on('moveend', () => this.emitBounds());
    this.map.on('popupopen', (e: L.PopupEvent) =>
      e.popup
        .getElement()
        ?.querySelectorAll<HTMLAnchorElement>('a[data-job-id]')
        .forEach((link) =>
          L.DomEvent.on(link, 'click', (event) => {
            L.DomEvent.preventDefault(event);
            void this.router.navigate(['/vagas', link.dataset['jobId']]);
          }),
        ),
    );
    this.emitBounds();
  }

  private emitBounds(): void {
    const b = this.map!.getBounds();
    this.boundsChanges.next({
      minLatitude: b.getSouth(),
      maxLatitude: b.getNorth(),
      minLongitude: b.getWest(),
      maxLongitude: b.getEast(),
    });
  }

  private draw(markers: JobMapMarker[]): void {
    this.layer.clearLayers();
    const byPlace = new Map<number, JobMapMarker[]>();
    markers.forEach((m) => byPlace.set(m.establishmentId, [...(byPlace.get(m.establishmentId) ?? []), m]));

    for (const jobs of byPlace.values()) {
      const items = jobs
        .map((j) => `<li><a href="${escapeHtml(this.location.prepareExternalUrl(`/vagas/${j.id}`))}" data-job-id="${j.id}">${escapeHtml(j.title)}</a><span>${escapeHtml(j.companyName)}</span></li>`)
        .join('');
      L.marker([jobs[0].latitude, jobs[0].longitude], { icon: pinIcon('primary', jobs.length > 1 ? String(jobs.length) : undefined) })
        .bindPopup(`<div class="va-popup"><ul>${items}</ul></div>`, { maxWidth: 260 })
        .addTo(this.layer);
    }
  }
}
