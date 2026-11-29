import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatIconModule } from '@angular/material/icon';
import { startWith } from 'rxjs';
import { ApiConnectionState } from '../../../core/models/health.model';
import { HealthService } from '../../../core/services/health.service';

const LABELS: Record<ApiConnectionState, string> = {
  checking: 'Verificando API…',
  online: 'API e banco de dados conectados',
  degraded: 'API no ar, banco de dados indisponível',
  offline: 'API indisponível',
};

const ICONS: Record<ApiConnectionState, string> = {
  checking: 'progress_activity',
  online: 'check_circle',
  degraded: 'warning',
  offline: 'error',
};

/** Indicador de conectividade com a API, exibido apenas em desenvolvimento. */
@Component({
  selector: 'va-api-status',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule],
  template: `
    <span class="api-status" [attr.data-state]="state()" role="status">
      <mat-icon inline>{{ icon() }}</mat-icon>
      {{ label() }}
    </span>
  `,
  styles: `
    .api-status {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 4px 10px;
      border-radius: 999px;
      font: var(--mat-sys-label-medium);
      background: var(--mat-sys-surface-container-high);
      color: var(--mat-sys-on-surface-variant);
    }
    [data-state='online'] { color: var(--va-success); }
    [data-state='degraded'] { color: var(--va-warning); }
    [data-state='offline'] { color: var(--mat-sys-error); }
  `,
})
export class ApiStatus {
  readonly state = toSignal(inject(HealthService).check().pipe(startWith('checking' as const)), {
    requireSync: true,
  });
  readonly label = computed(() => LABELS[this.state()]);
  readonly icon = computed(() => ICONS[this.state()]);
}
