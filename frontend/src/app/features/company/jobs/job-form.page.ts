import { ChangeDetectionStrategy, Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { Router, RouterLink } from '@angular/router';
import { Observable, finalize, forkJoin, of, switchMap } from 'rxjs';
import { applyServerErrors, parseApiError } from '../../../core/http/api-error';
import { Establishment } from '../../../core/models/company.model';
import { ContractType, ExperienceLevel, JobDetails, JobRequest, JobStatus } from '../../../core/models/job.model';
import { CONTRACT_TYPE_LABELS, EXPERIENCE_LEVEL_GROUPS, options } from '../../../core/models/labels';
import { JobService } from '../../../core/services/job.service';
import { NotificationService } from '../../../core/services/notification.service';
import { JobStatusChip } from '../../../shared/components/job-status-chip/job-status-chip';
import { controlErrorMessage } from '../../../shared/forms/form-errors';
import { CompanyService } from '../company.service';

/** Salário mínimo não pode ser maior que o máximo (mesma regra da API). */
export const salaryRangeValidator: ValidatorFn = (group: AbstractControl): ValidationErrors | null => {
  const min = group.get('salaryMin')?.value as number | null;
  const max = group.get('salaryMax')?.value as number | null;
  return min != null && max != null && min > max ? { salaryRange: true } : null;
};

export function todayIso(): string {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

function addDaysIso(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

type TextField =
  | 'title'
  | 'description'
  | 'responsibilities'
  | 'requirements'
  | 'desirableRequirements'
  | 'workSchedule'
  | 'benefits'
  | 'salaryMin'
  | 'salaryMax'
  | 'applicationDeadline'
  | 'categoryId'
  | 'establishmentId'
  | 'contractType'
  | 'experienceLevel';

@Component({
  selector: 'va-job-form-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressSpinnerModule,
    MatSelectModule,
    JobStatusChip,
  ],
  template: `
    <a class="back-link" routerLink="/empresa/vagas"><mat-icon>arrow_back</mat-icon> Vagas</a>
    <header class="page__header">
      <div>
        <h1>{{ isEdit() ? 'Editar vaga' : 'Nova vaga' }}</h1>
        <p>Todas as vagas do VagaAqui são presenciais, vinculadas a um dos seus estabelecimentos.</p>
      </div>
      @if (job(); as j) {
        <va-job-status-chip [status]="j.status" [expired]="j.isExpired" />
      }
    </header>

    @if (loading()) {
      <div class="state" role="status"><mat-progress-spinner mode="indeterminate" diameter="40" /> Carregando…</div>
    } @else if (establishments().length === 0) {
      <div class="state panel">
        <mat-icon>add_location_alt</mat-icon>
        <h2>Cadastre um estabelecimento primeiro</h2>
        <p>Toda vaga precisa de um endereço físico com localização no mapa, para aparecer na busca por proximidade.</p>
        <a mat-flat-button routerLink="/empresa/estabelecimentos/novo">Cadastrar estabelecimento</a>
      </div>
    } @else {
      @if (job()?.status === 'Closed') {
        <div class="alert alert--warning" role="status">
          <mat-icon>lock</mat-icon><span>Esta vaga está encerrada e não pode mais ser editada.</span>
        </div>
      }
      @if (errorMessage(); as message) {
        <div class="alert alert--error" role="alert"><mat-icon>error</mat-icon><span>{{ message }}</span></div>
      }

      <form [formGroup]="form" (ngSubmit)="save(false)" novalidate>
        <section class="panel">
          <h2><mat-icon>work</mat-icon> Sobre a vaga</h2>
          <p class="panel__hint">Título claro e descrição objetiva ajudam o candidato a se identificar com a oportunidade.</p>
          <div class="form-grid">
            <mat-form-field appearance="outline" class="span-8">
              <mat-label>Título / cargo</mat-label>
              <input matInput formControlName="title" maxlength="150" placeholder="Ex.: Atendente de loja" />
              <mat-error>{{ error('title') }}</mat-error>
            </mat-form-field>
            <mat-form-field appearance="outline" class="span-4">
              <mat-label>Categoria</mat-label>
              <mat-select formControlName="categoryId">
                @for (c of categories(); track c.id) {
                  <mat-option [value]="c.id">{{ c.name }}</mat-option>
                }
              </mat-select>
              <mat-error>{{ error('categoryId') }}</mat-error>
            </mat-form-field>
            <mat-form-field appearance="outline">
              <mat-label>Descrição</mat-label>
              <textarea matInput formControlName="description" rows="4" maxlength="5000"></textarea>
              <mat-error>{{ error('description') }}</mat-error>
            </mat-form-field>
            <mat-form-field appearance="outline">
              <mat-label>Responsabilidades</mat-label>
              <textarea matInput formControlName="responsibilities" rows="4" maxlength="5000"></textarea>
              <mat-error>{{ error('responsibilities') }}</mat-error>
            </mat-form-field>
            <mat-form-field appearance="outline" class="span-6">
              <mat-label>Requisitos</mat-label>
              <textarea matInput formControlName="requirements" rows="4" maxlength="5000"></textarea>
              <mat-error>{{ error('requirements') }}</mat-error>
            </mat-form-field>
            <mat-form-field appearance="outline" class="span-6">
              <mat-label>Requisitos desejáveis (opcional)</mat-label>
              <textarea matInput formControlName="desirableRequirements" rows="4" maxlength="5000"></textarea>
            </mat-form-field>
          </div>
        </section>

        <section class="panel">
          <h2><mat-icon>handshake</mat-icon> Contratação</h2>
          <p class="panel__hint">Informar a faixa salarial aumenta o interesse dos candidatos.</p>
          <div class="form-grid">
            <mat-form-field appearance="outline" class="span-4">
              <mat-label>Tipo de contratação</mat-label>
              <mat-select formControlName="contractType">
                @for (o of contractTypes; track o.value) {
                  <mat-option [value]="o.value">{{ o.label }}</mat-option>
                }
              </mat-select>
              <mat-error>{{ error('contractType') }}</mat-error>
            </mat-form-field>
            <mat-form-field appearance="outline" class="span-4">
              <mat-label>Nível</mat-label>
              <mat-select formControlName="experienceLevel">
                @for (group of experienceLevelGroups; track group.label) {
                  <mat-optgroup [label]="group.label">
                    @for (o of group.options; track o.value) {
                      <mat-option [value]="o.value">{{ o.label }}</mat-option>
                    }
                  </mat-optgroup>
                }
              </mat-select>
              <mat-error>{{ error('experienceLevel') }}</mat-error>
            </mat-form-field>
            <mat-form-field appearance="outline" class="span-4">
              <mat-label>Jornada</mat-label>
              <input matInput formControlName="workSchedule" maxlength="150" placeholder="Ex.: 44h semanais, escala 6x1" />
              <mat-error>{{ error('workSchedule') }}</mat-error>
            </mat-form-field>
            <mat-form-field appearance="outline" class="span-4">
              <mat-label>Salário mínimo (opcional)</mat-label>
              <span matTextPrefix>R$&nbsp;</span>
              <input matInput type="number" formControlName="salaryMin" min="0" step="50" />
              <mat-error>{{ error('salaryMin') }}</mat-error>
            </mat-form-field>
            <mat-form-field appearance="outline" class="span-4">
              <mat-label>Salário máximo (opcional)</mat-label>
              <span matTextPrefix>R$&nbsp;</span>
              <input matInput type="number" formControlName="salaryMax" min="0" step="50" />
              <mat-error>{{ error('salaryMax') }}</mat-error>
            </mat-form-field>
            <mat-form-field appearance="outline" class="span-4">
              <mat-label>Candidaturas até</mat-label>
              <input matInput type="date" formControlName="applicationDeadline" [min]="minDeadline" />
              <mat-error>{{ error('applicationDeadline') }}</mat-error>
            </mat-form-field>
            @if (form.hasError('salaryRange') && (form.controls.salaryMax.touched || form.controls.salaryMin.touched)) {
              <p class="field-error" role="alert">O salário mínimo não pode ser maior que o máximo.</p>
            }
            <mat-form-field appearance="outline">
              <mat-label>Benefícios (opcional)</mat-label>
              <textarea matInput formControlName="benefits" rows="2" maxlength="3000"></textarea>
            </mat-form-field>
          </div>
        </section>

        <section class="panel">
          <h2><mat-icon>location_on</mat-icon> Local de trabalho</h2>
          <p class="panel__hint">A vaga aparece no mapa na localização deste estabelecimento.</p>
          <mat-form-field appearance="outline">
            <mat-label>Estabelecimento</mat-label>
            <mat-select formControlName="establishmentId">
              @for (e of establishments(); track e.id) {
                <mat-option [value]="e.id">{{ e.name }} — {{ e.neighborhood }}, {{ e.city }}</mat-option>
              }
            </mat-select>
            <mat-error>{{ error('establishmentId') }}</mat-error>
          </mat-form-field>
        </section>

        @if (job()?.status !== 'Closed') {
          <div class="form-actions">
            <a mat-button routerLink="/empresa/vagas">Cancelar</a>
            @if (canPublishOnSave()) {
              <button mat-stroked-button type="submit" [disabled]="saving()">Salvar rascunho</button>
              <button mat-flat-button type="button" (click)="save(true)" [disabled]="saving()">
                @if (saving()) {
                  <mat-progress-spinner mode="indeterminate" diameter="18" />
                }
                Salvar e publicar
              </button>
            } @else {
              <button mat-flat-button type="submit" [disabled]="saving()">
                @if (saving()) {
                  <mat-progress-spinner mode="indeterminate" diameter="18" />
                }
                Salvar alterações
              </button>
            }
          </div>
        }
      </form>
    }
  `,
  styleUrl: '../../../shared/styles/page.scss',
  styles: `
    .field-error { grid-column: span 12; margin: -12px 0 12px; color: var(--mat-sys-error); font: var(--mat-sys-body-small); }
  `,
})
export class JobFormPage implements OnInit {
  private readonly jobs = inject(JobService);
  private readonly companies = inject(CompanyService);
  private readonly router = inject(Router);
  private readonly notifications = inject(NotificationService);

  readonly id = input<string>();

  protected readonly contractTypes = options(CONTRACT_TYPE_LABELS);
  protected readonly experienceLevelGroups = EXPERIENCE_LEVEL_GROUPS;
  protected readonly minDeadline = todayIso();
  protected readonly categories = toSignal(this.jobs.getCategories(), { initialValue: [] });

  protected readonly form = inject(NonNullableFormBuilder).group(
    {
      title: ['', [Validators.required, Validators.maxLength(150)]],
      categoryId: [null as number | null, Validators.required],
      description: ['', [Validators.required, Validators.maxLength(5000)]],
      responsibilities: ['', [Validators.required, Validators.maxLength(5000)]],
      requirements: ['', [Validators.required, Validators.maxLength(5000)]],
      desirableRequirements: ['', Validators.maxLength(5000)],
      contractType: [null as ContractType | null, Validators.required],
      experienceLevel: [null as ExperienceLevel | null, Validators.required],
      workSchedule: ['', [Validators.required, Validators.maxLength(150)]],
      salaryMin: [null as number | null, Validators.min(0)],
      salaryMax: [null as number | null, Validators.min(0)],
      applicationDeadline: [addDaysIso(30), Validators.required],
      benefits: ['', Validators.maxLength(3000)],
      establishmentId: [null as number | null, Validators.required],
    },
    { validators: salaryRangeValidator },
  );

  protected readonly job = signal<JobDetails | null>(null);
  protected readonly establishments = signal<Establishment[]>([]);
  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly errorMessage = signal<string | null>(null);

  protected readonly isEdit = computed(() => !!Number(this.id()));
  /** Novas vagas e rascunhos oferecem "Salvar e publicar". */
  protected readonly canPublishOnSave = computed(() => !this.job() || this.job()!.status === 'Draft');

  ngOnInit(): void {
    const id = Number(this.id());
    forkJoin({
      establishments: this.companies.getEstablishments(),
      job: id ? this.jobs.get(id) : of(null),
    })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: ({ establishments, job }) => {
          this.establishments.set(establishments);
          if (establishments.length === 1 && !job) {
            this.form.controls.establishmentId.setValue(establishments[0].id);
          }
          if (job) {
            this.job.set(job);
            this.form.patchValue({
              ...job,
              categoryId: job.category.id,
              establishmentId: job.establishment.id,
              desirableRequirements: job.desirableRequirements ?? '',
              benefits: job.benefits ?? '',
            });
            if (job.status === 'Closed') {
              this.form.disable();
            }
          }
        },
        error: (error: unknown) => this.errorMessage.set(parseApiError(error, 'Não foi possível carregar a vaga.').message),
      });
  }

  protected error(field: TextField): string | null {
    return controlErrorMessage(this.form.controls[field]);
  }

  protected save(publish: boolean): void {
    if (this.form.invalid || this.saving()) {
      this.form.markAllAsTouched();
      this.errorMessage.set('Revise os campos destacados.');
      return;
    }

    const value = this.form.getRawValue();
    const request: JobRequest = {
      ...value,
      title: value.title.trim(),
      desirableRequirements: value.desirableRequirements.trim() || null,
      benefits: value.benefits.trim() || null,
      categoryId: value.categoryId!,
      establishmentId: value.establishmentId!,
      contractType: value.contractType!,
      experienceLevel: value.experienceLevel!,
    };

    const current = this.job();
    const saved$: Observable<JobDetails> = current ? this.jobs.update(current.id, request) : this.jobs.create(request);
    const publish$ = (job: JobDetails): Observable<JobDetails> =>
      publish && job.status !== ('Published' satisfies JobStatus) ? this.jobs.changeStatus(job.id, 'Published') : of(job);

    this.saving.set(true);
    this.errorMessage.set(null);
    saved$
      .pipe(
        switchMap((job) => {
          this.job.set(job); // se a publicação falhar, a edição seguinte atualiza (não duplica)
          return publish$(job);
        }),
        finalize(() => this.saving.set(false)),
      )
      .subscribe({
        next: (job) => {
          this.notifications.success(
            job.status === 'Published' && publish ? 'Vaga publicada! Ela já aparece na busca.' : 'Vaga salva.',
          );
          void this.router.navigateByUrl('/empresa/vagas');
        },
        error: (error: unknown) => {
          const apiError = parseApiError(error);
          const unmatched = applyServerErrors(this.form, apiError.fieldErrors);
          this.errorMessage.set(unmatched.length ? unmatched.join(' ') : apiError.message);
        },
      });
  }
}
