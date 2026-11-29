import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { loadResource } from '../../../shared/components/load-state/load-state';
import { CompanyService } from '../company.service';

/** Painel da empresa (versão inicial: dados da conta). Estabelecimentos e vagas entram na Etapa 4. */
@Component({
  selector: 'va-company-dashboard-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatButtonModule, MatIconModule, MatProgressSpinnerModule],
  template: `
    <div class="va-container">
      @if (company.loading()) {
        <div class="state" role="status"><mat-progress-spinner mode="indeterminate" diameter="40" /> Carregando seu painel…</div>
      } @else if (company.error(); as error) {
        <div class="state" role="alert">
          <mat-icon>cloud_off</mat-icon>
          <p>{{ error }}</p>
          <button mat-stroked-button type="button" (click)="company.reload()">Tentar novamente</button>
        </div>
      } @else if (company.data(); as c) {
        <header class="dash__header">
          <span class="dash__avatar" aria-hidden="true">{{ initial() }}</span>
          <div>
            <p class="dash__eyebrow">Painel da empresa</p>
            <h1>{{ c.tradeName }}</h1>
          </div>
        </header>

        <div class="dash__grid">
          <section class="card" aria-labelledby="dados-empresa">
            <h2 id="dados-empresa"><mat-icon>domain</mat-icon> Dados da empresa</h2>
            <dl>
              <dt>Razão social</dt>
              <dd>{{ c.legalName }}</dd>
              <dt>E-mail</dt>
              <dd>{{ c.email }}</dd>
              <dt>CNPJ</dt>
              <dd [class.muted]="!c.cnpj">{{ c.cnpj || 'Não informado' }}</dd>
              <dt>Telefone</dt>
              <dd [class.muted]="!c.phone">{{ c.phone || 'Não informado' }}</dd>
            </dl>
          </section>

          <section class="card card--soon">
            <h2><mat-icon>storefront</mat-icon> Estabelecimentos e vagas</h2>
            <p>Em breve você cadastrará aqui suas unidades e publicará vagas presenciais.</p>
          </section>
        </div>
      }
    </div>
  `,
  styleUrl: '../../../shared/components/dashboard-layout/dashboard.scss',
})
export class CompanyDashboardPage {
  private readonly companies = inject(CompanyService);

  protected readonly company = loadResource(() => this.companies.getMyProfile(), 'Não foi possível carregar os dados da empresa.');
  protected readonly initial = computed(() => this.company.data()?.tradeName.charAt(0).toUpperCase() ?? '');
}
