import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { Router, RouterLink } from '@angular/router';
import { catchError, map, of } from 'rxjs';
import { JobSearchService } from '../../core/services/job-search.service';
import { JobService } from '../../core/services/job.service';
import { JobCard } from '../../shared/components/job-card/job-card';
import { ExploreMap } from './explore-map/explore-map';

/** Página inicial: destaca a busca geográfica, o mapa de vagas, categorias e vagas recentes. */
@Component({
  selector: 'va-home-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, RouterLink, MatButtonModule, MatIconModule, JobCard, ExploreMap],
  templateUrl: './home.page.html',
  styleUrl: './home.page.scss',
})
export class HomePage {
  private readonly router = inject(Router);
  private readonly search = inject(JobSearchService);

  protected readonly address = new FormControl('', { nonNullable: true });
  protected readonly categories = toSignal(inject(JobService).getCategories().pipe(catchError(() => of([]))), { initialValue: [] });
  protected readonly recentJobs = toSignal(
    this.search.search({}, 1, 6).pipe(
      map((r) => r.items),
      catchError(() => of([])),
    ),
    { initialValue: null },
  );

  protected searchNearby(): void {
    const q = this.address.value.trim();
    void this.router.navigate(['/mapa'], { queryParams: q.length >= 3 ? { q } : {} });
  }

  protected useMyLocation(): void {
    void this.router.navigate(['/mapa'], { queryParams: { minhaLocalizacao: 1 } });
  }

  protected openJob(id: number): void {
    void this.router.navigate(['/vagas', id]);
  }
}
