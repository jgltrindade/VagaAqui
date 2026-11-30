import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

/** Layout das telas de autenticação: painel da marca + cartão do formulário. */
@Component({
  selector: 'va-auth-shell',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule],
  template: `
    <div class="shell">
      <aside class="shell__brand" aria-hidden="true">
        <div class="shell__brand-inner">
          <p class="shell__kicker">VagaAqui</p>
          <p class="shell__headline">Trabalho perto de casa muda a sua rotina.</p>
          <ul>
            <li><mat-icon>location_on</mat-icon> Vagas presenciais no mapa</li>
            <li><mat-icon>near_me</mat-icon> Distância até cada oportunidade</li>
            <li><mat-icon>task_alt</mat-icon> Acompanhe suas candidaturas</li>
          </ul>
        </div>
      </aside>

      <section class="shell__card">
        <header>
          <h1>{{ heading() }}</h1>
          @if (subtitle()) {
            <p class="shell__subtitle">{{ subtitle() }}</p>
          }
        </header>
        <ng-content />
      </section>
    </div>
  `,
  styles: `
    :host { display: block; padding-block: clamp(24px, 6vw, 64px); }
    .shell {
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(0, 480px);
      max-width: 1040px;
      margin-inline: auto;
      padding-inline: clamp(16px, 4vw, 32px);
      gap: 0;
    }
    .shell__brand {
      border-radius: var(--va-radius-lg) 0 0 var(--va-radius-lg);
      background:
        radial-gradient(circle at 80% 15%, rgb(232 87 58 / 0.35), transparent 45%),
        linear-gradient(155deg, var(--va-brand-primary), var(--va-brand-dark));
      color: #fff;
      padding: 48px 40px;
      display: flex;
      align-items: flex-end;
    }
    .shell__kicker {
      margin: 0 0 12px;
      font: var(--mat-sys-label-large);
      letter-spacing: 0.08em;
      text-transform: uppercase;
      opacity: 0.8;
    }
    .shell__headline {
      margin: 0 0 28px;
      font-size: 1.75rem;
      line-height: 1.2;
      font-weight: 700;
      letter-spacing: -0.02em;
    }
    .shell__brand ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 12px; }
    .shell__brand li { display: flex; align-items: center; gap: 10px; font: var(--mat-sys-body-large); }
    .shell__card {
      background: var(--mat-sys-surface-container-lowest);
      border: 1px solid var(--mat-sys-outline-variant);
      border-left: none;
      border-radius: 0 var(--va-radius-lg) var(--va-radius-lg) 0;
      padding: clamp(24px, 5vw, 48px);
      box-shadow: var(--va-shadow-md);
    }
    h1 {
      margin: 0;
      font-size: 1.75rem;
      font-weight: 700;
      letter-spacing: -0.02em;
    }
    .shell__subtitle { margin: 8px 0 0; color: var(--mat-sys-on-surface-variant); }
    header { margin-bottom: 24px; }

    @media (max-width: 860px) {
      .shell { grid-template-columns: 1fr; max-width: 520px; }
      .shell__brand { display: none; }
      .shell__card { border-left: 1px solid var(--mat-sys-outline-variant); border-radius: var(--va-radius-lg); }
    }
  `,
})
export class AuthShell {
  readonly heading = input.required<string>();
  readonly subtitle = input<string>();
}
