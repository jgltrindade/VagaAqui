import { ChangeDetectionStrategy, Component } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

/**
 * Página inicial (versão inicial da Etapa 2). A busca geográfica, as vagas recentes e as
 * categorias entram aqui na Etapa 5, quando os endpoints correspondentes existirem.
 */
@Component({
  selector: 'va-home-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule],
  template: `
    <section class="hero">
      <div class="va-container hero__inner">
        <span class="hero__eyebrow">
          <mat-icon inline>location_on</mat-icon>
          Vagas 100% presenciais
        </span>
        <h1>Encontre trabalho perto de onde você está.</h1>
        <p class="hero__lead">
          O VagaAqui mostra no mapa as oportunidades de emprego ao seu redor. Escolha um endereço,
          use sua localização ou toque no mapa e veja as vagas dentro do raio que fizer sentido
          para a sua rotina.
        </p>
        <ul class="hero__features">
          <li><mat-icon>map</mat-icon> Busca por raio de 1 a 50 km</li>
          <li><mat-icon>near_me</mat-icon> Distância até cada vaga</li>
          <li><mat-icon>storefront</mat-icon> Empresas da sua região</li>
        </ul>
      </div>
    </section>
  `,
  styles: `
    .hero {
      background:
        radial-gradient(circle at 85% 20%, color-mix(in srgb, var(--va-brand-accent) 18%, transparent), transparent 40%),
        linear-gradient(160deg, var(--va-brand-primary-soft), var(--mat-sys-surface) 70%);
      padding-block: clamp(48px, 10vw, 112px);
    }
    .hero__inner { max-width: 760px; }
    .hero__eyebrow {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 6px 12px;
      border-radius: 999px;
      background: var(--mat-sys-surface);
      color: var(--va-brand-primary);
      font: var(--mat-sys-label-large);
      box-shadow: var(--va-shadow-sm);
    }
    h1 {
      margin: 20px 0 16px;
      font-size: clamp(2rem, 5vw, 3.25rem);
      line-height: 1.1;
      letter-spacing: -0.03em;
      font-weight: 800;
      color: var(--mat-sys-on-surface);
    }
    .hero__lead {
      margin: 0;
      font: var(--mat-sys-body-large);
      font-size: 1.125rem;
      color: var(--mat-sys-on-surface-variant);
    }
    .hero__features {
      display: flex;
      flex-wrap: wrap;
      gap: 12px 24px;
      margin: 32px 0 0;
      padding: 0;
      list-style: none;
    }
    .hero__features li {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      font: var(--mat-sys-title-small);
      color: var(--mat-sys-on-surface);
    }
    .hero__features mat-icon { color: var(--va-brand-accent); }
  `,
})
export class HomePage {}
