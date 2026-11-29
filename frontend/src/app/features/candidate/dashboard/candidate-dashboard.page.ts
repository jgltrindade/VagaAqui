import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { RouterLink } from '@angular/router';
import { CandidateProfile } from '../../../core/models/candidate.model';
import { loadResource } from '../../../shared/components/load-state/load-state';
import { CandidateService } from '../candidate.service';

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
  imports: [RouterLink, MatButtonModule, MatIconModule, MatProgressBarModule, MatProgressSpinnerModule],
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

      <section class="panel panel--soon">
        <h2><mat-icon>work_history</mat-icon> Candidaturas e favoritos</h2>
        <p class="panel__hint">Em breve você acompanhará aqui o andamento das suas candidaturas e as vagas salvas.</p>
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
    .panel--soon { background: var(--mat-sys-surface-container-low); border-style: dashed; box-shadow: none; }
    .panel--soon .panel__hint { margin: 0; }
  `,
})
export class CandidateDashboardPage {
  private readonly candidates = inject(CandidateService);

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
