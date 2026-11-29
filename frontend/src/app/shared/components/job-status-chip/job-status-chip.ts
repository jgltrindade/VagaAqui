import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { JOB_STATUS_LABELS } from '../../../core/models/labels';
import { JobStatus } from '../../../core/models/job.model';

/** Selo de status da vaga. Vagas publicadas com prazo vencido aparecem como "Prazo encerrado". */
@Component({
  selector: 'va-job-status-chip',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span class="chip" [attr.data-status]="variant()">{{ label() }}</span>`,
  styles: `
    .chip {
      display: inline-flex;
      align-items: center;
      padding: 2px 10px;
      border-radius: 999px;
      font: var(--mat-sys-label-medium);
      font-weight: 600;
      white-space: nowrap;
    }
    [data-status='Published'] { background: #dcf3e6; color: #14532d; }
    [data-status='Draft'] { background: var(--mat-sys-surface-container-high); color: var(--mat-sys-on-surface-variant); }
    [data-status='Paused'] { background: #fdf0d5; color: #7a4a00; }
    [data-status='Closed'], [data-status='Expired'] { background: #f3e3e3; color: #7f1d1d; }
  `,
})
export class JobStatusChip {
  readonly status = input.required<JobStatus>();
  readonly expired = input(false);

  protected readonly variant = computed(() => (this.status() === 'Published' && this.expired() ? 'Expired' : this.status()));
  protected readonly label = computed(() =>
    this.variant() === 'Expired' ? 'Prazo encerrado' : JOB_STATUS_LABELS[this.status()],
  );
}
