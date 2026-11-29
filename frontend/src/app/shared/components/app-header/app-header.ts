import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Logo } from '../logo/logo';

/**
 * Cabeçalho global. A navegação (busca, mapa, login, painéis) é adicionada
 * conforme cada funcionalidade é implementada, para não exibir links sem destino.
 */
@Component({
  selector: 'va-app-header',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Logo],
  template: `
    <header class="header">
      <div class="header__inner va-container">
        <a routerLink="/" class="header__brand" aria-label="VagaAqui — página inicial">
          <va-logo />
        </a>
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
      height: var(--va-header-height);
    }
    .header__brand {
      text-decoration: none;
      border-radius: 8px;
    }
  `,
})
export class AppHeader {}
