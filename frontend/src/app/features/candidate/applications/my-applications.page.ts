import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { RouterLink } from '@angular/router';
import { filter, switchMap } from 'rxjs';
import { parseApiError } from '../../../core/http/api-error';
import { ApplicationStatus, MyApplication, isOpenApplication } from '../../../core/models/application.model';
import { ApplicationService } from '../../../core/services/application.service';
import { NotificationService } from '../../../core/services/notification.service';
import { ApplicationStatusChip } from '../../../shared/components/application-status-chip/application-status-chip';
import { confirmAction } from '../../../shared/components/confirm-dialog/confirm-dialog';
import { loadResource } from '../../../shared/components/load-state/load-state';
import { RelativeDatePipe } from '../../../shared/pipes/format.pipes';

/** Etapas do processo, na ordem em que acontecem. */
const STEPS: ApplicationStatus[] = ['Submitted', 'UnderReview', 'InSelection', 'Approved'];

export function stepIndex(status: ApplicationStatus): number {
  return status === 'Rejected' || status === 'Cancelled' ? -1 : STEPS.indexOf(status);
}

type Filter = 'open' | 'finished' | 'all';

/** Candidaturas do candidato com o andamento de cada processo (RF12). */
@Component({
  selector: 'va-my-applications-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, RouterLink, MatButtonModule, MatButtonToggleModule, MatIconModule, MatProgressSpinnerModule, ApplicationStatusChip, RelativeDatePipe],
  template: `
    <header class="page__header">
      <div>
        <h1>Minhas candidaturas</h1>
        <p>Acompanhe o andamento dos processos seletivos.</p>
      </div>
      <a mat-stroked-button routerLink="/mapa"><mat-icon>travel_explore</mat-icon> Buscar vagas</a>
    </header>

    @if (applications.loading()) {
      <div class="state" role="status"><mat-progress-spinner mode="indeterminate" diameter="40" /> Carregando…</div>
    } @else if (applications.error(); as error) {
      <div class="state" role="alert">
        <mat-icon>cloud_off</mat-icon><p>{{ error }}</p>
        <button mat-stroked-button type="button" (click)="applications.reload()">Tentar novamente</button>
      </div>
    } @else if ((applications.data() ?? []).length === 0) {
      <div class="state panel">
        <mat-icon>work_history</mat-icon>
        <h2>Você ainda não se candidatou</h2>
        <p>Encontre vagas presenciais perto de você e candidate-se com um clique.</p>
        <a mat-flat-button routerLink="/mapa">Buscar vagas no mapa</a>
      </div>
    } @else {
      <mat-button-toggle-group class="filters" [value]="filter()" (change)="filter.set($event.value)" aria-label="Filtrar candidaturas" hideSingleSelectionIndicator>
        <mat-button-toggle value="open">Em andamento ({{ openCount() }})</mat-button-toggle>
        <mat-button-toggle value="finished">Finalizadas ({{ (applications.data() ?? []).length - openCount() }})</mat-button-toggle>
        <mat-button-toggle value="all">Todas</mat-button-toggle>
      </mat-button-toggle-group>

      <ul class="list">
        @for (a of visible(); track a.id) {
          <li class="item">
            <div class="item__head">
              <div>
                <h2><a [routerLink]="['/vagas', a.jobId]">{{ a.jobTitle }}</a></h2>
                <p class="item__meta">{{ a.companyName }} · {{ a.neighborhood }}, {{ a.city }} - {{ a.state }}</p>
              </div>
              <va-application-status-chip [status]="a.status" />
            </div>

            @if (stepIndex(a.status) >= 0) {
              <ol class="steps" aria-label="Andamento">
                @for (label of stepLabels; track label; let i = $index) {
                  <li [class.done]="i <= stepIndex(a.status)" [attr.aria-current]="i === stepIndex(a.status) ? 'step' : null">{{ label }}</li>
                }
              </ol>
            }

            <p class="item__dates">
              Enviada em {{ a.appliedAt | date: 'dd/MM/yyyy' }}
              @if (a.statusUpdatedAt !== a.appliedAt) {
                · atualizada {{ a.statusUpdatedAt | relativeDate }}
              }
              @if (!a.hasResume) {
                · <span class="warn">sem currículo</span>
              }
            </p>
            @if (a.message) {
              <p class="item__message">“{{ a.message }}”</p>
            }
            @if (isOpen(a.status)) {
              <button mat-button type="button" class="cancel" (click)="cancel(a)"><mat-icon>close</mat-icon> Cancelar candidatura</button>
            }
          </li>
        } @empty {
          <li class="state">Nenhuma candidatura neste filtro.</li>
        }
      </ul>
    }
  `,
  styleUrl: '../../../shared/styles/page.scss',
  styles: `
    .filters { margin-bottom: 16px; flex-wrap: wrap; }
    .list { list-style: none; margin: 0; padding: 0; display: grid; gap: 12px; }
    .item { padding: 18px 20px; border: 1px solid var(--mat-sys-outline-variant); border-radius: var(--va-radius-md); background: var(--mat-sys-surface-container-lowest); }
    .item__head { display: flex; justify-content: space-between; gap: 12px; align-items: flex-start; }
    .item h2 { margin: 0; font: var(--mat-sys-title-medium); font-weight: 700; }
    .item h2 a { color: inherit; text-decoration: none; }
    .item h2 a:hover { color: var(--va-brand-primary); text-decoration: underline; }
    .item__meta, .item__dates { margin: 4px 0 0; color: var(--mat-sys-on-surface-variant); font: var(--mat-sys-body-medium); }
    .item__message { margin: 8px 0 0; font-style: italic; color: var(--mat-sys-on-surface-variant); }
    .warn { color: var(--va-warning); font-weight: 600; }
    .steps { display: flex; gap: 4px; margin: 14px 0 6px; padding: 0; list-style: none; counter-reset: step; }
    .steps li {
      flex: 1; padding-top: 8px; border-top: 4px solid var(--mat-sys-surface-container-high);
      font: var(--mat-sys-label-small); color: var(--mat-sys-on-surface-variant);
    }
    .steps li.done { border-color: var(--va-brand-primary); color: var(--mat-sys-on-surface); font-weight: 700; }
    .cancel { margin-top: 8px; color: var(--mat-sys-error); }
  `,
})
export class MyApplicationsPage {
  private readonly api = inject(ApplicationService);
  private readonly dialog = inject(MatDialog);
  private readonly notifications = inject(NotificationService);

