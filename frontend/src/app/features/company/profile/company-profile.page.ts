import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { finalize } from 'rxjs';
import { applyServerErrors, parseApiError } from '../../../core/http/api-error';
import { CompanyProfile } from '../../../core/models/company.model';
import { NotificationService } from '../../../core/services/notification.service';
import { controlErrorMessage } from '../../../shared/forms/form-errors';
import { CompanyService } from '../company.service';

const MAX_LOGO_BYTES = 2 * 1024 * 1024;
const LOGO_TYPES = ['image/png', 'image/jpeg', 'image/webp'];

type Field = 'tradeName' | 'legalName' | 'cnpj' | 'phone' | 'website' | 'description';

@Component({
  selector: 'va-company-profile-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, MatButtonModule, MatFormFieldModule, MatIconModule, MatInputModule, MatProgressSpinnerModule],
  template: `
    <header class="page__header">
      <div>
        <h1>Perfil da empresa</h1>
        <p>Essas informações aparecem para os candidatos nas suas vagas.</p>
      </div>
    </header>

    @if (loading()) {
      <div class="state" role="status"><mat-progress-spinner mode="indeterminate" diameter="40" /> Carregando…</div>
    } @else if (profile(); as p) {
      <section class="panel">
        <h2><mat-icon>image</mat-icon> Logotipo</h2>
        <p class="panel__hint">PNG, JPG ou WebP com até 2 MB. Imagens quadradas ficam melhores.</p>
        <div class="logo">
          <div class="logo__preview">
            @if (logoUrl(); as url) {
              <img [src]="url" [alt]="'Logotipo de ' + p.tradeName" />
            } @else {
              <span aria-hidden="true">{{ p.tradeName.charAt(0) }}</span>
            }
          </div>
          <div class="logo__actions">
            <input #fileInput type="file" hidden accept="image/png,image/jpeg,image/webp" (change)="onLogoSelected(fileInput)" />
            <button mat-stroked-button type="button" (click)="fileInput.click()" [disabled]="uploading()">
              @if (uploading()) {
                <mat-progress-spinner mode="indeterminate" diameter="18" />
              } @else {
                <mat-icon>upload</mat-icon>
              }
              {{ p.hasLogo ? 'Trocar logotipo' : 'Enviar logotipo' }}
            </button>
            @if (p.hasLogo) {
              <button mat-button type="button" (click)="removeLogo()" [disabled]="uploading()"><mat-icon>delete</mat-icon> Remover</button>
            }
          </div>
        </div>
      </section>

      @if (errorMessage(); as message) {
        <div class="alert alert--error" role="alert"><mat-icon>error</mat-icon><span>{{ message }}</span></div>
      }

      <form [formGroup]="form" (ngSubmit)="save()" novalidate>
        <section class="panel">
          <h2><mat-icon>domain</mat-icon> Dados da empresa</h2>
          <p class="panel__hint">E-mail da conta: <strong>{{ p.email }}</strong></p>
          <div class="form-grid">
            <mat-form-field appearance="outline" class="span-6">
              <mat-label>Nome fantasia</mat-label>
              <input matInput formControlName="tradeName" maxlength="150" />
              <mat-error>{{ error('tradeName') }}</mat-error>
            </mat-form-field>
            <mat-form-field appearance="outline" class="span-6">
              <mat-label>Razão social</mat-label>
              <input matInput formControlName="legalName" maxlength="150" />
              <mat-error>{{ error('legalName') }}</mat-error>
            </mat-form-field>
            <mat-form-field appearance="outline" class="span-4">
              <mat-label>CNPJ (opcional)</mat-label>
              <input matInput formControlName="cnpj" inputmode="numeric" maxlength="18" placeholder="00.000.000/0000-00" />
              <mat-error>{{ error('cnpj') }}</mat-error>
            </mat-form-field>
            <mat-form-field appearance="outline" class="span-4">
              <mat-label>Telefone</mat-label>
              <input matInput formControlName="phone" type="tel" maxlength="20" placeholder="(48) 3333-0000" />
              <mat-error>{{ error('phone') }}</mat-error>
            </mat-form-field>
            <mat-form-field appearance="outline" class="span-4">
              <mat-label>Site</mat-label>
              <input matInput formControlName="website" type="url" maxlength="255" placeholder="https://" />
              <mat-error>{{ error('website') }}</mat-error>
            </mat-form-field>
            <mat-form-field appearance="outline">
              <mat-label>Sobre a empresa</mat-label>
              <textarea matInput formControlName="description" rows="5" maxlength="3000"></textarea>
              <mat-hint align="end">{{ form.controls.description.value.length }}/3000</mat-hint>
              <mat-error>{{ error('description') }}</mat-error>
            </mat-form-field>
          </div>
        </section>
        <div class="form-actions">
          <button mat-flat-button type="submit" [disabled]="saving()">
            @if (saving()) {
              <mat-progress-spinner mode="indeterminate" diameter="18" />
            }
            Salvar dados
          </button>
        </div>
      </form>
    }
  `,
  styleUrl: '../../../shared/styles/page.scss',
  styles: `
    .logo { display: flex; flex-wrap: wrap; align-items: center; gap: 20px; }
    .logo__preview {
      display: grid; place-items: center; width: 96px; height: 96px; overflow: hidden;
      border-radius: var(--va-radius-md); border: 1px solid var(--mat-sys-outline-variant);
      background: var(--va-brand-primary-soft); color: var(--va-brand-primary); font-size: 2.5rem; font-weight: 800;
    }
    .logo__preview img { width: 100%; height: 100%; object-fit: contain; background: #fff; }
    .logo__actions { display: flex; flex-wrap: wrap; gap: 8px; }
    .logo__actions mat-progress-spinner { display: inline-block; margin-right: 6px; }
  `,
})
export class CompanyProfilePage {
  private readonly companies = inject(CompanyService);
  private readonly notifications = inject(NotificationService);

