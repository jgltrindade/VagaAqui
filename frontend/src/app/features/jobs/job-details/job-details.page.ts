import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { RouterLink } from '@angular/router';
import { Observable, catchError, map, of, startWith, switchMap } from 'rxjs';
import { parseApiError } from '../../../core/http/api-error';
import { JobDetails } from '../../../core/models/job.model';
import { JobService } from '../../../core/services/job.service';
import { JobDetailsView } from './job-details-view';

export type JobViewState = { status: 'loading' } | { status: 'error'; message: string } | { status: 'ready'; job: JobDetails };

/** Carrega uma vaga expondo o estado de carregamento (compartilhado pela página e pelo painel do mapa). */
export function loadJob(jobs: JobService, id$: Observable<number>): Observable<JobViewState> {
  return id$.pipe(
    switchMap((id) =>
      jobs.get(id).pipe(
        map((job): JobViewState => ({ status: 'ready', job })),
        catchError((e: unknown) =>
          of<JobViewState>({
            status: 'error',
            message: parseApiError(e, 'Esta vaga não foi encontrada ou não está mais disponível.').message,
          }),
        ),
        startWith<JobViewState>({ status: 'loading' }),
      ),
    ),
  );
}

/** Detalhes públicos de uma vaga (a empresa dona também pré-visualiza rascunhos). */
@Component({
  selector: 'va-job-details-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, MatButtonModule, MatIconModule, MatProgressSpinnerModule, JobDetailsView],
  template: `
    <div class="va-container page">
      @switch (state().status) {
        @case ('loading') {
          <div class="state" role="status"><mat-progress-spinner mode="indeterminate" diameter="40" /> Carregando vaga…</div>
        }
        @case ('error') {
          <div class="state" role="alert">
            <mat-icon>work_off</mat-icon>
            <h1>Vaga indisponível</h1>
            <p>{{ errorMessage() }}</p>
            <a mat-flat-button routerLink="/mapa">Ver outras vagas no mapa</a>
          </div>
        }
        @case ('ready') {
          @if (job(); as j) {
            <a class="back-link" routerLink="/vagas"><mat-icon>arrow_back</mat-icon> Buscar vagas</a>
            <va-job-details-view [job]="j" />
          }
        }
      }
    </div>
  `,
  styleUrl: '../../../shared/styles/page.scss',
  styles: `.page { padding-block: 24px 64px; }`,
})
export class JobDetailsPage {
  private readonly jobs = inject(JobService);

  readonly id = input.required<string>();

  protected readonly state = toSignal(loadJob(this.jobs, toObservable(this.id).pipe(map(Number))), {
    initialValue: { status: 'loading' } as JobViewState,
  });
  protected readonly job = computed(() => {
    const s = this.state();
    return s.status === 'ready' ? s.job : null;
  });
  protected readonly errorMessage = computed(() => {
    const s = this.state();
    return s.status === 'error' ? s.message : '';
  });
}
