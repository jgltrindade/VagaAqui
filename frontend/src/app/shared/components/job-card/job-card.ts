import { Location } from '@angular/common';
import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, input, output } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { CONTRACT_TYPE_LABELS, EXPERIENCE_LEVEL_LABELS } from '../../../core/models/labels';
import { JobSummary } from '../../../core/models/search.model';
import { DistancePipe, RelativeDatePipe, SalaryPipe } from '../../pipes/format.pipes';

/** Card de vaga das listagens. Na busca por mapa, mostra a distância e sincroniza a seleção com o mapa. */
@Component({
  selector: 'va-job-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, MatIconModule, SalaryPipe, DistancePipe, RelativeDatePipe],
  host: {
    '[class.is-selected]': 'selected()',
    '[attr.data-job-id]': 'job().id',
  },
  template: `
    <!-- O clique no card é um atalho do mouse; pelo teclado, o acesso é o link do título (o Enter dele chega até aqui). -->
    <!-- eslint-disable-next-line @angular-eslint/template/interactive-supports-focus -->
    <article class="card" (click)="jobSelect.emit(job().id)" (keydown.enter)="jobSelect.emit(job().id)">
      <div class="card__top">
        <div class="card__icon" aria-hidden="true"><mat-icon>{{ job().categoryIcon }}</mat-icon></div>
        <div class="card__heading">
          <h3>
            @if (linkMode() === 'panel') {
              <!-- href simples: o RouterLink navegaria mesmo com preventDefault. -->
              <a [href]="jobUrl()" (click)="onTitleClick($event)">{{ job().title }}</a>
            } @else {
              <a [routerLink]="['/vagas', job().id]" (click)="$event.stopPropagation()">{{ job().title }}</a>
            }
          </h3>
          <p class="card__company">{{ job().companyName }}</p>
        </div>
        @if (job().distanceKm !== null) {
          <span class="card__distance" [attr.aria-label]="'Distância: ' + (job().distanceKm | distance)">
            <mat-icon inline>near_me</mat-icon>{{ job().distanceKm | distance }}
          </span>
        }
      </div>
      <p class="card__location"><mat-icon inline>location_on</mat-icon> {{ job().neighborhood }}, {{ job().city }} - {{ job().state }}</p>
      <ul class="card__tags" aria-label="Detalhes">
        <li>{{ contract() }}</li>
        <li>{{ level() }}</li>
        <li class="card__salary">{{ job().salaryMin | salary: job().salaryMax }}</li>
      </ul>
      <p class="card__date">Publicada {{ job().publishedAt | relativeDate }}</p>
    </article>
  `,
  styles: `
    :host { display: block; }
    .card {
      padding: 16px;
      border: 1px solid #ede3d4;
      border-radius: var(--va-radius-lg);
      background: #fff;
      box-shadow: var(--va-shadow-md);
      cursor: pointer;
      transition: border-color 0.15s ease, box-shadow 0.15s ease, background-color 0.15s ease;
    }
    .card:hover { border-color: var(--va-sand-line-strong); box-shadow: 0 1px 2px rgb(31 42 46 / 0.05), 0 12px 28px rgb(31 42 46 / 0.09); }
    :host(.is-selected) .card { border-color: var(--va-brand-accent); background: #f3faf8; box-shadow: 0 0 0 1px var(--va-brand-accent), var(--va-shadow-md); }
    .card__top { display: grid; grid-template-columns: auto 1fr auto; gap: 12px; align-items: start; }
    .card__icon {
      display: grid; place-items: center; width: 40px; height: 40px; border-radius: var(--va-radius-sm);
      background: var(--va-sand-chip); color: var(--va-brand-primary);
    }
    h3 { margin: 0; font: var(--mat-sys-title-medium); font-weight: 600; line-height: 1.3; letter-spacing: -0.01em; }
    h3 a { color: var(--va-brand-ink); text-decoration: none; }
    h3 a:hover, h3 a:focus-visible { color: var(--va-brand-primary); text-decoration: underline; }
    .card__company { margin: 2px 0 0; color: var(--mat-sys-on-surface-variant); font: var(--mat-sys-body-medium); }
    .card__distance {
      display: inline-flex; align-items: center; gap: 2px; padding: 4px 10px; border-radius: 999px;
      background: var(--va-brand-primary-soft); color: var(--va-brand-primary-ink);
      font: var(--mat-sys-label-large); font-weight: 700; white-space: nowrap;
    }
    .card__location { display: flex; align-items: center; gap: 4px; margin: 12px 0 8px; color: var(--mat-sys-on-surface-variant); font: var(--mat-sys-body-medium); }
    .card__tags { display: flex; flex-wrap: wrap; gap: 6px; margin: 0; padding: 0; list-style: none; }
    .card__tags li { padding: 3px 10px; border-radius: 999px; background: var(--va-sand-chip); color: var(--va-sand-chip-ink); font: var(--mat-sys-label-medium); font-weight: 600; }
    .card__tags .card__salary { background: var(--va-salary-bg); color: var(--va-salary-ink); }
    .card__date { margin: 10px 0 0; color: var(--mat-sys-on-surface-variant); font: var(--mat-sys-body-small); }
  `,
})
export class JobCard {
  readonly job = input.required<JobSummary>();
  readonly selected = input(false);
  /**
   * `navigate`: o título leva à página da vaga. `panel`: o título emite `jobOpen` (a busca por mapa abre o
   * painel lateral). Ctrl/Cmd/Shift + clique e o botão do meio continuam abrindo a página em nova aba.
   */
  readonly linkMode = input<'navigate' | 'panel'>('navigate');
  readonly jobSelect = output<number>();
  readonly jobOpen = output<number>();

  private readonly location = inject(Location);
  /** Com o caminho-base do site (ex.: /VagaAqui/ no GitHub Pages), para abrir em nova aba. */
  protected readonly jobUrl = computed(() => this.location.prepareExternalUrl(`/vagas/${this.job().id}`));

  protected onTitleClick(event: MouseEvent): void {
    event.stopPropagation();
    const plainClick = event.button === 0 && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey;
    if (plainClick) {
      event.preventDefault();
      this.jobOpen.emit(this.job().id);
    }
  }

  readonly element = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly contract = computed(() => CONTRACT_TYPE_LABELS[this.job().contractType]);
  protected readonly level = computed(() => EXPERIENCE_LEVEL_LABELS[this.job().experienceLevel]);
}
