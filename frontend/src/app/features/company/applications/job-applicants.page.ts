import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnInit, inject, input, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { parseApiError } from '../../../core/http/api-error';
import { ApplicationStatus, JobApplicants } from '../../../core/models/application.model';
import { ApplicationService } from '../../../core/services/application.service';
import { ApplicationStatusChip } from '../../../shared/components/application-status-chip/application-status-chip';
import { JobStatusChip } from '../../../shared/components/job-status-chip/job-status-chip';

type Filter = ApplicationStatus | 'all';

/** Candidaturas recebidas por uma vaga da empresa. */
@Component({
  selector: 'va-job-applicants-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, RouterLink, MatButtonModule, MatButtonToggleModule, MatIconModule, MatProgressSpinnerModule, ApplicationStatusChip, JobStatusChip],
  template: `
    <a class="back-link" routerLink="/empresa/vagas"><mat-icon>arrow_back</mat-icon> Vagas</a>

    @if (error(); as message) {
      <div class="state" role="alert">
        <mat-icon>cloud_off</mat-icon><p>{{ message }}</p>
        <a mat-stroked-button routerLink="/empresa/vagas">Voltar para as vagas</a>
      </div>
    } @else {
      <header class="page__header">
        <div>
          <h1>Candidaturas</h1>
          @if (data(); as d) {
            <p class="job">{{ d.jobTitle }} <va-job-status-chip [status]="d.jobStatus" /></p>
          }
        </div>
        @if (data(); as d) {
          <a mat-stroked-button [routerLink]="['/vagas', d.jobId]"><mat-icon>visibility</mat-icon> Ver vaga</a>
        }
      </header>

      <mat-button-toggle-group class="filters" [value]="filter()" (change)="setFilter($event.value)" aria-label="Filtrar por status" hideSingleSelectionIndicator>
        @for (f of filters; track f.value) {
          <mat-button-toggle [value]="f.value">{{ f.label }}</mat-button-toggle>
        }
      </mat-button-toggle-group>

      @if (loading()) {
        <div class="state" role="status"><mat-progress-spinner mode="indeterminate" diameter="40" /> Carregando…</div>
      } @else if (data(); as d) {
        @if (d.applications.length === 0) {
          <div class="state panel">
            <mat-icon>inbox</mat-icon>
            <h2>{{ filter() === 'all' ? 'Nenhuma candidatura ainda' : 'Nenhuma candidatura com este status' }}</h2>
            <p>As candidaturas aparecem aqui assim que os candidatos se inscreverem na vaga.</p>
          </div>
        } @else {
          <ul class="list">
            @for (a of d.applications; track a.id) {
              <li>
                <a class="row" [routerLink]="['/empresa/candidaturas', a.id]" [class.is-cancelled]="a.status === 'Cancelled'">
                  <span class="avatar" aria-hidden="true">{{ a.candidateName.charAt(0) }}</span>
                  <span class="row__main">
                    <strong>{{ a.candidateName }}</strong>
                    <span class="row__meta">
                      {{ a.city ? a.city + (a.state ? ' - ' + a.state : '') + ' · ' : '' }}Candidatura em {{ a.appliedAt | date: 'dd/MM/yyyy' }}
                      @if (!a.hasResume) { · sem currículo }
                    </span>
                    @if (a.professionalSummary) {
                      <span class="row__summary">{{ a.professionalSummary }}</span>
                    }
                    @if (a.skills.length) {
                      <span class="row__skills">
                        @for (s of a.skills.slice(0, 5); track s) { <span>{{ s }}</span> }
                      </span>
                    }
                  </span>
                  <va-application-status-chip [status]="a.status" />
                  <mat-icon class="row__chevron">chevron_right</mat-icon>
                </a>
              </li>
            }
          </ul>
        }
      }
    }
  `,
  styleUrl: '../../../shared/styles/page.scss',
  styles: `
    .job { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; font-weight: 600; }
    .filters { margin-bottom: 16px; flex-wrap: wrap; }
    .list { list-style: none; margin: 0; padding: 0; display: grid; gap: 10px; }
    .row {
      display: grid; grid-template-columns: auto 1fr auto auto; gap: 14px; align-items: center; padding: 16px;
      border: 1px solid var(--mat-sys-outline-variant); border-radius: var(--va-radius-md); background: var(--mat-sys-surface-container-lowest);
      color: inherit; text-decoration: none;
    }
    .row:hover { border-color: var(--va-brand-primary); box-shadow: var(--va-shadow-sm); }
    .row.is-cancelled { opacity: 0.6; }
    .avatar { display: grid; place-items: center; width: 40px; height: 40px; border-radius: 50%; background: var(--va-brand-primary-soft); color: var(--va-brand-primary); font-weight: 800; }
    .row__main { display: grid; gap: 4px; min-width: 0; }
    .row__meta { color: var(--mat-sys-on-surface-variant); font: var(--mat-sys-body-small); }
    .row__summary { color: var(--mat-sys-on-surface-variant); font: var(--mat-sys-body-medium); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .row__skills { display: flex; flex-wrap: wrap; gap: 4px; }
    .row__skills span { padding: 1px 8px; border-radius: 999px; background: var(--mat-sys-surface-container-high); font: var(--mat-sys-label-small); }
    .row__chevron { color: var(--mat-sys-outline); }
    @media (max-width: 600px) { .row { grid-template-columns: auto 1fr; } .row va-application-status-chip { grid-column: 2; justify-self: start; } .row__chevron { display: none; } }
  `,
})
export class JobApplicantsPage implements OnInit {
  private readonly api = inject(ApplicationService);

  readonly id = input.required<string>();

  protected readonly filters: { value: Filter; label: string }[] = [
    { value: 'all', label: 'Todas' },
    { value: 'Submitted', label: 'Novas' },
    { value: 'UnderReview', label: 'Em análise' },
    { value: 'InSelection', label: 'Processo seletivo' },
    { value: 'Approved', label: 'Aprovadas' },
    { value: 'Rejected', label: 'Não selecionadas' },
  ];
  protected readonly filter = signal<Filter>('all');
  protected readonly data = signal<JobApplicants | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);

  ngOnInit(): void {
    this.load();
  }

  protected setFilter(value: Filter): void {
    this.filter.set(value);
    this.load();
  }

  private load(): void {
    this.loading.set(true);
    const status = this.filter();
    this.api
      .jobApplicants(Number(this.id()), status === 'all' ? null : status)
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (data) => this.data.set(data),
        error: (e: unknown) => this.error.set(parseApiError(e, 'Não foi possível carregar as candidaturas.').message),
      });
  }
}
