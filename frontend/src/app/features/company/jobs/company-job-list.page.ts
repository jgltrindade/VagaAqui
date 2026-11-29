import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { RouterLink } from '@angular/router';
import { EMPTY, Observable, filter, of, switchMap } from 'rxjs';
import { parseApiError } from '../../../core/http/api-error';
import { CompanyJobListItem, JobStatus, PagedResult } from '../../../core/models/job.model';
import { JobService } from '../../../core/services/job.service';
import { NotificationService } from '../../../core/services/notification.service';
import { ConfirmDialogData, confirmAction } from '../../../shared/components/confirm-dialog/confirm-dialog';
import { JobStatusChip } from '../../../shared/components/job-status-chip/job-status-chip';
import { CompanyService } from '../company.service';

type Filter = JobStatus | 'all';

@Component({
  selector: 'va-company-job-list-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DatePipe,
    RouterLink,
    MatButtonModule,
    MatButtonToggleModule,
    MatIconModule,
    MatMenuModule,
    MatPaginatorModule,
    MatProgressSpinnerModule,
    JobStatusChip,
  ],
  template: `
    <header class="page__header">
      <div>
        <h1>Vagas</h1>
        <p>Crie, publique e acompanhe as oportunidades da sua empresa.</p>
      </div>
      <a mat-flat-button routerLink="nova"><mat-icon>add</mat-icon> Nova vaga</a>
    </header>

    <mat-button-toggle-group class="filters" [value]="statusFilter()" (change)="setFilter($event.value)" aria-label="Filtrar por status" hideSingleSelectionIndicator>
      @for (f of filters; track f.value) {
        <mat-button-toggle [value]="f.value">{{ f.label }}</mat-button-toggle>
      }
    </mat-button-toggle-group>

    @if (loading()) {
      <div class="state" role="status"><mat-progress-spinner mode="indeterminate" diameter="40" /> Carregando vagas…</div>
    } @else if (errorMessage(); as error) {
      <div class="state" role="alert">
        <mat-icon>cloud_off</mat-icon>
        <p>{{ error }}</p>
        <button mat-stroked-button type="button" (click)="load()">Tentar novamente</button>
      </div>
    } @else if (result()?.totalCount === 0) {
      <div class="state panel">
        <mat-icon>work_outline</mat-icon>
        @if (statusFilter() === 'all') {
          <h2>Nenhuma vaga ainda</h2>
          <p>Crie sua primeira vaga presencial. Ela fica como rascunho até você publicar.</p>
          <a mat-flat-button routerLink="nova">Criar vaga</a>
        } @else {
          <h2>Nenhuma vaga com este status</h2>
          <button mat-stroked-button type="button" (click)="setFilter('all')">Ver todas</button>
        }
      </div>
    } @else if (result(); as page) {
      <ul class="jobs">
        @for (job of page.items; track job.id) {
          <li class="job">
            <div class="job__main">
              <div class="job__title">
                <h2><a [routerLink]="[job.id, 'editar']">{{ job.title }}</a></h2>
                <va-job-status-chip [status]="job.status" [expired]="job.isExpired" />
              </div>
              <p class="job__meta">
                <span><mat-icon inline>location_on</mat-icon> {{ job.establishmentName }} · {{ job.city }}</span>
                <span><mat-icon inline>category</mat-icon> {{ job.categoryName }}</span>
                <span><mat-icon inline>event</mat-icon> Candidaturas até {{ job.applicationDeadline | date: 'dd/MM/yyyy' }}</span>
              </p>
            </div>
            <a class="job__stats" [routerLink]="[job.id, 'candidaturas']" [attr.aria-label]="'Ver ' + job.applicationsCount + (job.applicationsCount === 1 ? ' candidatura' : ' candidaturas')">
              <strong>{{ job.applicationsCount }}</strong>
              <span>{{ job.applicationsCount === 1 ? 'candidatura' : 'candidaturas' }}</span>
              @if (job.pendingApplicationsCount > 0) {
                <small>{{ job.pendingApplicationsCount }} para analisar</small>
              }
            </a>
            <div class="job__actions">
              @if (job.status !== 'Closed') {
                <a mat-stroked-button [routerLink]="[job.id, 'editar']"><mat-icon>edit</mat-icon> Editar</a>
              }
              <button mat-icon-button type="button" [matMenuTriggerFor]="menu" [attr.aria-label]="'Mais ações para ' + job.title">
                <mat-icon>more_vert</mat-icon>
              </button>
              <mat-menu #menu="matMenu" xPosition="before">
                @if (job.status === 'Draft' || job.status === 'Paused') {
                  <button mat-menu-item type="button" (click)="changeStatus(job, 'Published')">
                    <mat-icon>publish</mat-icon> {{ job.status === 'Draft' ? 'Publicar' : 'Retomar publicação' }}
                  </button>
                }
                @if (job.status === 'Published') {
                  <button mat-menu-item type="button" (click)="changeStatus(job, 'Paused')"><mat-icon>pause_circle</mat-icon> Pausar</button>
                }
                @if (job.status !== 'Closed') {
                  <button mat-menu-item type="button" (click)="changeStatus(job, 'Closed')"><mat-icon>block</mat-icon> Encerrar</button>
                }
                <button mat-menu-item type="button" (click)="remove(job)" [disabled]="job.applicationsCount > 0">
                  <mat-icon>delete</mat-icon> Excluir
                </button>
              </mat-menu>
            </div>
          </li>
        }
      </ul>
      @if (page.totalCount > pageSize) {
        <mat-paginator
          [length]="page.totalCount"
          [pageIndex]="page.page - 1"
          [pageSize]="pageSize"
          [hidePageSize]="true"
          (page)="onPage($event)"
          aria-label="Páginas de vagas"
        />
      }
    }
  `,
  styleUrl: '../../../shared/styles/page.scss',
  styles: `
    .filters { margin-bottom: 20px; flex-wrap: wrap; }
    .jobs { list-style: none; margin: 0; padding: 0; display: grid; gap: 12px; }
    .job {
      display: grid;
      grid-template-columns: 1fr auto auto;
      gap: 20px;
      align-items: center;
      padding: 18px 20px;
      border: 1px solid var(--mat-sys-outline-variant);
      border-radius: var(--va-radius-md);
      background: var(--mat-sys-surface-container-lowest);
      box-shadow: var(--va-shadow-sm);
    }
    .job__title { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; }
    .job__title h2 { margin: 0; font: var(--mat-sys-title-medium); font-weight: 700; }
    .job__title a { color: inherit; text-decoration: none; }
    .job__title a:hover { color: var(--va-brand-primary); text-decoration: underline; }
    .job__meta { display: flex; flex-wrap: wrap; gap: 6px 16px; margin: 8px 0 0; color: var(--mat-sys-on-surface-variant); font: var(--mat-sys-body-medium); }
    .job__meta span { display: inline-flex; align-items: center; gap: 4px; }
    .job__stats { display: grid; justify-items: center; min-width: 96px; padding: 6px; border-radius: var(--va-radius-sm); text-align: center; text-decoration: none; color: inherit; }
    .job__stats:hover { background: var(--va-brand-primary-soft); }
    .job__stats strong { font-size: 1.5rem; line-height: 1; color: var(--va-brand-primary); }
    .job__stats span { font: var(--mat-sys-label-medium); color: var(--mat-sys-on-surface-variant); }
    .job__stats small { color: var(--va-brand-accent); font-weight: 600; }
    .job__actions { display: flex; align-items: center; gap: 4px; }
    @media (max-width: 760px) {
      .job { grid-template-columns: 1fr auto; }
      .job__stats { justify-items: start; text-align: left; }
      .job__actions { grid-column: 1 / -1; }
    }
  `,
})
export class CompanyJobListPage {
  private readonly companies = inject(CompanyService);
  private readonly jobs = inject(JobService);
  private readonly dialog = inject(MatDialog);
  private readonly notifications = inject(NotificationService);