  protected readonly stepLabels = ['Enviada', 'Em análise', 'Processo seletivo', 'Aprovada'];
  protected readonly stepIndex = stepIndex;
  protected readonly isOpen = isOpenApplication;
  protected readonly applications = loadResource(() => this.api.myApplications(), 'Não foi possível carregar suas candidaturas.');
  protected readonly filter = signal<Filter>('open');
  protected readonly openCount = computed(() => (this.applications.data() ?? []).filter((a) => isOpenApplication(a.status)).length);
  protected readonly visible = computed(() => {
    const all = this.applications.data() ?? [];
    const f = this.filter();
    return f === 'all' ? all : all.filter((a) => isOpenApplication(a.status) === (f === 'open'));
  });

  protected cancel(application: MyApplication): void {
    confirmAction(this.dialog, {
      title: 'Cancelar candidatura?',
      message: `Você sairá do processo seletivo de "${application.jobTitle}" e não poderá se candidatar de novo a esta vaga.`,
      confirmLabel: 'Cancelar candidatura',
      danger: true,
    })
      .pipe(
        filter(Boolean),
        switchMap(() => this.api.cancel(application.id)),
      )
      .subscribe({
        next: () => {
          this.notifications.info('Candidatura cancelada.');
          this.applications.reload();
        },
        error: (error: unknown) => this.notifications.error(parseApiError(error).message),
      });
  }
}
