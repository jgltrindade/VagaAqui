import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDividerModule } from '@angular/material/divider';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService, homeUrlFor } from '../../../core/services/auth.service';
import { NotificationService } from '../../../core/services/notification.service';
import { Logo } from '../logo/logo';

/**
 * Cabeçalho global. Links de busca e mapa entram quando essas funcionalidades existirem,
 * para não exibir navegação sem destino.
 */
@Component({
  selector: 'va-app-header',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, RouterLinkActive, MatButtonModule, MatDividerModule, MatIconModule, MatMenuModule, Logo],
  template: `
    <header class="header">
      <div class="header__inner va-container">
        <a routerLink="/" class="header__brand" aria-label="VagaAqui — página inicial">
          <va-logo />
        </a>

        <nav class="header__nav" aria-label="Principal">
          <!-- aria-label: em telas estreitas só o ícone aparece, mas o leitor de tela lê o nome completo. -->
          <a routerLink="/mapa" routerLinkActive="is-active" aria-label="Mapa de vagas">
            <mat-icon aria-hidden="true">map</mat-icon><span>Mapa de vagas</span>
          </a>
          <a routerLink="/vagas" routerLinkActive="is-active" [routerLinkActiveOptions]="{ exact: true }" aria-label="Buscar vagas">
            <mat-icon aria-hidden="true">search</mat-icon><span>Buscar vagas</span>
          </a>
        </nav>

        <nav class="header__actions" aria-label="Conta">
          @if (user(); as u) {
            <button mat-button class="header__user" [matMenuTriggerFor]="accountMenu" aria-label="Menu da conta">
              <span class="header__avatar" aria-hidden="true">{{ initial() }}</span>
              <span class="header__name">{{ u.displayName }}</span>
              <mat-icon iconPositionEnd>expand_more</mat-icon>
            </button>
            <mat-menu #accountMenu="matMenu" xPosition="before">
              <div class="menu__info">
                <strong>{{ u.displayName }}</strong>
                <small>{{ u.role === 'Company' ? 'Conta de empresa' : 'Conta de candidato' }}</small>
              </div>
              <mat-divider />
              <a mat-menu-item [routerLink]="dashboardUrl()">
                <mat-icon>dashboard</mat-icon> Meu painel
              </a>
              <button mat-menu-item type="button" (click)="logout()">
                <mat-icon>logout</mat-icon> Sair
              </button>
            </mat-menu>
          } @else {
            <a mat-button routerLink="/entrar" class="header__login">Entrar</a>
            <a mat-flat-button routerLink="/cadastro" class="header__signup">Criar conta</a>
          }
        </nav>
      </div>
    </header>
  `,
  styles: `
    .header {
      position: sticky;
      top: 0;
      z-index: 1000;
      background: color-mix(in srgb, var(--mat-sys-surface) 92%, transparent);
      backdrop-filter: blur(8px);
      border-bottom: 1px solid var(--mat-sys-outline-variant);
    }
    .header__inner {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      height: var(--va-header-height);
    }
    .header__brand { text-decoration: none; border-radius: 8px; }
    .header__nav { display: flex; gap: 4px; margin-right: auto; margin-left: 16px; }
    .header__nav a {
      display: inline-flex; align-items: center; gap: 6px; padding: 8px 12px; border-radius: var(--va-radius-sm);
      color: var(--mat-sys-on-surface-variant); text-decoration: none; font: var(--mat-sys-label-large);
    }
    .header__nav a:hover { background: var(--mat-sys-surface-container); }
    .header__nav a.is-active { color: var(--va-brand-primary); background: var(--va-brand-primary-soft); }
    @media (max-width: 700px) {
      .header__nav { margin-left: 4px; }
      .header__nav span { display: none; }
    }
    .header__actions { display: flex; align-items: center; gap: 8px; }
    .header__user { padding-inline: 8px; }
    .header__avatar {
      display: inline-grid;
      place-items: center;
      width: 32px;
      height: 32px;
      margin-right: 8px;
      border-radius: 50%;
      background: var(--va-brand-primary);
      color: #fff;
      font-weight: 700;
    }
    .header__name {
      max-width: 180px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      vertical-align: middle;
    }
    .menu__info { display: grid; padding: 12px 16px; gap: 2px; }
    .menu__info small { color: var(--mat-sys-on-surface-variant); }
    @media (max-width: 600px) {
      .header__name { display: none; }
    }
    /* Celulares estreitos (360 px): tudo precisa caber sem rolagem horizontal. */
    @media (max-width: 480px) {
      .header__inner { gap: 4px; padding-inline: 12px; }
      .header__nav { margin-left: 0; gap: 0; }
      .header__nav a { padding: 8px; }
      .header__actions { gap: 0; }
      .header__user { padding-inline: 4px; min-width: 0; }
      .header__user mat-icon { display: none; }
      .header__avatar { margin-right: 0; }
      .header__signup { display: none; }
      .header__login { --mat-button-text-label-text-color: var(--va-brand-primary); font-weight: 700; }
    }
  `,
})
export class AppHeader {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly notifications = inject(NotificationService);

  protected readonly user = this.auth.user;
  protected readonly initial = computed(() => this.user()?.displayName.charAt(0).toUpperCase() ?? '');
  protected readonly dashboardUrl = computed(() => {
    const role = this.auth.role();
    return role ? homeUrlFor(role) : '/';
  });

  protected logout(): void {
    this.auth.logout();
    this.notifications.info('Você saiu da sua conta.');
    void this.router.navigateByUrl('/');
  }
}