  protected readonly form = inject(NonNullableFormBuilder).group({
    tradeName: ['', [Validators.required, Validators.maxLength(150)]],
    legalName: ['', [Validators.required, Validators.maxLength(150)]],
    cnpj: ['', Validators.pattern(/^\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}$/)],
    phone: ['', Validators.pattern(/^[\d\s()+-]{10,20}$/)],
    website: ['', Validators.pattern(/^https?:\/\/\S+$/i)],
    description: ['', Validators.maxLength(3000)],
  });

  protected readonly profile = signal<CompanyProfile | null>(null);
  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly uploading = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly logoUrl = computed(() => {
    const p = this.profile();
    return p?.hasLogo ? this.companies.logoUrl(p.id, p.updatedAt) : null;
  });

  constructor() {
    this.companies
      .getMyProfile()
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (profile) => this.setProfile(profile),
        error: (error: unknown) => this.errorMessage.set(parseApiError(error).message),
      });
  }

  protected error(field: Field): string | null {
    const control = this.form.controls[field];
    if (control.hasError('pattern')) {
      const messages: Partial<Record<Field, string>> = {
        cnpj: 'Informe os 14 dígitos do CNPJ.',
        phone: 'Informe um telefone com DDD.',
        website: 'Informe o endereço completo, começando com https://.',
      };
      return messages[field] ?? 'Valor inválido.';
    }
    return controlErrorMessage(control);
  }

  protected save(): void {
    if (this.form.invalid || this.saving()) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    this.saving.set(true);
    this.errorMessage.set(null);
    this.companies
      .updateMyProfile({
        tradeName: v.tradeName.trim(),
        legalName: v.legalName.trim(),
        cnpj: v.cnpj.trim() || null,
        phone: v.phone.trim() || null,
        website: v.website.trim() || null,
        description: v.description.trim() || null,
      })
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: (profile) => {
          this.setProfile(profile);
          this.notifications.success('Dados da empresa salvos.');
        },
        error: (error: unknown) => {
          const apiError = parseApiError(error);
          const unmatched = applyServerErrors(this.form, apiError.fieldErrors);
          this.errorMessage.set(unmatched.length ? unmatched.join(' ') : apiError.message);
        },
      });
  }

  protected onLogoSelected(input: HTMLInputElement): void {
    const file = input.files?.[0];
    input.value = '';
    if (!file) {
      return;
    }
    if (!LOGO_TYPES.includes(file.type) || file.size > MAX_LOGO_BYTES) {
      this.notifications.error('Envie uma imagem PNG, JPG ou WebP com até 2 MB.');
      return;
    }
    this.uploading.set(true);
    this.companies
      .uploadLogo(file)
      .pipe(finalize(() => this.uploading.set(false)))
      .subscribe({
        next: (profile) => {
          this.profile.set(profile);
          this.notifications.success('Logotipo atualizado.');
        },
        error: (error: unknown) => this.notifications.error(parseApiError(error).message),
      });
  }

  protected removeLogo(): void {
    this.uploading.set(true);
    this.companies
      .removeLogo()
      .pipe(finalize(() => this.uploading.set(false)))
      .subscribe({
        next: () => {
          this.profile.update((p) => (p ? { ...p, hasLogo: false } : p));
          this.notifications.success('Logotipo removido.');
        },
        error: (error: unknown) => this.notifications.error(parseApiError(error).message),
      });
  }

  private setProfile(profile: CompanyProfile): void {
    this.profile.set(profile);
    this.form.reset({
      tradeName: profile.tradeName,
      legalName: profile.legalName,
      cnpj: formatCnpj(profile.cnpj),
      phone: profile.phone ?? '',
      website: profile.website ?? '',
      description: profile.description ?? '',
    });
  }
}

function formatCnpj(cnpj: string | null): string {
  if (!cnpj || cnpj.length !== 14) {
    return cnpj ?? '';
  }
  return `${cnpj.slice(0, 2)}.${cnpj.slice(2, 5)}.${cnpj.slice(5, 8)}/${cnpj.slice(8, 12)}-${cnpj.slice(12)}`;
}
