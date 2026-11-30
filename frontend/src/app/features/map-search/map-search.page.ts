import { ChangeDetectionStrategy, Component, ElementRef, OnInit, computed, effect, inject, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatExpansionModule } from '@angular/material/expansion';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTooltipModule } from '@angular/material/tooltip';
import { ActivatedRoute, Router } from '@angular/router';
import { debounceTime, distinctUntilChanged, finalize, map } from 'rxjs';
import { parseApiError } from '../../core/http/api-error';
import { GeocodingResult, GeoPoint } from '../../core/models/company.model';
import { SEARCH_RADII, SearchFilters } from '../../core/models/search.model';
import { GeocodingService } from '../../core/services/geocoding.service';
import { GeolocationService } from '../../core/services/geolocation.service';
import { JobCard } from '../../shared/components/job-card/job-card';
import { JobFilters } from '../../shared/components/job-filters/job-filters';
import { JobPanel } from './job-panel/job-panel';
import { MapSearchStore } from './map-search.store';
import { RadiusSlider } from './radius-slider/radius-slider';
import { ResultsMap } from './results-map/results-map';
import { activeFilterCount, stateFromParams, stateToParams } from './search-params';

type MobileView = 'list' | 'map';

/** Largura do painel da vaga sobre o mapa (px), incluindo a margem. Mantida em sincronia com o SCSS. */
export const JOB_PANEL_INSET = 440 + 12;

/**
 * Busca geográfica (funcionalidade principal). O ponto de referência vem de um endereço
 * (geocodificado pela API), da localização atual ou de um clique no mapa. Lista e mapa
 * exibem os mesmos resultados, vindos do MapSearchStore.
 */
