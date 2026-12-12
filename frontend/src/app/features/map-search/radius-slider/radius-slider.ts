import { ChangeDetectionStrategy, Component, computed, input, linkedSignal, output } from '@angular/core';
import { MatSliderModule } from '@angular/material/slider';
import { SEARCH_RADII } from '../../../core/models/search.model';

/**
 * Raio de busca em paradas fixas (1 a 50 km). O slider percorre os índices de SEARCH_RADII,
 * mostra o valor enquanto é arrastado e só emite ao soltar (ou a cada tecla).
 */
@Component({
  selector: 'va-radius-slider',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatSliderModule],
  template: `
    <div class="head">
      <span id="radius-label">Raio de busca</span>
      <strong aria-hidden="true">{{ preview() }} km</strong>
    </div>
    <mat-slider [min]="0" [max]="radii.length - 1" [step]="1" showTickMarks [displayWith]="label">
      <input matSliderThumb [value]="index()" (input)="onInput($event)" (change)="onChange($event)" aria-labelledby="radius-label" />
    </mat-slider>
    <div class="scale" aria-hidden="true">
      <span>{{ radii[0] }} km</span><span>{{ radii[radii.length - 1] }} km</span>
    </div>
  `,
  styles: `
    :host { display: grid; }
    /* O trilho inativo padrão quase some sobre o fundo do painel. */
    mat-slider {
      --mat-slider-inactive-track-color: var(--va-sand-line);
      --mat-slider-with-tick-marks-inactive-container-color: var(--va-sand-line-strong);
      --mat-slider-with-tick-marks-active-container-color: #fff;
    }
    .head {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      font: var(--mat-sys-label-large);
      color: var(--mat-sys-on-surface-variant);
    }
    .head strong { color: var(--va-brand-ink); font-size: 1.125rem; font-weight: 700; }
    .scale {
      display: flex;
      justify-content: space-between;
      margin-top: -8px;
      color: var(--mat-sys-on-surface-variant);
      font: var(--mat-sys-body-small);
    }
  `,
})
export class RadiusSlider {
  /** Raio atual (km). */
  readonly value = input.required<number>();
  readonly valueChange = output<number>();

  protected readonly radii = SEARCH_RADII;
  protected readonly index = computed(() => Math.max(0, SEARCH_RADII.indexOf(this.value() as (typeof SEARCH_RADII)[number])));
  /** Valor exibido durante o arraste; volta ao raio da busca quando ele muda. */
  protected readonly preview = linkedSignal<number>(() => this.value());
  /** Texto do valor para leitores de tela (aria-valuetext). */
  protected readonly label = (index: number): string => `${SEARCH_RADII[index] ?? ''} km`;

  protected onInput(event: Event): void {
    this.preview.set(radiusAt(event));
  }

  protected onChange(event: Event): void {
    const radius = radiusAt(event);
    this.preview.set(radius);
    if (radius !== this.value()) {
      this.valueChange.emit(radius);
    }
  }
}

/** Raio (km) correspondente à posição do slider no evento. */
function radiusAt(event: Event): number {
  const index = Math.round(Number((event.target as HTMLInputElement).value));
  return SEARCH_RADII[Math.min(Math.max(index, 0), SEARCH_RADII.length - 1)];
}
