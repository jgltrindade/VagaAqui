import { COMMA, ENTER } from '@angular/cdk/keycodes';
import { DatePipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import {
  AbstractControl,
  FormArray,
  FormGroup,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatChipInputEvent, MatChipsModule } from '@angular/material/chips';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { finalize } from 'rxjs';
import { applyServerErrors, parseApiError } from '../../../core/http/api-error';
import { CandidateProfile, EducationLevel, UpdateCandidateProfileRequest } from '../../../core/models/candidate.model';
import { BRAZILIAN_STATES, EDUCATION_LEVEL_LABELS, options } from '../../../core/models/labels';
import { NotificationService } from '../../../core/services/notification.service';
import { controlErrorMessage } from '../../../shared/forms/form-errors';
import { CandidateService } from '../candidate.service';

const MAX_RESUME_BYTES = 5 * 1024 * 1024;
export const MAX_SKILLS = 30;

/** Término (se informado) não pode ser anterior ao início. */
export const periodValidator: ValidatorFn = (group: AbstractControl): ValidationErrors | null => {
  const start = group.get('startDate')?.value as string;
  const end = group.get('endDate')?.value as string;
  return start && end && end < start ? { period: true } : null;
};

@Component({
  selector: 'va-candidate-profile-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DatePipe,
    ReactiveFormsModule,
    MatButtonModule,
    MatCheckboxModule,
    MatChipsModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressSpinnerModule,
    MatSelectModule,
  ],
  template: `
    <header class="page__header">
      <div>
        <h1>Meu perfil</h1>
        <p>As empresas veem estas informações quando você se candidata a uma vaga.</p>
      </div>
    </header>

    @if (loading()) {
      <div class="state" role="status"><mat-progress-spinner mode="indeterminate" diameter="40" /> Carregando…</div>
    } @else if (profile(); as p) {
      <section class="panel">
        <h2><mat-icon>description</mat-icon> Currículo</h2>
        <p class="panel__hint">Arquivo PDF com até 5 MB. Ele é enviado junto com suas candidaturas.</p>
        <div class="resume">
          @if (p.resume; as r) {
            <div class="resume__file">
              <mat-icon>picture_as_pdf</mat-icon>
              <div>
                <strong>{{ r.fileName }}</strong>
                <small>{{ formatSize(r.sizeBytes) }} · enviado em {{ r.uploadedAt | date: 'dd/MM/yyyy' }}</small>
              </div>
            </div>
          } @else {
            <p class="resume__empty">Você ainda não enviou um currículo.</p>
          }
          <div class="resume__actions">
            <input #resumeInput type="file" hidden accept="application/pdf,.pdf" (change)="onResumeSelected(resumeInput)" />
            <button mat-stroked-button type="button" (click)="resumeInput.click()" [disabled]="uploading()">
              @if (uploading()) {
                <mat-progress-spinner mode="indeterminate" diameter="18" />
              } @else {
                <mat-icon>upload_file</mat-icon>
              }
              {{ p.resume ? 'Substituir' : 'Enviar currículo' }}
            </button>
            @if (p.resume) {
              <button mat-button type="button" (click)="downloadResume()"><mat-icon>download</mat-icon> Baixar</button>
              <button mat-button type="button" (click)="removeResume()" [disabled]="uploading()"><mat-icon>delete</mat-icon> Remover</button>
            }
          </div>
        </div>
      </section>

      @if (errorMessage(); as message) {
        <div class="alert alert--error" role="alert"><mat-icon>error</mat-icon><span>{{ message }}</span></div>
      }

      <form [formGroup]="form" (ngSubmit)="save()" novalidate>
        <section class="panel">
          <h2><mat-icon>person</mat-icon> Dados pessoais</h2>
          <p class="panel__hint">E-mail da conta: <strong>{{ p.email }}</strong></p>
          <div class="form-grid">
            <mat-form-field appearance="outline" class="span-6">
              <mat-label>Nome completo</mat-label>
              <input matInput formControlName="fullName" autocomplete="name" maxlength="150" />
              <mat-error>{{ error(form.controls.fullName) }}</mat-error>
            </mat-form-field>
            <mat-form-field appearance="outline" class="span-6">
              <mat-label>Telefone / WhatsApp</mat-label>
              <input matInput formControlName="phone" type="tel" autocomplete="tel" maxlength="20" placeholder="(48) 99999-0000" />
              <mat-error>{{ form.controls.phone.hasError('pattern') ? 'Informe um telefone com DDD.' : error(form.controls.phone) }}</mat-error>
            </mat-form-field>
            <mat-form-field appearance="outline" class="span-8">
              <mat-label>Cidade</mat-label>
              <input matInput formControlName="city" autocomplete="address-level2" maxlength="100" />
            </mat-form-field>
            <mat-form-field appearance="outline" class="span-4">
              <mat-label>Estado</mat-label>
              <mat-select formControlName="state">
                <mat-option value="">—</mat-option>
                @for (uf of states; track uf) {
                  <mat-option [value]="uf">{{ uf }}</mat-option>
                }
              </mat-select>
            </mat-form-field>
            <mat-form-field appearance="outline">
              <mat-label>Resumo profissional</mat-label>
              <textarea matInput formControlName="professionalSummary" rows="4" maxlength="3000"
                placeholder="Conte em poucas linhas sua experiência e o que você procura."></textarea>
              <mat-hint align="end">{{ form.controls.professionalSummary.value.length }}/3000</mat-hint>
            </mat-form-field>
          </div>
        </section>

        <section class="panel">
          <h2><mat-icon>work_history</mat-icon> Experiências profissionais</h2>
          <p class="panel__hint">Comece pela mais recente. Deixe o término em branco se é seu emprego atual.</p>
          <div formArrayName="experiences" class="items">
            @for (group of experiences.controls; track group; let i = $index) {
              <fieldset class="item" [formGroupName]="i">
                <legend>Experiência {{ i + 1 }}</legend>
                <div class="form-grid">
                  <mat-form-field appearance="outline" class="span-6">
                    <mat-label>Empresa</mat-label>
                    <input matInput formControlName="companyName" maxlength="150" />
                    <mat-error>{{ error(group.controls['companyName']) }}</mat-error>
                  </mat-form-field>
                  <mat-form-field appearance="outline" class="span-6">
                    <mat-label>Cargo</mat-label>
                    <input matInput formControlName="position" maxlength="150" />
                    <mat-error>{{ error(group.controls['position']) }}</mat-error>
                  </mat-form-field>
                  <mat-form-field appearance="outline" class="span-6">
                    <mat-label>Início</mat-label>
                    <input matInput type="date" formControlName="startDate" [max]="today" />
                    <mat-error>{{ error(group.controls['startDate']) }}</mat-error>
                  </mat-form-field>
                  <mat-form-field appearance="outline" class="span-6">
                    <mat-label>Término</mat-label>
                    <input matInput type="date" formControlName="endDate" />
                    <mat-hint>Em branco se for o emprego atual</mat-hint>
                    <mat-error>{{ error(group.controls['endDate']) }}</mat-error>
                  </mat-form-field>
                  @if (group.hasError('period')) {
                    <p class="field-error" role="alert">O término deve ser posterior ao início.</p>
                  }
                  <mat-form-field appearance="outline">
                    <mat-label>Atividades (opcional)</mat-label>
                    <textarea matInput formControlName="description" rows="2" maxlength="2000"></textarea>
                  </mat-form-field>
                </div>
                <button mat-button type="button" class="remove" (click)="experiences.removeAt(i)">
                  <mat-icon>delete</mat-icon> Remover experiência
                </button>
              </fieldset>
            }
          </div>
          @if (experiences.length < 20) {
            <button mat-stroked-button type="button" (click)="addExperience()"><mat-icon>add</mat-icon> Adicionar experiência</button>
          }
        </section>

        <section class="panel">
          <h2><mat-icon>school</mat-icon> Formação</h2>
          <p class="panel__hint">Inclua cursos em andamento, deixando a conclusão em branco.</p>
          <div formArrayName="educations" class="items">
            @for (group of educations.controls; track group; let i = $index) {
              <fieldset class="item" [formGroupName]="i">
                <legend>Formação {{ i + 1 }}</legend>
                <div class="form-grid">
                  <mat-form-field appearance="outline" class="span-6">
                    <mat-label>Instituição</mat-label>
                    <input matInput formControlName="institution" maxlength="150" />
                    <mat-error>{{ error(group.controls['institution']) }}</mat-error>
                  </mat-form-field>
                  <mat-form-field appearance="outline" class="span-6">
                    <mat-label>Curso</mat-label>
                    <input matInput formControlName="course" maxlength="150" />
                    <mat-error>{{ error(group.controls['course']) }}</mat-error>
                  </mat-form-field>
                  <mat-form-field appearance="outline" class="span-4">
                    <mat-label>Nível</mat-label>
                    <mat-select formControlName="level">
                      @for (o of educationLevels; track o.value) {
                        <mat-option [value]="o.value">{{ o.label }}</mat-option>
                      }
                    </mat-select>
                    <mat-error>{{ error(group.controls['level']) }}</mat-error>
                  </mat-form-field>
                  <mat-form-field appearance="outline" class="span-4">
                    <mat-label>Início</mat-label>
                    <input matInput type="date" formControlName="startDate" />
                    <mat-error>{{ error(group.controls['startDate']) }}</mat-error>
                  </mat-form-field>
                  <mat-form-field appearance="outline" class="span-4">
                    <mat-label>Conclusão</mat-label>
                    <input matInput type="date" formControlName="endDate" />
                    <mat-error>{{ error(group.controls['endDate']) }}</mat-error>
                  </mat-form-field>
                  @if (group.hasError('period')) {
                    <p class="field-error" role="alert">A conclusão deve ser posterior ao início.</p>
                  }
                </div>
                <button mat-button type="button" class="remove" (click)="educations.removeAt(i)">
                  <mat-icon>delete</mat-icon> Remover formação
                </button>
              </fieldset>
            }
          </div>
          @if (educations.length < 10) {
            <button mat-stroked-button type="button" (click)="addEducation()"><mat-icon>add</mat-icon> Adicionar formação</button>
          }
        </section>

        <section class="panel">
          <h2><mat-icon>psychology</mat-icon> Habilidades</h2>
          <p class="panel__hint">Digite e pressione Enter. Ex.: atendimento ao cliente, Excel, empilhadeira.</p>
          <mat-form-field appearance="outline">
            <mat-label>Habilidades</mat-label>
            <mat-chip-grid #chipGrid aria-label="Habilidades">
              @for (skill of skills(); track skill) {
                <mat-chip-row (removed)="removeSkill(skill)">
                  {{ skill }}
                  <button matChipRemove type="button" [attr.aria-label]="'Remover ' + skill"><mat-icon>cancel</mat-icon></button>
                </mat-chip-row>
              }
              <input
                placeholder="Nova habilidade…"
                maxlength="60"
                [matChipInputFor]="chipGrid"
                [matChipInputSeparatorKeyCodes]="separators"
                (matChipInputTokenEnd)="addSkill($event)"
                [disabled]="skills().length >= maxSkills"
              />
            </mat-chip-grid>
            <mat-hint align="end">{{ skills().length }}/{{ maxSkills }}</mat-hint>
          </mat-form-field>
        </section>

        <div class="form-actions">
          <button mat-flat-button type="submit" [disabled]="saving()">
            @if (saving()) {
              <mat-progress-spinner mode="indeterminate" diameter="18" />
            }
            Salvar perfil
          </button>
        </div>
      </form>
    }
  `,
  styleUrl: '../../../shared/styles/page.scss',
  styles: `
    .resume { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 16px; }
    .resume__file { display: flex; align-items: center; gap: 12px; }
    .resume__file mat-icon { color: var(--mat-sys-error); width: 36px; height: 36px; font-size: 36px; }
    .resume__file div { display: grid; }
    .resume__file small, .resume__empty { color: var(--mat-sys-on-surface-variant); margin: 0; }
    .resume__actions { display: flex; flex-wrap: wrap; gap: 8px; }
    .resume__actions mat-progress-spinner { display: inline-block; margin-right: 6px; }
    .items { display: grid; gap: 16px; margin-bottom: 16px; }
    .item { margin: 0; padding: 16px 16px 8px; border: 1px solid var(--mat-sys-outline-variant); border-radius: var(--va-radius-md); }
    .item legend { padding: 0 6px; font: var(--mat-sys-label-large); color: var(--mat-sys-on-surface-variant); }
    .remove { color: var(--mat-sys-error); margin-bottom: 8px; }
    .field-error { grid-column: span 12; margin: -12px 0 12px; color: var(--mat-sys-error); font: var(--mat-sys-body-small); }
  `,
})
export class CandidateProfilePage {
  private readonly candidates = inject(CandidateService);
  private readonly notifications = inject(NotificationService);
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly decimal = new DecimalPipe('pt-BR');

