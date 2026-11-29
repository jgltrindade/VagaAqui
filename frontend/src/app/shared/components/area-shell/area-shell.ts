import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

export interface AreaLink {
  path: string;
  label: string;
  icon: string;
  /** Ativo somente na rota exata (para o link do painel). */
  exact?: boolean;
}

/** Layout das áreas logadas (empresa e candidato): navegação da área + conteúdo. */
@Component({
  selector: 'va-area-shell',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, MatIconModule],
  template: `
    <div class="area va-container">
      <nav class="area__nav" [attr.aria-label]="label()">
        @for (link of links(); track link.path) {
          <a
            [routerLink]="link.path"
            routerLinkActive="is-active"
            [routerLinkActiveOptions]="{ exact: !!link.exact }"
            ariaCurrentWhenActive="page"
          >
            <mat-icon>{{ link.icon }}</mat-icon>
            <span>{{ link.label }}</span>
          </a>
        }
      </nav>
      <div class="area__content">
        <router-outlet />
      </div>
    </div>
  `,
  styles: `
    .area {
      display: grid;
      grid-template-columns: 220px minmax(0, 1fr);
      gap: 32px;
      padding-block: 32px 64px;
    }
    .area__nav {
      position: sticky;
      top: calc(var(--va-header-height) + 24px);
      align-self: start;
      display: grid;
      gap: 4px;
    }
    .area__nav a {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 10px 14px;
      border-radius: var(--va-radius-sm);
      color: var(--mat-sys-on-surface-variant);
      text-decoration: none;
      font: var(--mat-sys-label-large);
    }
    .area__nav a:hover { background: var(--mat-sys-surface-container); }
    .area__nav a.is-active { background: var(--va-brand-primary-soft); color: var(--va-brand-primary); font-weight: 700; }
    @media (max-width: 860px) {
      .area { grid-template-columns: 1fr; gap: 16px; padding-top: 16px; }
      .area__nav {
        position: static;
        display: flex;
        overflow-x: auto;
        border-bottom: 1px solid var(--mat-sys-outline-variant);
        padding-bottom: 8px;
      }
      .area__nav a { white-space: nowrap; }
    }
  `,
})
export class AreaShell {
  readonly links = input.required<AreaLink[]>();
  readonly label = input('Navegação da área');
}
