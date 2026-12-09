import { ChangeDetectionStrategy, Component, booleanAttribute, input } from '@angular/core';

/** Marca VagaAqui: pino de localização com maleta + logotipo textual. */
@Component({
  selector: 'va-logo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="logo" [class.logo--inverse]="inverse()">
      <svg class="logo__mark" viewBox="0 0 32 40" aria-hidden="true" focusable="false">
        <path
          class="logo__pin"
          d="M16 0C7.2 0 0 7 0 15.7 0 27.4 16 40 16 40s16-12.6 16-24.3C32 7 24.8 0 16 0z"
        />
        <rect class="logo__bag" x="8.5" y="11" width="15" height="10.5" rx="2" />
        <path class="logo__handle" d="M12.5 11V9.2c0-1 .8-1.7 1.7-1.7h3.6c1 0 1.7.8 1.7 1.7V11" />
      </svg>
      <span class="logo__text">Vaga<strong>Aqui</strong></span>
    </span>
  `,
  styles: `
    .logo {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      font-size: 1.375rem;
      font-weight: 600;
      letter-spacing: -0.02em;
      color: var(--va-brand-ink);
      line-height: 1;
    }
    .logo__mark { width: 24px; height: 30px; flex: none; }
    .logo__pin { fill: var(--va-brand-ink); }
    .logo__bag { fill: #fff; }
    .logo__handle { fill: none; stroke: #fff; stroke-width: 1.8; }
    .logo__text strong { font-weight: 700; color: var(--va-brand-accent); }
    @media (max-width: 480px) {
      .logo { font-size: 1.15rem; gap: 6px; }
      .logo__mark { width: 20px; height: 25px; }
    }
    .logo--inverse { color: #fff; }
    .logo--inverse .logo__pin { fill: #fff; }
    .logo--inverse .logo__bag { fill: var(--va-brand-ink); }
    .logo--inverse .logo__handle { stroke: var(--va-brand-ink); }
    .logo--inverse .logo__text strong { color: #7fd3c8; }
  `,
})
export class Logo {
  /** Variante para fundos escuros. */
  readonly inverse = input(false, { transform: booleanAttribute });
}
