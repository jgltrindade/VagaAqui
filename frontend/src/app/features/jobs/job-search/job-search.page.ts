import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Subject, catchError, map, of, switchMap, tap } from 'rxjs';
import { parseApiError } from '../../../core/http/api-error';
import { PagedResult } from '../../../core/models/job.model';
import { JobSummary, SearchFilters } from '../../../core/models/search.model';
import { JobSearchService } from '../../../core/services/job-search.service';
import { JobCard } from '../../../shared/components/job-card/job-card';
import { JobFilters } from '../../../shared/components/job-filters/job-filters';
import { filtersFromParams, filtersToQueryParams } from '../../map-search/search-params';

export const SEARCH_PAGE_SIZE = 12;

/** Busca tradicional (RF06): palavra-chave, cargo, cidade e filtros, com paginação no backend. */
@Component({
  selector: 'va-job-search-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatPaginatorModule,
    MatProgressSpinnerModule,
    JobCard,
    JobFilters,
  ],
  template: `
    <div class="va-container page">
      <header class="page__header">
        <div>
          <h1>Buscar vagas</h1>
          <p>Vagas presenciais publicadas, das mais recentes para as mais antigas.</p>
        </div>
        <a mat-stroked-button routerLink="/mapa"><mat-icon>map</mat-icon> Buscar pelo mapa</a>
      </header>

      <form class="searchbar" [formGroup]="form" (ngSubmit)="submit()" role="search">
        <mat-form-field appearance="outline" subscriptSizing="dynamic">
          <mat-icon matPrefix>search</mat-icon>
          <mat-label>Palavra-chave</mat-label>
          <input matInput formControlName="keyword" placeholder="Ex.: atendimento, padaria" maxlength="100" />
        </mat-form-field>
        <mat-form-field appearance="outline" subscriptSizing="dynamic">
          <mat-icon matPrefix>badge</mat-icon>
          <mat-label>Cargo</mat-label>
          <input matInput formControlName="title" placeholder="Ex.: Recepcionista" maxlength="100" />
        </mat-form-field>
        <mat-form-field appearance="outline" subscriptSizing="dynamic">
          <mat-icon matPrefix>location_city</mat-icon>
          <mat-label>Cidade</mat-label>
          <input matInput formControlName="city" placeholder="Ex.: Florianópolis" maxlength="100" />
        </mat-form-field>
        <button mat-flat-button type="submit">Buscar</button>
      </form>

      <div class="layout">
        <aside class="layout__filters" aria-label="Filtros">
          <h2><mat-icon>tune</mat-icon> Filtros</h2>
          <va-job-filters [value]="filters()" (valueChange)="onFiltersChange($event)" />
        </aside>

        <section class="layout__results" aria-live="polite">
          @if (loading()) {
            <div class="state" role="status"><mat-progress-spinner mode="indeterminate" diameter="40" /> Buscando vagas…</div>
          } @else if (error(); as message) {
            <div class="state" role="alert">
              <mat-icon>cloud_off</mat-icon>
              <p>{{ message }}</p>
              <button mat-stroked-button type="button" (click)="load()">Tentar novamente</button>
            </div>
          } @else if (result(); as r) {
            @if (r.totalCount === 0) {
              <div class="state">
                <mat-icon>search_off</mat-icon>
                <h2>Nenhuma vaga encontrada</h2>
                <p>Tente outras palavras, remova filtros ou procure vagas perto de você no mapa.</p>
                <a mat-flat-button routerLink="/mapa">Abrir o mapa de vagas</a>
              </div>
            } @else {
              <p class="count"><strong>{{ r.totalCount }}</strong> {{ r.totalCount === 1 ? 'vaga encontrada' : 'vagas encontradas' }}</p>
              <ul class="list">
                @for (job of r.items; track job.id) {
                  <li><va-job-card [job]="job" (jobSelect)="open($event)" /></li>
                }
              </ul>
              @if (r.totalCount > pageSize) {
                <mat-paginator
                  [length]="r.totalCount"
                  [pageIndex]="r.page - 1"
                  [pageSize]="pageSize"
                  [hidePageSize]="true"
                  (page)="onPage($event)"
                  aria-label="Páginas de resultados"
                />
              }
            }
          }
        </section>
      </div>
    </div>
  `,
  styleUrl: '../../../shared/styles/page.scss',
  styles: `
    .page { padding-block: 32px 64px; }
    .searchbar {
      display: grid;
      grid-template-columns: 1.3fr 1fr 1fr auto;
      gap: 12px;
      align-items: center;
      padding: 16px;
      margin-bottom: 24px;
      border: 1px solid var(--mat-sys-outline-variant);
      border-radius: var(--va-radius-md);
      background: var(--mat-sys-surface-container-lowest);
      box-shadow: var(--va-shadow-sm);
    }
    .searchbar button { height: 48px; }
    .layout { display: grid; grid-template-columns: 280px minmax(0, 1fr); gap: 24px; align-items: start; }
    .layout__filters {
      position: sticky;
      top: calc(var(--va-header-height) + 16px);
      padding: 16px;
      border: 1px solid var(--mat-sys-outline-variant);
      border-radius: var(--va-radius-md);
      background: var(--mat-sys-surface-container-lowest);
    }
    .layout__filters h2 { display: flex; align-items: center; gap: 8px; margin: 0 0 12px; font: var(--mat-sys-title-medium); font-weight: 700; }
    .count { margin: 0 0 12px; color: var(--mat-sys-on-surface-variant); }
    .list { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 16px; margin: 0; padding: 0; list-style: none; }
    mat-paginator { margin-top: 16px; background: transparent; }
    @media (max-width: 900px) {
      .searchbar { grid-template-columns: 1fr; }
      .layout { grid-template-columns: 1fr; }
      .layout__filters { position: static; }
    }
  `,
})
export class JobSearchPage implements OnInit {
  private readonly api = inject(JobSearchService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  protected readonly pageSize = SEARCH_PAGE_SIZE;
  protected readonly form = inject(NonNullableFormBuilder).group({ keyword: [''], title: [''], city: [''] });
  protected readonly filters = signal<SearchFilters>({});
  protected readonly page = signal(1);
  protected readonly result = signal<PagedResult<JobSummary> | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);