  protected readonly pageSize = 10;
  protected readonly filters: { value: Filter; label: string }[] = [
    { value: 'all', label: 'Todas' },
    { value: 'Published', label: 'Publicadas' },
    { value: 'Draft', label: 'Rascunhos' },
    { value: 'Paused', label: 'Pausadas' },
    { value: 'Closed', label: 'Encerradas' },
  ];

  protected readonly statusFilter = signal<Filter>('all');
  protected readonly page = signal(1);
  protected readonly result = signal<PagedResult<CompanyJobListItem> | null>(null);
  protected readonly loading = signal(true);
  protected readonly errorMessage = signal<string | null>(null);

  constructor() {
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.errorMessage.set(null);
    const status = this.statusFilter();
    this.companies.getMyJobs(status === 'all' ? null : status, this.page(), this.pageSize).subscribe({
      next: (result) => {
        this.result.set(result);
        this.loading.set(false);
      },
      error: (error: unknown) => {
        this.errorMessage.set(parseApiError(error, 'Não foi possível carregar as vagas.').message);
        this.loading.set(false);
      },
    });
  }

  protected setFilter(value: Filter): void {
    this.statusFilter.set(value);
    this.page.set(1);
    this.load();
  }

  protected onPage(event: PageEvent): void {
    this.page.set(event.pageIndex + 1);
    this.load();
  }

  protected changeStatus(job: CompanyJobListItem, status: JobStatus): void {
    const confirmations: Partial<Record<JobStatus, ConfirmDialogData>> = {
      Closed: {
        title: 'Encerrar vaga?',
        message: `"${job.title}" deixará de receber candidaturas. Vagas encerradas não podem ser reabertas.`,
        confirmLabel: 'Encerrar vaga',
        danger: true,
      },
      Paused: {
        title: 'Pausar vaga?',
        message: 'A vaga sai da busca até você retomar a publicação. As candidaturas recebidas são mantidas.',
        confirmLabel: 'Pausar',
      },
    };
    const confirmation = confirmations[status];
    const confirmed$: Observable<boolean> = confirmation ? confirmAction(this.dialog, confirmation) : of(true);

    confirmed$
      .pipe(
        filter(Boolean),
        switchMap(() => this.jobs.changeStatus(job.id, status)),
      )
      .subscribe({
        next: () => {
          const messages: Record<JobStatus, string> = {
            Published: 'Vaga publicada! Ela já aparece na busca.',
            Paused: 'Vaga pausada.',
            Closed: 'Vaga encerrada.',
            Draft: '',
          };
          this.notifications.success(messages[status]);
          this.load();
        },
        error: (error: unknown) => this.notifications.error(parseApiError(error).message),
      });
  }

  protected remove(job: CompanyJobListItem): void {
    confirmAction(this.dialog, {
      title: 'Excluir vaga?',
      message: `"${job.title}" será excluída definitivamente.`,
      confirmLabel: 'Excluir',
      danger: true,
    })
      .pipe(switchMap((confirmed) => (confirmed ? this.jobs.delete(job.id) : EMPTY)))
      .subscribe({
        next: () => {
          this.notifications.success('Vaga excluída.');
          this.load();
        },
        error: (error: unknown) => this.notifications.error(parseApiError(error).message),
      });
  }
}
