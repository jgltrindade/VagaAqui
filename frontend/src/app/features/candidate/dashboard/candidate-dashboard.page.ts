import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { loadResource } from '../../../shared/components/load-state/load-state';
import { CandidateService } from '../candidate.service';

/** Painel do candidato (versão inicial: dados da conta). Candidaturas e favoritos entram nas próximas etapas. */
@Component({
  selector: 'va-candidate-dashboard-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatButtonModule, MatIconModule, MatProgressSpinnerModule],
  template: `
    <div class="va-container">
      @if (profile.loading()) {
        <div class="state" role="status"><mat-progress-spinner mode="indeterminate" diameter="40" /> Carregando seu painel…</div>
      } @else if (profile.error(); as error) {
        <div class="state" role="alert">
          <mat-icon>cloud_off</mat-icon>
          <p>{{ error }}</p>
          <button mat-stroked-button type="button" (click)="profile.reload()">Tentar novamente</button>
        </div>
      } @else if (profile.data(); as p) {
        <header class="dash__header">
          <span class="dash__avatar" aria-hidden="true">{{ initial() }}</span>
          <div>
            <p class="dash__eyebrow">Painel do candidato</p>
            <h1>Olá, {{ firstName() }}!</h1>
          </div>
        </header>

        <div class="dash__grid">
          <section class="card" aria-labelledby="dados-conta">
            <h2 id="dados-conta"><mat-icon>badge</mat-icon> Seus dados</h2>
            <dl>
              <dt>Nome</dt>
              <dd>{{ p.fullName }}</dd>
              <dt>E-mail</dt>
              <dd>{{ p.email }}</dd>
              <dt>Telefone</dt>
              <dd [class.muted]="!p.phone">{{ p.phone || 'Não informado' }}</dd>
              <dt>Cidade</dt>
              <dd [class.muted]="!p.city">{{ p.city ? p.city + (p.state ? ' - ' + p.state : '') : 'Não informada' }}</dd>
            </dl>
          </section>

          <section class="card card--soon">
            <h2><mat-icon>work_history</mat-icon> Candidaturas e favoritos</h2>
            <p>Em breve você acompanhará aqui o andamento das suas candidaturas e as vagas que salvou.</p>
          </section>
        </div>
      }
    </div>
  `,
  styleUrl: '../../../shared/components/dashboard-layout/dashboard.scss',
})
export class CandidateDashboardPage {
  private readonly candidates = inject(CandidateService);

  protected readonly profile = loadResource(() => this.candidates.getMyProfile(), 'Não foi possível carregar seu perfil.');
  protected readonly firstName = computed(() => this.profile.data()?.fullName.split(' ')[0] ?? '');
  protected readonly initial = computed(() => this.firstName().charAt(0).toUpperCase());
}
