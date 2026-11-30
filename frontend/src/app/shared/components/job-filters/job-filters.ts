import { ChangeDetectionStrategy, Component, effect, inject, input, output, untracked } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { debounceTime, distinctUntilChanged, map } from 'rxjs';
import { ContractType, ExperienceLevel } from '../../../core/models/job.model';
import { CONTRACT_TYPE_LABELS, EXPERIENCE_LEVEL_GROUPS, options } from '../../../core/models/labels';
import { SearchFilters } from '../../../core/models/search.model';
import { JobService } from '../../../core/services/job.service';

/** Filtros de vaga (categoria, contratação, nível, salário e data). Emite mudanças com debounce. */
@Component({
  selector: 'va-job-filters',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, MatButtonModule, MatFormFieldModule, MatIconModule, MatInputModule, MatSelectModule],
  template: `
    <form [formGroup]="form" class="filters" (ngSubmit)="$event.preventDefault()">
      <mat-form-field appearance="outline" subscriptSizing="dynamic">
        <mat-label>Categoria</mat-label>
        <mat-select formControlName="categoryId">
          <mat-option [value]="null">Todas</mat-option>
          @for (c of categories(); track c.id) {
            <mat-option [value]="c.id">{{ c.name }}</mat-option>
          }
        </mat-select>
      </mat-form-field>
      <mat-form-field appearance="outline" subscriptSizing="dynamic">
        <mat-label>Contratação</mat-label>
        <mat-select formControlName="contractTypes" multiple>
          @for (o of contractTypes; track o.value) {
            <mat-option [value]="o.value">{{ o.label }}</mat-option>
          }
        </mat-select>
      </mat-form-field>
      <mat-form-field appearance="outline" subscriptSizing="dynamic">
        <mat-label>Nível</mat-label>
        <mat-select formControlName="experienceLevels" multiple>
          @for (group of experienceLevelGroups; track group.label) {
            <mat-optgroup [label]="group.label">
              @for (o of group.options; track o.value) {
                <mat-option [value]="o.value">{{ o.label }}</mat-option>
              }
            </mat-optgroup>
          }
        </mat-select>
      </mat-form-field>
      <div class="filters__salary">
        <mat-form-field appearance="outline" subscriptSizing="dynamic">
          <mat-label>Salário de</mat-label>
          <span matTextPrefix>R$&nbsp;</span>
          <input matInput type="number" min="0" step="100" formControlName="salaryFrom" />
        </mat-form-field>
        <mat-form-field appearance="outline" subscriptSizing="dynamic">
          <mat-label>até</mat-label>
          <span matTextPrefix>R$&nbsp;</span>
          <input matInput type="number" min="0" step="100" formControlName="salaryTo" />
        </mat-form-field>
      </div>
      <mat-form-field appearance="outline" subscriptSizing="dynamic">
        <mat-label>Publicação</mat-label>
        <mat-select formControlName="publishedWithinDays">
          <mat-option [value]="null">Qualquer data</mat-option>
          <mat-option [value]="1">Últimas 24 horas</mat-option>
          <mat-option [value]="3">Últimos 3 dias</mat-option>
          <mat-option [value]="7">Última semana</mat-option>
          <mat-option [value]="30">Último mês</mat-option>
        </mat-select>
      </mat-form-field>
      <button mat-button type="button" (click)="clear()" class="filters__clear"><mat-icon>filter_alt_off</mat-icon> Limpar filtros</button>
    </form>
  `,
  styles: `
    .filters { display: grid; gap: 12px; }
    .filters__salary { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
    .filters__clear { justify-self: start; }
    mat-form-field { width: 100%; }
  `,
})
export class JobFilters {
  /** Valores atuais (ex.: vindos da URL). */
  readonly value = input<SearchFilters>({});
  readonly valueChange = output<SearchFilters>();

  protected readonly contractTypes = options(CONTRACT_TYPE_LABELS);
  protected readonly experienceLevelGroups = EXPERIENCE_LEVEL_GROUPS;
  protected readonly categories = toSignal(inject(JobService).getCategories(), { initialValue: [] });

  protected readonly form = inject(NonNullableFormBuilder).group({
    categoryId: [null as number | null],
    contractTypes: [[] as ContractType[]],
    experienceLevels: [[] as ExperienceLevel[]],
    salaryFrom: [null as number | null],
    salaryTo: [null as number | null],
    publishedWithinDays: [null as number | null],
  });

  constructor() {
    // Sincroniza o formulário quando os filtros mudam por fora (URL), sem reemitir.
    effect(() => {
      const v = this.value();
      untracked(() =>
        this.form.reset(
          {
            categoryId: v.categoryId ?? null,
            contractTypes: v.contractTypes ?? [],
            experienceLevels: v.experienceLevels ?? [],
            salaryFrom: v.salaryFrom ?? null,
            salaryTo: v.salaryTo ?? null,
            publishedWithinDays: v.publishedWithinDays ?? null,
          },
          { emitEvent: false },
        ),
      );
    });

    // Debounce: evita uma busca a cada tecla nos campos de salário.
    this.form.valueChanges
      .pipe(
        debounceTime(400),
        map(() => this.form.getRawValue()),
        distinctUntilChanged((a, b) => JSON.stringify(a) === JSON.stringify(b)),
        takeUntilDestroyed(),
      )
      .subscribe((v) =>
        this.valueChange.emit({
          ...v,
          salaryFrom: v.salaryFrom || null,
          salaryTo: v.salaryTo || null,
        }),
      );
  }

  protected clear(): void {
    this.form.reset({ categoryId: null, contractTypes: [], experienceLevels: [], salaryFrom: null, salaryTo: null, publishedWithinDays: null });
  }
}
