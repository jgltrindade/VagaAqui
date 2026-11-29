import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTooltipModule } from '@angular/material/tooltip';
import { RouterLink } from '@angular/router';
import { catchError, filter, finalize, map, of, switchMap } from 'rxjs';
import { toObservable } from '@angular/core/rxjs-interop';
import { parseApiError } from '../../../core/http/api-error';
import { JobViewerContext } from '../../../core/models/application.model';
import { JobDetails } from '../../../core/models/job.model';
import { ApplicationService } from '../../../core/services/application.service';
import { AuthService } from '../../../core/services/auth.service';
import { NotificationService } from '../../../core/services/notification.service';
import { ApplicationStatusChip } from '../../../shared/components/application-status-chip/application-status-chip';
import { CandidateService } from '../../candidate/candidate.service';

/**
 * Caixa de ação da vaga: candidatar-se e salvar nos favoritos (candidato), convite para
 * entrar (visitante) ou aviso de visualização (empresa). As regras são aplicadas pela API.
 */
@Component({
  selector: 'va-apply-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressSpinnerModule,
    MatTooltipModule,
    ApplicationStatusChip,
  ],
  template: `
    <section class="panel apply">
      @if (isCompany()) {
        <p class="muted">Você está vendo esta vaga como empresa.</p>
      } @else if (!isAuthenticated()) {
        <h2>Interessou?</h2>
        <p class="muted">Entre ou crie sua conta de candidato para se candidatar e salvar vagas.</p>
        <a mat-flat-button routerLink="/entrar" [queryParams]="{ returnUrl: returnUrl() }">Entrar para se candidatar</a>
        <a mat-button routerLink="/cadastro" [queryParams]="{ returnUrl: returnUrl() }">Criar conta grátis</a>
      } @else {
        <div class="apply__header">
          <h2>{{ viewer()?.applicationId ? 'Sua candidatura' : 'Interessou?' }}</h2>
          <button
            mat-icon-button
            type="button"
            class="favorite"
            [class.is-active]="viewer()?.isFavorite"
            (click)="toggleFavorite()"
            [disabled]="savingFavorite()"
            [attr.aria-pressed]="viewer()?.isFavorite ?? false"
            [matTooltip]="viewer()?.isFavorite ? 'Remover dos favoritos' : 'Salvar vaga'"
            [attr.aria-label]="viewer()?.isFavorite ? 'Remover dos favoritos' : 'Salvar vaga nos favoritos'"
          >
            <mat-icon>{{ viewer()?.isFavorite ? 'favorite' : 'favorite_border' }}</mat-icon>
          </button>
        </div>

        @if (viewer()?.applicationStatus; as status) {
          <p class="status"><va-application-status-chip [status]="status" /></p>
          <p class="muted">A empresa recebeu seu perfil e currículo. Acompanhe o andamento do processo seletivo.</p>
          <a mat-stroked-button routerLink="/candidato/candidaturas">Minhas candidaturas</a>
        } @else if (!acceptsApplications()) {
          <p class="muted">Esta vaga não está mais recebendo candidaturas.</p>
        } @else {
          @if (resume(); as r) {
            <p class="resume" [class.resume--missing]="!r.hasResume">
              <mat-icon>{{ r.hasResume ? 'description' : 'warning' }}</mat-icon>
              @if (r.hasResume) {
                <span>Currículo enviado junto: <strong>{{ r.fileName }}</strong></span>
              } @else {
                <span>Você ainda não enviou um currículo. <a routerLink="/candidato/perfil">Enviar agora</a> aumenta suas chances.</span>
              }
            </p>
          }
          <mat-form-field appearance="outline" subscriptSizing="dynamic">
            <mat-label>Mensagem para a empresa (opcional)</mat-label>
            <textarea matInput [formControl]="message" rows="3" maxlength="1000"
              placeholder="Ex.: disponibilidade de horário, por que você combina com a vaga"></textarea>
            <mat-hint align="end">{{ message.value.length }}/1000</mat-hint>
          </mat-form-field>
          <button mat-flat-button type="button" class="apply__submit" (click)="apply()" [disabled]="submitting()">
            @if (submitting()) {
              <mat-progress-spinner mode="indeterminate" diameter="18" />
            }
            Candidatar-me
          </button>
          <small class="muted">Ao se candidatar, a empresa verá seu perfil profissional, contato e currículo.</small>
        }
      }
    </section>
  `,
  styleUrl: '../../../shared/styles/page.scss',
  styles: `
    .apply { display: grid; gap: 10px; border-color: var(--va-brand-primary); }
    .apply h2 { margin: 0; }
    .apply__header { display: flex; align-items: center; justify-content: space-between; }
    .muted { margin: 0; color: var(--mat-sys-on-surface-variant); }
    .favorite { color: var(--mat-sys-on-surface-variant); }
    .favorite.is-active { color: var(--va-brand-accent); }
    .status { margin: 0; }
    .resume { display: flex; gap: 8px; align-items: flex-start; margin: 0; font: var(--mat-sys-body-medium); }
    .resume mat-icon { flex: none; color: var(--va-brand-primary); }
    .resume--missing mat-icon { color: var(--va-warning); }
    .apply__submit { height: 44px; }
    .apply__submit mat-progress-spinner { display: inline-block; margin-right: 6px; }
  `,
})
export class ApplyPanel {
  private readonly auth = inject(AuthService);
  private readonly applications = inject(ApplicationService);
  private readonly candidates = inject(CandidateService);
  private readonly notifications = inject(NotificationService);