@Component({
  selector: 'va-map-search-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [MapSearchStore],
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatButtonToggleModule,
    MatExpansionModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressSpinnerModule,
    MatTooltipModule,
    JobCard,
    JobFilters,
    JobPanel,
    RadiusSlider,
    ResultsMap,
  ],
  templateUrl: './map-search.page.html',
  styleUrl: './map-search.page.scss',
})
export class MapSearchPage implements OnInit {
  protected readonly store = inject(MapSearchStore);
  private readonly geocoding = inject(GeocodingService);
  private readonly geolocation = inject(GeolocationService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly addressControl = new FormControl('', { nonNullable: true, validators: [Validators.minLength(3)] });
  protected readonly keywordControl = new FormControl('', { nonNullable: true });

  protected readonly suggestions = signal<GeocodingResult[]>([]);
  protected readonly searchingAddress = signal(false);
  protected readonly locating = signal(false);
  protected readonly placeMessage = signal<string | null>(null);
  protected readonly view = signal<MobileView>('list');
  protected readonly filtersCount = computed(() => activeFilterCount(this.store.filters()));
  /** Vaga aberta no painel ao lado da lista (sobre o mapa). */
  protected readonly openedJobId = signal<number | null>(null);
  protected readonly mapInset = computed(() => (this.openedJobId() !== null ? JOB_PANEL_INSET : 0));

  /** Resultados por endereço já consultados nesta sessão (evita repetir a geocodificação). */
  private readonly addressCache = new Map<string, GeocodingResult[]>();

  constructor() {
    // Palavra-chave com debounce: não dispara uma busca a cada tecla.
    this.keywordControl.valueChanges
      .pipe(
        debounceTime(500),
        map((v) => v.trim()),
        distinctUntilChanged(),
        takeUntilDestroyed(),
      )
      .subscribe((keyword) => this.store.setFilters({ ...this.store.filters(), keyword: keyword || null }));

    // Mantém a URL em sincronia com o estado (links compartilháveis e "voltar" do navegador).
    effect(() => {
      const params = {
        ...stateToParams({ reference: this.store.reference(), radiusKm: this.store.radiusKm(), filters: this.store.filters() }),
        vaga: this.openedJobId(),
      };
      untracked(() => void this.router.navigate([], { relativeTo: this.route, queryParams: params, replaceUrl: true }));
    });

    // Seleção feita no mapa: rola a lista até o card correspondente.
    effect(() => {
      const id = this.store.selectedJobId();
      if (id !== null && this.store.selectionSource() === 'map') {
        untracked(() =>
          this.host.nativeElement
            .querySelector(`va-job-card[data-job-id="${id}"]`)
            ?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' }),
        );
      }
    });
  }

  ngOnInit(): void {
    const params = this.route.snapshot.queryParams;
    const state = stateFromParams(params);
    this.store.radiusKm.set(state.radiusKm);
    this.store.filters.set(state.filters);
    this.keywordControl.setValue(state.filters.keyword ?? '', { emitEvent: false });
    const openedJob = Number(params['vaga']);
    if (Number.isInteger(openedJob) && openedJob > 0) {
      this.openedJobId.set(openedJob);
    }

    if (state.reference) {
      this.addressControl.setValue(state.reference.label);
      this.store.setReference(state.reference);
    } else if (typeof params['q'] === 'string' && params['q'].trim().length >= 3) {
      // Vindo da página inicial com um endereço digitado.
      this.addressControl.setValue(params['q']);
      this.searchAddress();
    } else if (params['minhaLocalizacao']) {
      this.useMyLocation();
    }
  }

  protected searchAddress(): void {
    const query = this.addressControl.value.trim();
    if (query.length < 3) {
      this.placeMessage.set('Digite ao menos 3 caracteres do endereço, bairro ou cidade.');
      return;
    }
    if (this.searchingAddress()) {
      return;
    }

    const key = query.toLocaleLowerCase('pt-BR');
    const cached = this.addressCache.get(key);
    if (cached) {
      this.handleAddressResults(cached);
      return;
    }

    this.searchingAddress.set(true);
    this.placeMessage.set(null);
    this.geocoding
      .search(query)
      .pipe(finalize(() => this.searchingAddress.set(false)))
      .subscribe({
        next: (results) => {
          this.addressCache.set(key, results);
          this.handleAddressResults(results);
        },
        error: (error: unknown) => this.placeMessage.set(parseApiError(error, 'Não foi possível buscar o endereço.').message),
      });
  }

  protected chooseSuggestion(result: GeocodingResult): void {
    this.suggestions.set([]);
    this.placeMessage.set(null);
    this.addressControl.setValue(shortLabel(result));
    this.store.setReference({ latitude: result.latitude, longitude: result.longitude, label: shortLabel(result) });
  }

  protected useMyLocation(): void {
    this.locating.set(true);
    this.placeMessage.set(null);
    this.geolocation
      .current()
      .pipe(finalize(() => this.locating.set(false)))
      .subscribe({
        next: (point) => {
          this.suggestions.set([]);
          this.addressControl.setValue('Sua localização');
          this.store.setReference({ ...point, label: 'Sua localização' });
        },
        error: (error: Error) => this.placeMessage.set(error.message),
      });
  }

  protected onMapPick(point: GeoPoint): void {
    this.suggestions.set([]);
    this.placeMessage.set(null);
    this.addressControl.setValue('Ponto selecionado no mapa');
    this.store.setReference({ ...point, label: 'Ponto selecionado no mapa' });
  }

  protected onRadiusChange(radius: number): void {
    this.store.setRadius(radius);
  }

  protected onFiltersChange(filters: SearchFilters): void {
    this.store.setFilters({ ...filters, keyword: this.store.filters().keyword ?? null });
  }

  protected selectFromList(jobId: number): void {
    this.store.select(jobId, 'list');
  }

  /** Abre a vaga no painel sobre o mapa e destaca o marcador correspondente. */
  protected openJob(jobId: number): void {
    this.openedJobId.set(jobId);
    this.store.select(jobId, 'list');
  }

  /** Fecha o painel e devolve o foco ao card da vaga (navegação por teclado). */
  protected closePanel(): void {
    const id = this.openedJobId();
    this.openedJobId.set(null);
    this.host.nativeElement.querySelector<HTMLElement>(`va-job-card[data-job-id="${id}"] h3 a`)?.focus();
  }

  protected selectFromMap(jobId: number): void {
    this.store.select(jobId, 'map');
  }

  /** Sugere o próximo raio maior quando não há resultados. */
  protected readonly nextRadius = computed(() => SEARCH_RADII.find((r) => r > this.store.radiusKm()) ?? null);

  private handleAddressResults(found: GeocodingResult[]): void {
    const results = distinctPlaces(found);
    if (results.length === 0) {
      this.suggestions.set([]);
      this.placeMessage.set('Endereço não encontrado. Tente incluir bairro e cidade, ou clique no mapa.');
    } else if (results.length === 1) {
      this.chooseSuggestion(results[0]);
    } else {
      this.suggestions.set(results);
      this.placeMessage.set('Encontramos mais de um lugar. Escolha o correto:');
    }
  }
}

/**
 * Remove lugares repetidos: o Nominatim costuma devolver o mesmo bairro como "bairro" e como
 * limite administrativo, com o mesmo nome e coordenadas a poucos metros de distância.
 */
export function distinctPlaces(results: GeocodingResult[]): GeocodingResult[] {
  const seen = new Set<string>();
  return results.filter((r) => {
    const key = r.displayName.trim().toLocaleLowerCase('pt-BR');
    if (seen.has(key)) {
      return false;
    }
    seen.add(key);
    return true;
  });
}

/** "Rua X, Centro, Florianópolis - SC" a partir do resultado da geocodificação. */
export function shortLabel(result: GeocodingResult): string {
  const parts = [result.street, result.neighborhood, result.city].filter(Boolean);
  const label = parts.length ? parts.join(', ') + (result.state ? ` - ${result.state}` : '') : result.displayName;
  return label.length > 90 ? `${label.slice(0, 87)}…` : label;
}
