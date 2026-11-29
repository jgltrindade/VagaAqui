import { ChangeDetectionStrategy, Component } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'va-not-found-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, MatButtonModule, MatIconModule],
  template: `
    <section class="va-container not-found">
      <mat-icon class="not-found__icon">wrong_location</mat-icon>
      <h1>Página não encontrada</h1>
      <p>O endereço que você acessou não existe ou foi removido.</p>
      <a mat-flat-button routerLink="/">Voltar para o início</a>
    </section>
  `,
  styles: `
    .not-found {
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
      padding-block: 96px;
    }
    .not-found__icon {
      width: 64px;
      height: 64px;
      font-size: 64px;
      color: var(--va-brand-accent);
    }
    h1 { font: var(--mat-sys-headline-medium); margin: 16px 0 8px; }
    p { color: var(--mat-sys-on-surface-variant); margin: 0 0 24px; }
  `,
})
export class NotFoundPage {}