  private readonly loads = new Subject<void>();

  constructor() {
    this.loads
      .pipe(
        tap(() => {
          this.loading.set(true);
          this.error.set(null);
        }),
        switchMap(() =>
          this.api.search(this.filters(), this.page(), SEARCH_PAGE_SIZE).pipe(
            map((result) => ({ result, error: null as string | null })),
            catchError((e: unknown) => of({ result: null, error: parseApiError(e, 'Não foi possível buscar as vagas.').message })),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe(({ result, error }) => {
        this.result.set(result);
        this.error.set(error);
        this.loading.set(false);
      });
  }

  ngOnInit(): void {
    const params = this.route.snapshot.queryParams;
    const filters = filtersFromParams(params);
    this.filters.set(filters);
    this.page.set(Math.max(1, Number(params['pagina']) || 1));
    this.form.setValue({ keyword: filters.keyword ?? '', title: filters.title ?? '', city: filters.city ?? '' });
    this.load();
  }

  protected load(): void {
    this.loads.next();
  }

  protected submit(): void {
    const v = this.form.getRawValue();
    this.apply({ ...this.filters(), keyword: v.keyword.trim() || null, title: v.title.trim() || null, city: v.city.trim() || null });
  }

  protected onFiltersChange(filters: SearchFilters): void {
    const { keyword, title, city } = this.filters();
    this.apply({ ...filters, keyword, title, city });
  }

  protected onPage(event: PageEvent): void {
    this.page.set(event.pageIndex + 1);
    this.syncUrl();
    this.load();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  protected open(jobId: number): void {
    void this.router.navigate(['/vagas', jobId]);
  }

  private apply(filters: SearchFilters): void {
    this.filters.set(filters);
    this.page.set(1);
    this.syncUrl();
    this.load();
  }

  private syncUrl(): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { ...filtersToQueryParams(this.filters()), pagina: this.page() > 1 ? this.page() : null },
      replaceUrl: true,
    });
  }
}
