import { ChangeDetectionStrategy, Component, Injector, computed, inject, input } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDividerModule } from '@angular/material/divider';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService, homeUrlFor } from '../../../core/services/auth.service';
import { DemoService } from '../../../core/services/demo.service';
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
  host: { '[class.is-capsule]': 'capsule()' },
  template: `
    <header class="header">
      <div class="header__inner va-container" [class.has-demo]="demo.enabled()">
        <a routerLink="/" class="header__brand" aria-label="VagaAqui — página inicial">
          <va-logo />
        </a>

        @if (demo.enabled()) {
          <!-- Sempre visível, com texto em qualquer largura: toda captura de tela mostra que é a demonstração. -->
          <button type="button" class="header__demo" aria-haspopup="dialog" aria-label="Demonstração: ver limitações" (click)="showDemoInfo()">
            <span class="header__demo-dot" aria-hidden="true"></span>
            <span class="header__demo-long">Demonstração</span>
            <span class="header__demo-short">Demo</span>
          </button>
        }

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
    /* Container: as regras responsivas seguem a largura do header (a cápsula é mais estreita que a tela). */
    :host {
      display: block;
      position: sticky;
      top: 0;
      z-index: 1000;
      container-type: inline-size;
    }
    .header {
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
    .header__nav a:hover { background: var(--va-sand-panel); }
    .header__nav a.is-active { color: var(--va-brand-ink); background: var(--va-sand-chip); font-weight: 600; }

    /*
     * Cápsula de vidro flutuante (telas cheias, como o mapa). No computador fica sobre o mapa,
     * à direita da lista; no celular, no topo da tela. A página não reserva espaço para ela.
     */
    :host(.is-capsule) {
      position: fixed;
      top: var(--va-capsule-inset);
      left: calc(var(--va-search-panel) + var(--va-capsule-inset));
      right: var(--va-capsule-inset);
      z-index: 1100;
    }
    :host(.is-capsule) .header {
      border: 1px solid var(--va-sand-line);
      border-radius: 999px; /* pílula, como os botões */
      background: rgb(255 253 249 / 0.86);
      box-shadow: 0 8px 30px rgb(31 42 46 / 0.1);
      -webkit-backdrop-filter: blur(14px) saturate(140%);
      backdrop-filter: blur(14px) saturate(140%);
    }
    :host(.is-capsule) .header__inner {
      height: calc(var(--va-capsule-height) - 2px); /* a borda de 1px completa a altura */
      max-width: none;
      padding-inline: 22px 8px;
    }
    :host(.is-capsule) .header__nav a,
    :host(.is-capsule) .header__actions a,
    :host(.is-capsule) .header__user { border-radius: 999px; }
    :host(.is-capsule) .header__nav a:hover { background: var(--va-sand-panel); }
    @supports not (backdrop-filter: blur(1px)) {
      :host(.is-capsule) .header { background: rgb(255 253 249 / 0.97); }
    }
    @media (max-width: 860px) {
      :host(.is-capsule) { left: var(--va-capsule-inset); }
      :host(.is-capsule) .header__inner { padding-inline: 16px 6px; }
    }

    @container (max-width: 700px) {
      .header__nav { margin-left: 4px; }
      .header__nav span { display: none; }
    }
    /* Etiqueta ao lado do logo: discreta, mas legível em qualquer captura de tela. */
    .header__demo {
      display: inline-flex; align-items: center; gap: 7px; flex: none; height: 28px; margin-left: -4px; padding: 0 12px 0 10px;
      border: 1px solid color-mix(in srgb, var(--va-brand-warm) 38%, transparent); border-radius: 999px;
      background: color-mix(in srgb, var(--va-brand-warm) 10%, white); color: #8a3a17; cursor: pointer;
      font: var(--mat-sys-label-medium); font-weight: 600; letter-spacing: 0.01em;
      transition: background-color 150ms, border-color 150ms;
    }
    .header__demo:hover {
      border-color: color-mix(in srgb, var(--va-brand-warm) 65%, transparent);
      background: color-mix(in srgb, var(--va-brand-warm) 18%, white);
    }
    .header__demo-dot { width: 7px; height: 7px; border-radius: 50%; background: var(--va-brand-warm); }
    .header__demo-short { display: none; }
    /* Com o selo, os textos da navegação cedem o espaço antes (senão quebrariam em duas linhas). */
    @container (max-width: 960px) {
      .has-demo .header__nav span { display: none; }
    }
    @container (max-width: 760px) {
      .header__demo-long { display: none; }
      .header__demo-short { display: inline; }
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
    @container (max-width: 600px) {
      .header__name { display: none; }
    }
    /* Celulares estreitos (360 px): tudo precisa caber sem rolagem horizontal. */
    @container (max-width: 480px) {
      .header__inner { gap: 4px; padding-inline: 12px; }
      .header__nav { margin-left: 0; gap: 0; }
      .header__nav a { padding: 8px; }
      .header__actions { gap: 0; }
      .header__user { padding-inline: 4px; min-width: 0; }
      .header__user mat-icon { display: none; }
      .header__avatar { margin-right: 0; }
      .header__signup { display: none; }
      .header__demo { gap: 5px; height: 26px; margin-left: 2px; padding: 0 9px 0 7px; }
      .header__login { --mat-button-text-label-text-color: var(--va-brand-primary); font-weight: 700; }
    }
  `,
})
export class AppHeader {
  /** Cápsula flutuante em vez da barra de largura total (telas cheias, como o mapa). */
  readonly capsule = input(false);

  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly notifications = inject(NotificationService);

  private readonly injector = inject(Injector);
  protected readonly demo = inject(DemoService);

  protected readonly user = this.auth.user;
  protected readonly initial = computed(() => this.user()?.displayName.charAt(0).toUpperCase() ?? '');
  protected readonly dashboardUrl = computed(() => {
    const role = this.auth.role();
    return role ? homeUrlFor(role) : '/';
  });

  /** Carregado só no clique: fora da demonstração, o diálogo nunca é baixado. */
  protected async showDemoInfo(): Promise<void> {
    const { openDemoDialog } = await import('../demo-dialog/demo-dialog');
    openDemoDialog(this.injector);
  }

  protected logout(): void {
    this.auth.logout();
    this.notifications.info('Você saiu da sua conta.');
    void this.router.navigateByUrl('/');
  }
}
