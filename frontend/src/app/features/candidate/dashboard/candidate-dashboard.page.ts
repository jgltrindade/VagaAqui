import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { RouterLink } from '@angular/router';
import { CandidateProfile } from '../../../core/models/candidate.model';
import { loadResource } from '../../../shared/components/load-state/load-state';
import { CandidateService } from '../candidate.service';
import { catchError, map, of } from 'rxjs';
import { toSignal } from '@angular/core/rxjs-interop';
import { isOpenApplication } from '../../../core/models/application.model';
import { ApplicationService } from '../../../core/services/application.service';
import { ApplicationStatusChip } from '../../../shared/components/application-status-chip/application-status-chip';

interface ProfileItem {
  label: string;
  done: boolean;
}

/** Quanto do perfil está preenchido: incentiva o candidato a completar antes de se candidatar. */
export function profileChecklist(p: CandidateProfile): ProfileItem[] {
  return [
    { label: 'Telefone para contato', done: !!p.phone },
    { label: 'Cidade e estado', done: !!p.city && !!p.state },
    { label: 'Resumo profissional', done: !!p.professionalSummary },
    { label: 'Experiência ou formação', done: p.experiences.length + p.educations.length > 0 },
    { label: 'Habilidades', done: p.skills.length > 0 },
    { label: 'Currículo em PDF', done: !!p.resume },
  ];
}

/** Painel do candidato. Candidaturas e favoritos entram na Etapa 6. */
@Component({
  selector: 'va-candidate-dashboard-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, MatButtonModule, MatIconModule, MatProgressBarModule, MatProgressSpinnerModule, ApplicationStatusChip],
  template: `
    @if (profile.loading()) {
      <div class="state" role="status"><mat-progress-spinner mode="indeterminate" diameter="40" /> Carregando seu painel…</div>
    } @else if (profile.error(); as error) {
      <div class="state" role="alert">
        <mat-icon>cloud_off</mat-icon>
        <p>{{ error }}</p>
        <button mat-stroked-button type="button" (click)="profile.reload()">Tentar novamente</button>
      </div>
    } @else if (profile.data(); as p) {
      <header class="page__header">
        <div>
          <p class="eyebrow">Painel do candidato</p>
          <h1>Olá, {{ firstName() }}!</h1>
        </div>
      </header>

      <section class="panel">
        <h2><mat-icon>account_circle</mat-icon> Seu perfil está {{ completion() }}% completo</h2>
        <mat-progress-bar mode="determinate" [value]="completion()" aria-label="Perfil preenchido" />
        <ul class="checklist">
          @for (item of checklist(); track item.label) {
            <li [class.done]="item.done">
              <mat-icon>{{ item.done ? 'check_circle' : 'radio_button_unchecked' }}</mat-icon>
              {{ item.label }}
            </li>
          }
        </ul>
        <a mat-flat-button routerLink="perfil">{{ completion() === 100 ? 'Revisar perfil' : 'Completar perfil' }}</a>
      </section>

      <section class="stats" aria-label="Resumo">
        <a class="stat" routerLink="candidaturas"><strong>{{ summary().open }}</strong><span>Candidaturas em andamento</span></a>
        <a class="stat" routerLink="candidaturas"><strong>{{ summary().approved }}</strong><span>Aprovadas</span></a>
        <a class="stat" routerLink="favoritos"><strong>{{ favoritesCount() }}</strong><span>Vagas salvas</span></a>
      </section>

      <section class="panel">
        <h2><mat-icon>work_history</mat-icon> Últimas candidaturas</h2>
        @if (recent().length === 0) {
          <p class="panel__hint">Você ainda não se candidatou. Encontre vagas perto de você no mapa.</p>
          <a mat-flat-button routerLink="/mapa">Buscar vagas</a>
        } @else {
          <ul class="recent">
            @for (a of recent(); track a.id) {
              <li>
                <a [routerLink]="['/vagas', a.jobId]">{{ a.jobTitle }}</a>
                <span class="recent__company">{{ a.companyName }}</span>
                <va-application-status-chip [status]="a.status" />
              </li>
            }
          </ul>
          <a mat-button routerLink="candidaturas">Ver todas <mat-icon iconPositionEnd>arrow_forward</mat-icon></a>
        }
      </section>
    }
  `,
  styleUrl: '../../../shared/styles/page.scss',
  styles: `
    .eyebrow { margin: 0; color: var(--va-brand-primary) !important; font: var(--mat-sys-label-large); text-transform: uppercase; letter-spacing: 0.06em; }
    mat-progress-bar { margin: 12px 0 16px; border-radius: 4px; }
    .checklist { list-style: none; margin: 0 0 20px; padding: 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 8px; }
    .checklist li { display: flex; align-items: center; gap: 8px; color: var(--mat-sys-on-surface-variant); }
    .checklist li mat-icon { color: var(--mat-sys-outline); }
    .checklist li.done { color: var(--mat-sys-on-surface); }
    .checklist li.done mat-icon { color: var(--va-success); }
    .stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 16px; margin: 20px 0; }
    .stat {
      display: grid; gap: 4px; padding: 20px; border-radius: var(--va-radius-md); text-decoration: none; color: inherit;
      background: var(--mat-sys-surface-container-lowest); border: 1px solid var(--mat-sys-outline-variant); box-shadow: var(--va-shadow-sm);
    }
    .stat:hover { border-color: var(--va-brand-primary); }
    .stat strong { font-size: 2rem; line-height: 1; color: var(--va-brand-primary); }
    .stat span { color: var(--mat-sys-on-surface-variant); font: var(--mat-sys-label-large); }
    .recent { list-style: none; margin: 12px 0; padding: 0; display: grid; gap: 10px; }
    .recent li { display: grid; grid-template-columns: 1fr auto; gap: 2px 12px; align-items: center; }
    .recent a { font-weight: 700; text-decoration: none; }
    .recent__company { grid-row: 2; color: var(--mat-sys-on-surface-variant); font: var(--mat-sys-body-small); }
    .recent va-application-status-chip { grid-row: 1 / span 2; grid-column: 2; }
  `,
})
export class CandidateDashboardPage {
  private readonly candidates = inject(CandidateService);
  private readonly applicationsApi = inject(ApplicationService);

  private readonly applications = toSignal(this.applicationsApi.myApplications().pipe(catchError(() => of([]))), { initialValue: [] });
  protected readonly favoritesCount = toSignal(
    this.applicationsApi.myFavorites().pipe(
      map((favorites) => favorites.length),
      catchError(() => of(0)),
    ),
    { initialValue: 0 },
  );
  protected readonly recent = computed(() => this.applications().slice(0, 3));
  protected readonly summary = computed(() => ({
    open: this.applications().filter((a) => isOpenApplication(a.status)).length,
    approved: this.applications().filter((a) => a.status === 'Approved').length,
  }));

  protected readonly profile = loadResource(() => this.candidates.getMyProfile(), 'Não foi possível carregar seu perfil.');
  protected readonly firstName = computed(() => this.profile.data()?.fullName.split(' ')[0] ?? '');
  protected readonly checklist = computed(() => {
    const p = this.profile.data();
    return p ? profileChecklist(p) : [];
  });
  protected readonly completion = computed(() => {
    const items = this.checklist();
    return items.length ? Math.round((items.filter((i) => i.done).length / items.length) * 100) : 0;
  });
}
