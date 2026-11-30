import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, catchError, map, of, switchMap, tap } from 'rxjs';
import { parseApiError } from '../../core/http/api-error';
import { DEFAULT_RADIUS_KM, JobSummary, ReferencePoint, SearchFilters } from '../../core/models/search.model';
import { JobSearchService } from '../../core/services/job-search.service';

/** Vagas de um mesmo local (estabelecimento): um único marcador no mapa. */
export interface LocationGroup {
  establishmentId: number;
  latitude: number;
  longitude: number;
  jobs: JobSummary[];
}

/** Agrupa as vagas por estabelecimento, preservando a ordem de distância da lista. */
export function groupByLocation(jobs: JobSummary[]): LocationGroup[] {
  const groups = new Map<number, LocationGroup>();
  for (const job of jobs) {
    const group = groups.get(job.establishmentId);
    if (group) {
      group.jobs.push(job);
    } else {
      groups.set(job.establishmentId, {
        establishmentId: job.establishmentId,
        latitude: job.latitude,
        longitude: job.longitude,
        jobs: [job],
      });
    }
  }
  return [...groups.values()];
}

export type SelectionSource = 'list' | 'map';

interface SearchRequest {
  reference: ReferencePoint;
  radiusKm: number;
  filters: SearchFilters;
  page: number;
  append: boolean;
}

export const PAGE_SIZE = 20;

/**
 * Estado da busca por proximidade. A lista e o mapa leem a MESMA coleção (`items`): os marcadores
 * são derivados dela (`groups`), então ambos sempre mostram os mesmos resultados. "Carregar mais"
 * acrescenta itens a essa coleção, atualizando lista e mapa juntos.
 */
@Injectable()
export class MapSearchStore {
  private readonly api = inject(JobSearchService);
  private readonly requests = new Subject<SearchRequest>();

  readonly reference = signal<ReferencePoint | null>(null);
  readonly radiusKm = signal<number>(DEFAULT_RADIUS_KM);
  readonly filters = signal<SearchFilters>({});

  readonly items = signal<JobSummary[]>([]);
  readonly total = signal(0);
  readonly page = signal(0);
  readonly loading = signal(false);
  readonly loadingMore = signal(false);
  readonly error = signal<string | null>(null);
  /** Incrementado a cada nova busca (não em "carregar mais"): o mapa reenquadra o raio. */
  readonly searchVersion = signal(0);

  readonly selectedJobId = signal<number | null>(null);
  readonly selectionSource = signal<SelectionSource | null>(null);

  readonly groups = computed(() => groupByLocation(this.items()));
  /**
   * Vagas destacadas na lista: ao escolher um local no mapa, todas as vagas dele; ao escolher
   * na lista, só a vaga clicada.
   */
  readonly highlightedJobIds = computed(() => {
    const id = this.selectedJobId();
    if (id === null) {
      return new Set<number>();
    }
    const group = this.selectionSource() === 'map' ? this.groupOf(id) : undefined;
    return new Set(group ? group.jobs.map((j) => j.id) : [id]);
  });
  readonly hasMore = computed(() => this.items().length < this.total());
  readonly hasSearched = computed(() => this.searchVersion() > 0);

  constructor() {
    this.requests
      .pipe(
        // Uma nova busca cancela a anterior (evita resultados fora de ordem).
        switchMap((request) =>
          this.api.nearby(request.reference, request.radiusKm, request.filters, request.page, PAGE_SIZE).pipe(
            map((result) => ({ request, result, error: null as string | null })),
            catchError((error: unknown) =>
              of({ request, result: null, error: parseApiError(error, 'Não foi possível buscar as vagas.').message }),
            ),
          ),
        ),
        tap(({ request, result, error }) => {
          this.loading.set(false);
          this.loadingMore.set(false);
          if (error || !result) {
            this.error.set(error);
            return;
          }
          this.error.set(null);
          this.total.set(result.totalCount);
          this.page.set(request.page);
          this.items.update((current) => (request.append ? [...current, ...result.items] : result.items));
        }),
        takeUntilDestroyed(inject(DestroyRef)),
      )
      .subscribe();
  }

  setReference(point: ReferencePoint): void {
    this.reference.set(point);
    this.search();
  }

  setRadius(radiusKm: number): void {
    this.radiusKm.set(radiusKm);
    this.search();
  }

  setFilters(filters: SearchFilters): void {
    this.filters.set(filters);
    this.search();
  }

  /** Nova busca (página 1). Sem ponto de referência, não há o que buscar. */
  search(): void {
    const reference = this.reference();
    if (!reference) {
      return;
    }
    this.loading.set(true);
    this.selectedJobId.set(null);
    this.searchVersion.update((v) => v + 1);
    this.requests.next({ reference, radiusKm: this.radiusKm(), filters: this.filters(), page: 1, append: false });
  }

  loadMore(): void {
    const reference = this.reference();
    if (!reference || !this.hasMore() || this.loadingMore()) {
      return;
    }
    this.loadingMore.set(true);
    this.requests.next({ reference, radiusKm: this.radiusKm(), filters: this.filters(), page: this.page() + 1, append: true });
  }

  select(jobId: number | null, source: SelectionSource): void {
    this.selectedJobId.set(jobId);
    this.selectionSource.set(source);
  }

  /** Grupo (marcador) que contém a vaga. */
  groupOf(jobId: number): LocationGroup | undefined {
    return this.groups().find((g) => g.jobs.some((j) => j.id === jobId));
  }
}