  protected readonly states = BRAZILIAN_STATES;
  protected readonly educationLevels = options(EDUCATION_LEVEL_LABELS);
  protected readonly separators = [ENTER, COMMA] as const;
  protected readonly maxSkills = MAX_SKILLS;
  protected readonly today = new Date().toISOString().slice(0, 10);

  protected readonly form = this.fb.group({
    fullName: ['', [Validators.required, Validators.maxLength(150)]],
    phone: ['', Validators.pattern(/^[\d\s()+-]{10,20}$/)],
    city: ['', Validators.maxLength(100)],
    state: [''],
    professionalSummary: ['', Validators.maxLength(3000)],
    experiences: this.fb.array<FormGroup>([]),
    educations: this.fb.array<FormGroup>([]),
  });

  protected readonly skills = signal<string[]>([]);
  protected readonly profile = signal<CandidateProfile | null>(null);
  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly uploading = signal(false);
  protected readonly errorMessage = signal<string | null>(null);

  constructor() {
    this.candidates
      .getMyProfile()
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (profile) => this.setProfile(profile),
        error: (error: unknown) => this.errorMessage.set(parseApiError(error).message),
      });
  }

  protected get experiences(): FormArray<FormGroup> {
    return this.form.controls.experiences;
  }

  protected get educations(): FormArray<FormGroup> {
    return this.form.controls.educations;
  }

  protected formatSize(bytes: number): string {
    if (bytes < 1024) {
      return `${bytes} bytes`;
    }
    return bytes < 1024 * 1024
      ? `${this.decimal.transform(bytes / 1024, '1.0-0')} KB`
      : `${this.decimal.transform(bytes / (1024 * 1024), '1.1-1')} MB`;
  }

  protected error(control: AbstractControl | null | undefined): string | null {
    return controlErrorMessage(control ?? null);
  }

  protected addExperience(value?: Partial<Record<string, string | null>>): void {
    this.experiences.push(
      this.fb.group(
        {
          companyName: [value?.['companyName'] ?? '', [Validators.required, Validators.maxLength(150)]],
          position: [value?.['position'] ?? '', [Validators.required, Validators.maxLength(150)]],
          startDate: [value?.['startDate'] ?? '', Validators.required],
          endDate: [value?.['endDate'] ?? ''],
          description: [value?.['description'] ?? '', Validators.maxLength(2000)],
        },
        { validators: periodValidator },
      ),
    );
  }

  protected addEducation(value?: Partial<Record<string, string | null>>): void {
    this.educations.push(
      this.fb.group(
        {
          institution: [value?.['institution'] ?? '', [Validators.required, Validators.maxLength(150)]],
          course: [value?.['course'] ?? '', [Validators.required, Validators.maxLength(150)]],
          level: [(value?.['level'] as EducationLevel | undefined) ?? ('' as EducationLevel | ''), Validators.required],
          startDate: [value?.['startDate'] ?? '', Validators.required],
          endDate: [value?.['endDate'] ?? ''],
        },
        { validators: periodValidator },
      ),
    );
  }

  protected addSkill(event: MatChipInputEvent): void {
    const value = event.value.trim();
    const exists = this.skills().some((s) => s.toLocaleLowerCase('pt-BR') === value.toLocaleLowerCase('pt-BR'));
    if (value && !exists && this.skills().length < MAX_SKILLS) {
      this.skills.update((list) => [...list, value]);
      this.form.markAsDirty();
    }
    event.chipInput.clear();
  }

  protected removeSkill(skill: string): void {
    this.skills.update((list) => list.filter((s) => s !== skill));
    this.form.markAsDirty();
  }

  protected save(): void {
    if (this.form.invalid || this.saving()) {
      this.form.markAllAsTouched();
      this.errorMessage.set('Revise os campos destacados.');
      return;
    }

    const v = this.form.getRawValue();
    const request: UpdateCandidateProfileRequest = {
      fullName: v.fullName.trim(),
      phone: v.phone.trim() || null,
      city: v.city.trim() || null,
      state: v.state || null,
      professionalSummary: v.professionalSummary.trim() || null,
      experiences: v.experiences.map((e) => ({
        companyName: String(e['companyName']).trim(),
        position: String(e['position']).trim(),
        startDate: e['startDate'],
        endDate: e['endDate'] || null,
        description: String(e['description'] ?? '').trim() || null,
      })),
      educations: v.educations.map((e) => ({
        institution: String(e['institution']).trim(),
        course: String(e['course']).trim(),
        level: e['level'],
        startDate: e['startDate'],
        endDate: e['endDate'] || null,
      })),
      skills: this.skills(),
    };

    this.saving.set(true);
    this.errorMessage.set(null);
    this.candidates
      .updateMyProfile(request)
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: (profile) => {
          this.setProfile(profile);
          this.notifications.success('Perfil salvo.');
        },
        error: (error: unknown) => {
          const apiError = parseApiError(error);
          const unmatched = applyServerErrors(this.form, apiError.fieldErrors);
          this.errorMessage.set(unmatched.length ? unmatched.join(' ') : apiError.message);
        },
      });
  }

  protected onResumeSelected(input: HTMLInputElement): void {
    const file = input.files?.[0];
    input.value = '';
    if (!file) {
      return;
    }
    if (!file.name.toLowerCase().endsWith('.pdf') || file.size > MAX_RESUME_BYTES) {
      this.notifications.error('Envie um arquivo PDF com até 5 MB.');
      return;
    }
    this.uploading.set(true);
    this.candidates
      .uploadResume(file)
      .pipe(finalize(() => this.uploading.set(false)))
      .subscribe({
        next: (resume) => {
          this.profile.update((p) => (p ? { ...p, resume } : p));
          this.notifications.success('Currículo enviado.');
        },
        error: (error: unknown) => this.notifications.error(parseApiError(error).message),
      });
  }

  protected downloadResume(): void {
    const fileName = this.profile()?.resume?.fileName ?? 'curriculo.pdf';
    this.candidates.downloadResume().subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = fileName;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      },
      error: (error: unknown) => this.notifications.error(parseApiError(error, 'Não foi possível baixar o currículo.').message),
    });
  }

  protected removeResume(): void {
    this.uploading.set(true);
    this.candidates
      .removeResume()
      .pipe(finalize(() => this.uploading.set(false)))
      .subscribe({
        next: () => {
          this.profile.update((p) => (p ? { ...p, resume: null } : p));
          this.notifications.success('Currículo removido.');
        },
        error: (error: unknown) => this.notifications.error(parseApiError(error).message),
      });
  }

  private setProfile(profile: CandidateProfile): void {
    this.profile.set(profile);
    this.form.patchValue({
      fullName: profile.fullName,
      phone: profile.phone ?? '',
      city: profile.city ?? '',
      state: profile.state ?? '',
      professionalSummary: profile.professionalSummary ?? '',
    });
    this.experiences.clear();
    profile.experiences.forEach((e) => this.addExperience({ ...e }));
    this.educations.clear();
    profile.educations.forEach((e) => this.addEducation({ ...e }));
    this.skills.set([...profile.skills]);
    this.form.markAsPristine();
  }
}
