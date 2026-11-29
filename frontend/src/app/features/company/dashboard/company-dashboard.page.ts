import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { loadResource } from '../../../shared/components/load-state/load-state';
import { CompanyService } from '../company.service';

/** Painel da empresa: indicadores de vagas e candidaturas (RF11) e próximos passos. */
@Component({
  selector: 'va-company-dashboard-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, MatButtonModule, MatIconModule, MatProgressSpinnerModule],
  template: `
    @if (data.loading()) {
      <div class="state" role="status"><mat-progress-spinner mode="indeterminate" diameter="40" /> Carregando seu painel…</div>
    } @else if (data.error(); as error) {
      <div class="state" role="alert">
        <mat-icon>cloud_off</mat-icon>
        <p>{{ error }}</p>
        <button mat-stroked-button type="button" (click)="data.reload()">Tentar novamente</button>
      </div>
    } @else if (data.data(); as d) {
      <header class="page__header">
        <div>
          <p class="eyebrow">Painel da empresa</p>
          <h1>{{ d.profile.tradeName }}</h1>
        </div>
        <a mat-flat-button routerLink="vagas/nova"><mat-icon>add</mat-icon> Nova vaga</a>
      </header>

      <section class="stats" aria-label="Indicadores">
        <a class="stat" routerLink="vagas"><strong>{{ d.dashboard.activeJobs }}</strong><span>Vagas ativas</span></a>
        <a class="stat" routerLink="vagas"><strong>{{ d.dashboard.totalJobs }}</strong><span>Total de vagas</span></a>
        <a class="stat" routerLink="vagas"><strong>{{ d.dashboard.totalApplications }}</strong><span>Candidaturas recebidas</span></a>
        <a class="stat stat--accent" routerLink="vagas"><strong>{{ d.dashboard.pendingApplications }}</strong><span>Aguardando análise</span></a>
      </section>

      <section class="panel breakdown" aria-label="Vagas por status">
        <h2><mat-icon>bar_chart</mat-icon> Suas vagas</h2>
        <dl>
          <div><dt>Rascunhos</dt><dd>{{ d.dashboard.draftJobs }}</dd></div>
          <div><dt>Publicadas e no prazo</dt><dd>{{ d.dashboard.activeJobs }}</dd></div>
          <div><dt>Pausadas</dt><dd>{{ d.dashboard.pausedJobs }}</dd></div>
          <div><dt>Encerradas ou com prazo vencido</dt><dd>{{ d.dashboard.closedOrExpiredJobs }}</dd></div>
          <div><dt>Estabelecimentos</dt><dd>{{ d.dashboard.establishments }}</dd></div>
        </dl>
      </section>

      @if (steps().length > 0) {
        <section class="panel" aria-label="Próximos passos">
          <h2><mat-icon>checklist</mat-icon> Próximos passos</h2>
          <ul class="steps">
            @for (step of steps(); track step.link) {
              <li>
                <mat-icon>radio_button_unchecked</mat-icon>
                <span>{{ step.text }}</span>
                <a mat-button [routerLink]="step.link">{{ step.action }}</a>
              </li>
            }
          </ul>
        </section>
      }
    }
  `,
  styleUrl: '../../../shared/styles/page.scss',
  styles: `
    .eyebrow { margin: 0; color: var(--va-brand-primary) !important; font: var(--mat-sys-label-large); text-transform: uppercase; letter-spacing: 0.06em; }
    .stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 16px; margin-bottom: 20px; }
    .stat {
      display: grid; gap: 4px; padding: 20px; border-radius: var(--va-radius-md); text-decoration: none; color: inherit;
      background: var(--mat-sys-surface-container-lowest); border: 1px solid var(--mat-sys-outline-variant); box-shadow: var(--va-shadow-sm);
    }
    a.stat:hover { border-color: var(--va-brand-primary); }
    .stat strong { font-size: 2rem; line-height: 1; color: var(--va-brand-primary); }
    .stat span { color: var(--mat-sys-on-surface-variant); font: var(--mat-sys-label-large); }
    .stat--accent strong { color: var(--va-brand-accent); }
    .breakdown dl { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 12px; margin: 16px 0 0; }
    .breakdown dl div { display: flex; justify-content: space-between; gap: 8px; padding: 10px 12px; border-radius: var(--va-radius-sm); background: var(--mat-sys-surface-container-low); }
    .breakdown dt { color: var(--mat-sys-on-surface-variant); }
    .breakdown dd { margin: 0; font-weight: 700; }
    .steps { list-style: none; margin: 12px 0 0; padding: 0; display: grid; gap: 8px; }
    .steps li { display: flex; align-items: center; gap: 10px; }
    .steps li span { flex: 1; }
    .steps mat-icon { color: var(--va-brand-accent); }
  `,
})
export class CompanyDashboardPage {
  private readonly companies = inject(CompanyService);

  protected readonly data = loadResource(
    () => forkJoin({ profile: this.companies.getMyProfile(), dashboard: this.companies.getDashboard() }),
    'Não foi possível carregar o painel.',
  );

  protected readonly steps = computed(() => {
    const d = this.data.data();
    if (!d) {
      return [];
    }
    const steps: { text: string; action: string; link: string }[] = [];
    if (!d.profile.description || !d.profile.hasLogo) {
      steps.push({ text: 'Complete o perfil com descrição e logotipo.', action: 'Completar perfil', link: 'perfil' });
    }
    if (d.dashboard.establishments === 0) {
      steps.push({ text: 'Cadastre o endereço de uma unidade física.', action: 'Cadastrar', link: 'estabelecimentos/novo' });
    }
    if (d.dashboard.activeJobs === 0) {
      steps.push({ text: 'Publique uma vaga para aparecer na busca por proximidade.', action: 'Criar vaga', link: 'vagas/nova' });
    }
    return steps;
  });
}
