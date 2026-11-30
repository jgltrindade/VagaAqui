import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { RouterLink } from '@angular/router';
import { EMPTY, finalize, of, switchMap } from 'rxjs';
import { parseApiError } from '../../../core/http/api-error';
import { ApplicationDetails, ApplicationStatus } from '../../../core/models/application.model';
import { APPLICATION_ACTION_LABELS, APPLICATION_STATUS_LABELS, EDUCATION_LEVEL_LABELS } from '../../../core/models/labels';
import { ApplicationService, saveBlob } from '../../../core/services/application.service';
import { NotificationService } from '../../../core/services/notification.service';
import { ApplicationStatusChip } from '../../../shared/components/application-status-chip/application-status-chip';
import { confirmAction } from '../../../shared/components/confirm-dialog/confirm-dialog';

/** Avaliação de uma candidatura: perfil do candidato, currículo e atualização do processo seletivo. */
@Component({
  selector: 'va-application-review-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, RouterLink, MatButtonModule, MatIconModule, MatProgressSpinnerModule, ApplicationStatusChip],
  template: `
    @if (loading()) {
      <div class="state" role="status"><mat-progress-spinner mode="indeterminate" diameter="40" /> Carregando…</div>
    } @else if (error(); as message) {
      <div class="state" role="alert">
        <mat-icon>cloud_off</mat-icon><p>{{ message }}</p>
        <a mat-stroked-button routerLink="/empresa/vagas">Voltar para as vagas</a>
      </div>
    } @else if (details(); as d) {
      <a class="back-link" [routerLink]="['/empresa/vagas', d.jobId, 'candidaturas']"><mat-icon>arrow_back</mat-icon> Candidaturas de {{ d.jobTitle }}</a>

      <header class="page__header">
        <div>
          <h1>{{ d.candidate.fullName }}</h1>
          <p>Candidatura em {{ d.appliedAt | date: "dd/MM/yyyy 'às' HH:mm" }} · <va-application-status-chip [status]="d.status" /></p>
        </div>
      </header>

      <div class="layout">
        <div class="main">
          @if (d.message) {
            <section class="panel">
              <h2><mat-icon>chat</mat-icon> Mensagem do candidato</h2>
              <p class="text">{{ d.message }}</p>
            </section>
          }
          <section class="panel">
            <h2><mat-icon>person</mat-icon> Resumo profissional</h2>
            <p class="text" [class.muted]="!d.candidate.professionalSummary">{{ d.candidate.professionalSummary || 'O candidato não preencheu o resumo.' }}</p>
            @if (d.candidate.skills.length) {
              <ul class="skills">
                @for (s of d.candidate.skills; track s) { <li>{{ s }}</li> }
              </ul>
            }
          </section>
          <section class="panel">
            <h2><mat-icon>work_history</mat-icon> Experiências</h2>
            @for (e of d.candidate.experiences; track $index) {
              <article class="entry">
                <strong>{{ e.position }}</strong> · {{ e.companyName }}
                <span class="muted">{{ e.startDate | date: 'MM/yyyy' }} – {{ e.endDate ? (e.endDate | date: 'MM/yyyy') : 'atual' }}</span>
                @if (e.description) { <p class="text">{{ e.description }}</p> }
              </article>
            } @empty {
              <p class="muted">Nenhuma experiência informada.</p>
            }
          </section>
          <section class="panel">
            <h2><mat-icon>school</mat-icon> Formação</h2>
            @for (e of d.candidate.educations; track $index) {
              <article class="entry">
                <strong>{{ e.course }}</strong> · {{ e.institution }}
                <span class="muted">{{ educationLabel(e.level) }} · {{ e.startDate | date: 'yyyy' }} – {{ e.endDate ? (e.endDate | date: 'yyyy') : 'em andamento' }}</span>
              </article>
            } @empty {
              <p class="muted">Nenhuma formação informada.</p>
            }
          </section>
        </div>

        <aside class="side">
          <section class="panel">
            <h2><mat-icon>flag</mat-icon> Processo seletivo</h2>
            <p class="panel__hint">Status atual: <strong>{{ statusLabel(d.status) }}</strong>. O candidato vê essa atualização no painel dele.</p>
            @if (d.allowedNextStatuses.length) {
              <div class="actions">
                @for (s of d.allowedNextStatuses; track s) {
                  <button
                    mat-stroked-button
                    type="button"
                    [class.approve]="s === 'Approved'"
                    [class.reject]="s === 'Rejected'"
                    (click)="changeStatus(s)"
                    [disabled]="saving()"
                  >
                    {{ actionLabel(s) }}
                  </button>
                }
              </div>
            } @else {
              <p class="muted">{{ d.status === 'Cancelled' ? 'O candidato cancelou a candidatura.' : 'Processo finalizado.' }}</p>
            }
          </section>

          <section class="panel">
            <h2><mat-icon>contact_mail</mat-icon> Contato</h2>
            <p><a [href]="'mailto:' + d.candidate.email">{{ d.candidate.email }}</a></p>
            @if (d.candidate.phone) { <p>{{ formatPhone(d.candidate.phone) }}</p> }
            @if (d.candidate.city) { <p class="muted">{{ d.candidate.city }}{{ d.candidate.state ? ' - ' + d.candidate.state : '' }}</p> }
          </section>

          <section class="panel">
            <h2><mat-icon>description</mat-icon> Currículo</h2>
            @if (d.hasResume) {
              <button mat-stroked-button type="button" (click)="downloadResume(d)"><mat-icon>download</mat-icon> {{ d.resumeFileName }}</button>
            } @else {
              <p class="muted">O candidato não enviou currículo nesta candidatura.</p>
            }
          </section>
        </aside>
      </div>
    }
  `,
  styleUrl: '../../../shared/styles/page.scss',
  styles: `
    .layout { display: grid; grid-template-columns: minmax(0, 1fr) 340px; gap: 24px; align-items: start; }
    .side { display: grid; gap: 20px; position: sticky; top: calc(var(--va-header-height) + 16px); }
    .side .panel + .panel, .main .panel + .panel { margin-top: 0; }
    .main { display: grid; gap: 20px; }
    .text { margin: 8px 0 0; white-space: pre-line; line-height: 1.6; }
    .muted { color: var(--mat-sys-on-surface-variant); }
    .skills { display: flex; flex-wrap: wrap; gap: 6px; margin: 12px 0 0; padding: 0; list-style: none; }
    .skills li { padding: 2px 10px; border-radius: 999px; background: var(--va-brand-primary-soft); color: var(--va-brand-ink); font: var(--mat-sys-label-medium); }
    .entry { display: grid; gap: 2px; padding: 10px 0; border-bottom: 1px solid var(--mat-sys-outline-variant); }
    .entry:last-child { border-bottom: none; }
    .actions { display: grid; gap: 8px; }
    .approve { --mat-button-outlined-label-text-color: var(--va-success); --mat-button-outlined-outline-color: var(--va-success); font-weight: 700; }
    .reject { --mat-button-outlined-label-text-color: var(--mat-sys-error); }
    p { margin: 4px 0; }
    @media (max-width: 960px) { .layout { grid-template-columns: 1fr; } .side { position: static; } }
  `,
})
export class ApplicationReviewPage implements OnInit {
  private readonly api = inject(ApplicationService);
  private readonly dialog = inject(MatDialog);
  private readonly notifications = inject(NotificationService);

