import { ChangeDetectionStrategy, Component, ElementRef, afterRenderEffect, computed, inject, input, output } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTooltipModule } from '@angular/material/tooltip';
import { RouterLink } from '@angular/router';
import { JobService } from '../../../core/services/job.service';
import { JobDetailsView } from '../../jobs/job-details/job-details-view';
import { JobViewState, loadJob } from '../../jobs/job-details/job-details.page';

/**
 * Detalhes da vaga num painel flutuante sobre o mapa, ao lado da lista de resultados.
 * A lista e o mapa continuam visíveis e do mesmo tamanho.
 */
@Component({
  selector: 'va-job-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, MatButtonModule, MatIconModule, MatProgressSpinnerModule, MatTooltipModule, JobDetailsView],
  host: {
    role: 'dialog',
    'aria-modal': 'false',
    '[attr.aria-labelledby]': '"job-panel-title"',
    '(keydown.escape)': 'closed.emit()',
  },
  template: `
    <div class="panel-bar">
      <a mat-button [routerLink]="['/vagas', jobId()]" class="panel-bar__open">
        <mat-icon>open_in_full</mat-icon> Abrir página da vaga
      </a>
      <button mat-icon-button type="button" class="panel-bar__close" (click)="closed.emit()" aria-label="Fechar detalhes da vaga" matTooltip="Fechar (Esc)">
        <mat-icon>close</mat-icon>
      </button>
    </div>
    <div class="panel-body" tabindex="-1">
      @switch (state().status) {
        @case ('loading') {
          <div class="panel-state" role="status"><mat-progress-spinner mode="indeterminate" diameter="32" /> Carregando vaga…</div>
        }
        @case ('error') {
          <div class="panel-state" role="alert">
            <mat-icon>work_off</mat-icon>
            <p>{{ errorMessage() }}</p>
          </div>
        }
        @case ('ready') {
          @if (job(); as j) {
            <va-job-details-view [job]="j" [compact]="true" headingId="job-panel-title" />
          }
        }
      }
    </div>
  `,
  styles: `
    /*
     * Flutua sobre o mapa, encostado na lista: lista e mapa não mudam de tamanho.
     * Começa abaixo da cápsula do header (--va-map-top-inset), sem cobri-la.
     */
    :host {
      position: absolute;
      top: var(--va-map-top-inset, 12px);
      bottom: 12px;
      left: 12px;
      z-index: 1000; /* acima dos marcadores e popups do Leaflet */
      width: min(440px, calc(100% - 24px));
      display: flex;
      flex-direction: column;
      background: var(--mat-sys-surface);
      border-radius: var(--va-radius-lg);
      box-shadow: 0 12px 32px rgb(16 24 40 / 0.22), 0 2px 6px rgb(16 24 40 / 0.12);
      overflow: hidden;
    }
    .panel-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 6px 6px 6px 8px;
      border-bottom: 1px solid var(--mat-sys-outline-variant);
      background: var(--mat-sys-surface-container-low);
    }
    .panel-body {
      flex: 1;
      overflow-y: auto;
      padding: 20px;
      outline: none;
    }
    .panel-state {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 10px;
      padding: 48px 12px;
      text-align: center;
      color: var(--mat-sys-on-surface-variant);
    }
    /*
     * No celular, ocupa a tela inteira (lista e mapa ficam por trás). A cápsula do header (z-index 1100)
     * continua por cima, e o conteúdo do painel começa abaixo dela.
     */
    @media (max-width: 860px) {
      :host {
        position: fixed;
        top: 0;
        right: 0;
        bottom: 0;
        left: 0;
        z-index: 1050;
        width: auto;
        padding-top: var(--va-capsule-space);
        border-radius: 0;
        box-shadow: none;
      }
    }
  `,
})
export class JobPanel {
  private readonly jobs = inject(JobService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly jobId = input.required<number>();
  readonly closed = output<void>();

  protected readonly state = toSignal(loadJob(this.jobs, toObservable(this.jobId)), {
    initialValue: { status: 'loading' } as JobViewState,
  });
  protected readonly job = computed(() => {
    const s = this.state();
    return s.status === 'ready' ? s.job : null;
  });
  protected readonly errorMessage = computed(() => {
    const s = this.state();
    return s.status === 'error' ? s.message : '';
  });

  constructor() {
    // Ao trocar de vaga, volta ao topo e leva o foco ao painel (teclado e leitores de tela).
    afterRenderEffect(() => {
      this.jobId();
      const body = this.host.nativeElement.querySelector<HTMLElement>('.panel-body');
      body?.scrollTo({ top: 0 });
      body?.focus({ preventScroll: true });
    });
  }
}