  readonly job = input.required<JobDetails>();

  protected readonly isAuthenticated = this.auth.isAuthenticated;
  protected readonly isCompany = computed(() => this.auth.role() === 'Company');
  protected readonly isCandidate = computed(() => this.auth.role() === 'Candidate');
  protected readonly returnUrl = computed(() => `/vagas/${this.job().id}`);
  protected readonly acceptsApplications = computed(() => this.job().status === 'Published' && !this.job().isExpired);

  /** Estado local que acompanha a vaga e é atualizado após candidatar-se ou favoritar. */
  protected readonly viewer = linkedSignal<JobViewerContext | null>(
    () => this.job().viewer ?? { isFavorite: false, applicationId: null, applicationStatus: null },
  );

  /** Currículo atual do candidato (para avisar antes de enviar a candidatura). */
  protected readonly resume = toSignal(
    toObservable(this.isCandidate).pipe(
      filter(Boolean),
      switchMap(() => this.candidates.getMyProfile()),
      map((p) => ({ hasResume: !!p.resume, fileName: p.resume?.fileName ?? '' })),
      catchError(() => of(null)),
    ),
    { initialValue: null },
  );

  protected readonly message = new FormControl('', { nonNullable: true, validators: [Validators.maxLength(1000)] });
  protected readonly submitting = signal(false);
  protected readonly savingFavorite = signal(false);

  protected apply(): void {
    if (this.submitting() || this.message.invalid) {
      return;
    }
    this.submitting.set(true);
    this.applications
      .apply(this.job().id, this.message.value.trim() || null)
      .pipe(finalize(() => this.submitting.set(false)))
      .subscribe({
        next: (application) => {
          this.viewer.update((v) => ({ isFavorite: v?.isFavorite ?? false, applicationId: application.id, applicationStatus: application.status }));
          this.notifications.success('Candidatura enviada! Boa sorte.');
        },
        error: (error: unknown) => this.notifications.error(parseApiError(error).message),
      });
  }

  protected toggleFavorite(): void {
    const isFavorite = this.viewer()?.isFavorite ?? false;
    this.savingFavorite.set(true);
    const request$ = isFavorite ? this.applications.removeFavorite(this.job().id) : this.applications.addFavorite(this.job().id);
    request$.pipe(finalize(() => this.savingFavorite.set(false))).subscribe({
      next: () => {
        this.viewer.update((v) => ({ applicationId: null, applicationStatus: null, ...v, isFavorite: !isFavorite }));
        this.notifications.info(isFavorite ? 'Vaga removida dos favoritos.' : 'Vaga salva nos favoritos.');
      },
      error: (error: unknown) => this.notifications.error(parseApiError(error).message),
    });
  }
}