  readonly id = input.required<string>();

  protected readonly details = signal<ApplicationDetails | null>(null);
  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly applicationId = computed(() => Number(this.id()));

  ngOnInit(): void {
    this.api
      .details(this.applicationId())
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (d) => this.details.set(d),
        error: (e: unknown) => this.error.set(parseApiError(e, 'Não foi possível carregar a candidatura.').message),
      });
  }

  protected statusLabel(status: ApplicationStatus): string {
    return APPLICATION_STATUS_LABELS[status];
  }

  protected actionLabel(status: ApplicationStatus): string {
    return APPLICATION_ACTION_LABELS[status] ?? APPLICATION_STATUS_LABELS[status];
  }

  protected educationLabel(level: keyof typeof EDUCATION_LEVEL_LABELS): string {
    return EDUCATION_LEVEL_LABELS[level];
  }

  protected formatPhone(phone: string): string {
    return phone.length === 11 ? `(${phone.slice(0, 2)}) ${phone.slice(2, 7)}-${phone.slice(7)}`
      : phone.length === 10 ? `(${phone.slice(0, 2)}) ${phone.slice(2, 6)}-${phone.slice(6)}` : phone;
  }

  /** Aprovar e "não seguir" finalizam o processo: pedem confirmação. */
  protected changeStatus(status: ApplicationStatus): void {
    const name = this.details()?.candidate.fullName ?? 'o candidato';
    const confirm$ =
      status === 'Approved' || status === 'Rejected'
        ? confirmAction(this.dialog, {
            title: status === 'Approved' ? 'Aprovar candidato?' : 'Não seguir com o candidato?',
            message: `Esta decisão finaliza o processo de ${name} nesta vaga e não pode ser desfeita.`,
            confirmLabel: status === 'Approved' ? 'Aprovar' : 'Confirmar',
            danger: status === 'Rejected',
          })
        : of(true);

    confirm$
      .pipe(
        switchMap((ok) => {
          if (!ok) {
            return EMPTY;
          }
          this.saving.set(true);
          return this.api.changeStatus(this.applicationId(), status).pipe(finalize(() => this.saving.set(false)));
        }),
      )
      .subscribe({
        next: (d) => {
          this.details.set(d);
          this.notifications.success(`Status atualizado: ${APPLICATION_STATUS_LABELS[d.status]}.`);
        },
        error: (e: unknown) => this.notifications.error(parseApiError(e).message),
      });
  }

  protected downloadResume(d: ApplicationDetails): void {
    this.api.downloadResume(d.id).subscribe({
      next: (blob) => saveBlob(blob, d.resumeFileName ?? 'curriculo.pdf'),
      error: (e: unknown) => this.notifications.error(parseApiError(e, 'Não foi possível baixar o currículo.').message),
    });
  }
}
