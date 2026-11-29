import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { ApplicationStatus } from '../../../core/models/application.model';
import { APPLICATION_STATUS_LABELS } from '../../../core/models/labels';

/** Selo do andamento da candidatura. */
@Component({
  selector: 'va-application-status-chip',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span class="chip" [attr.data-status]="status()">{{ label() }}</span>`,
  styles: `
    .chip {
      display: inline-flex; align-items: center; padding: 2px 10px; border-radius: 999px;
      font: var(--mat-sys-label-medium); font-weight: 700; white-space: nowrap;
    }
    [data-status='Submitted'] { background: #e0ecff; color: #1e3a8a; }
    [data-status='UnderReview'] { background: #fdf0d5; color: #7a4a00; }
    [data-status='InSelection'] { background: #ede4ff; color: #4c1d95; }
    [data-status='Approved'] { background: #dcf3e6; color: #14532d; }
    [data-status='Rejected'] { background: #f3e3e3; color: #7f1d1d; }
    [data-status='Cancelled'] { background: var(--mat-sys-surface-container-high); color: var(--mat-sys-on-surface-variant); }
  `,
})
export class ApplicationStatusChip {
  readonly status = input.required<ApplicationStatus>();
  protected readonly label = computed(() => APPLICATION_STATUS_LABELS[this.status()]);
}
