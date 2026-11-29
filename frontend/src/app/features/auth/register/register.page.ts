import { ChangeDetectionStrategy, Component, OnInit, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { applyServerErrors, parseApiError } from '../../../core/http/api-error';
import { RegisterRequest, UserRole } from '../../../core/models/auth.model';
import { AuthService, homeUrlFor } from '../../../core/services/auth.service';
import { NotificationService } from '../../../core/services/notification.service';
import { controlErrorMessage } from '../../../shared/forms/form-errors';
import { safeReturnUrl } from '../../../shared/forms/safe-return-url';
import {
  PASSWORD_POLICY_MESSAGE,
  emailValidator,
  matchFieldsValidator,
  passwordPolicyValidator,
} from '../../../shared/forms/validators';
import { AuthShell } from '../auth-shell/auth-shell';

type RegisterField = 'email' | 'password' | 'confirmPassword' | 'fullName' | 'legalName' | 'tradeName';

@Component({
  selector: 'va-register-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatButtonModule,
    MatButtonToggleModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressSpinnerModule,
    AuthShell,
  ],
  template: `
    <va-auth-shell heading="Criar conta" subtitle="Leva menos de um minuto. Escolha o tipo de conta:">
      @if (errorMessage(); as message) {
        <div class="alert alert--error" role="alert">
          <mat-icon>error</mat-icon>
          <span>{{ message }}</span>
        </div>
      }

      <form class="auth-form" [formGroup]="form" (ngSubmit)="submit()" novalidate>
        <mat-button-toggle-group
          class="role-toggle"
          formControlName="role"
          aria-label="Tipo de conta"
          hideSingleSelectionIndicator
        >
          <mat-button-toggle value="Candidate">
            <mat-icon>person_search</mat-icon>
            <span>Quero trabalhar</span>
          </mat-button-toggle>
          <mat-button-toggle value="Company">
            <mat-icon>storefront</mat-icon>
            <span>Quero contratar</span>
          </mat-button-toggle>
        </mat-button-toggle-group>

        @if (isCompany()) {
          <mat-form-field appearance="outline">
            <mat-label>Nome fantasia</mat-label>
            <input matInput formControlName="tradeName" autocomplete="organization" maxlength="150" />
            <mat-hint>Como sua empresa é conhecida pelos candidatos.</mat-hint>
            <mat-error>{{ error('tradeName') }}</mat-error>
          </mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>Razão social</mat-label>
            <input matInput formControlName="legalName" maxlength="150" />
            <mat-error>{{ error('legalName') }}</mat-error>
          </mat-form-field>
        } @else {
          <mat-form-field appearance="outline">
            <mat-label>Nome completo</mat-label>
            <input matInput formControlName="fullName" autocomplete="name" maxlength="150" />
            <mat-error>{{ error('fullName') }}</mat-error>
          </mat-form-field>
        }

        <mat-form-field appearance="outline">
          <mat-label>{{ isCompany() ? 'E-mail da empresa' : 'E-mail' }}</mat-label>
          <input matInput type="email" formControlName="email" autocomplete="email" inputmode="email" maxlength="254" />
          <mat-icon matPrefix>mail</mat-icon>
          <mat-error>{{ error('email') }}</mat-error>
        </mat-form-field>

        <mat-form-field appearance="outline">
          <mat-label>Senha</mat-label>
          <input matInput [type]="showPassword() ? 'text' : 'password'" formControlName="password" autocomplete="new-password" />
          <mat-icon matPrefix>lock</mat-icon>
          <button
            mat-icon-button
            matSuffix
            type="button"
            (click)="showPassword.set(!showPassword())"
            [attr.aria-label]="showPassword() ? 'Ocultar senha' : 'Mostrar senha'"
          >
            <mat-icon>{{ showPassword() ? 'visibility_off' : 'visibility' }}</mat-icon>
          </button>
          <mat-hint>{{ passwordHint }}</mat-hint>
          <mat-error>{{ error('password') }}</mat-error>
        </mat-form-field>

        <mat-form-field appearance="outline">
          <mat-label>Confirme a senha</mat-label>
          <input matInput [type]="showPassword() ? 'text' : 'password'" formControlName="confirmPassword" autocomplete="new-password" />
          <mat-icon matPrefix>lock</mat-icon>
          <mat-error>{{ error('confirmPassword') }}</mat-error>
        </mat-form-field>

        <button mat-flat-button class="auth-form__submit" type="submit" [disabled]="submitting()">
          @if (submitting()) {
            <mat-progress-spinner mode="indeterminate" diameter="20" />
          }
          Criar conta
        </button>
      </form>

      <p class="auth-form__footer">
        Já tem conta? <a routerLink="/entrar" [queryParams]="{ returnUrl: returnUrl() }">Entrar</a>
      </p>
    </va-auth-shell>
  `,
  styleUrl: '../auth-form.scss',
  styles: `
    .role-toggle {
      display: grid;
      grid-template-columns: 1fr 1fr;
      margin-bottom: 20px;
      border-radius: var(--va-radius-sm);
    }
    .role-toggle mat-button-toggle { font-weight: 600; }
    .role-toggle mat-icon { margin-right: 6px; vertical-align: middle; }
    mat-form-field + mat-form-field { margin-top: 4px; }
  `,
})
export class RegisterPage implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly notifications = inject(NotificationService);

  /** `?perfil=empresa` abre o cadastro já com o tipo Empresa selecionado. */
  readonly perfil = input<string | undefined>();
  readonly returnUrl = input<string | undefined>();

  protected readonly passwordHint = PASSWORD_POLICY_MESSAGE;
  protected readonly form = inject(NonNullableFormBuilder).group(
    {
      role: ['Candidate' as UserRole, Validators.required],
      fullName: ['', [Validators.required, Validators.maxLength(150)]],
      legalName: [{ value: '', disabled: true }, [Validators.required, Validators.maxLength(150)]],
      tradeName: [{ value: '', disabled: true }, [Validators.required, Validators.maxLength(150)]],
      email: ['', [Validators.required, emailValidator, Validators.maxLength(254)]],
      password: ['', [Validators.required, passwordPolicyValidator]],
      confirmPassword: ['', Validators.required],
    },
    { validators: matchFieldsValidator('password', 'confirmPassword') },
  );

  protected readonly isCompany = signal(false);
  protected readonly submitting = signal(false);
  protected readonly showPassword = signal(false);
  protected readonly errorMessage = signal<string | null>(null);

  constructor() {
    this.form.controls.role.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe((role) => this.applyRole(role));
  }

  ngOnInit(): void {
    if (this.perfil() === 'empresa') {
      this.form.controls.role.setValue('Company');
    }
  }

  protected error(field: RegisterField): string | null {
    return controlErrorMessage(this.form.controls[field]);
  }

  protected submit(): void {
    if (this.form.invalid || this.submitting()) {
      this.form.markAllAsTouched();
      return;
    }

    const value = this.form.getRawValue();
    const request: RegisterRequest =
      value.role === 'Company'
        ? { role: 'Company', email: value.email.trim(), password: value.password, legalName: value.legalName.trim(), tradeName: value.tradeName.trim() }
        : { role: 'Candidate', email: value.email.trim(), password: value.password, fullName: value.fullName.trim() };

    this.submitting.set(true);
    this.errorMessage.set(null);
    this.auth
      .register(request)
      .pipe(finalize(() => this.submitting.set(false)))
      .subscribe({
        next: (user) => {
          this.notifications.success('Conta criada com sucesso! Bem-vindo(a) ao VagaAqui.');
          void this.router.navigateByUrl(safeReturnUrl(this.returnUrl()) ?? homeUrlFor(user.role));
        },
        error: (error: unknown) => {
          const apiError = parseApiError(error);
          const unmatched = applyServerErrors(this.form, apiError.fieldErrors);
          this.errorMessage.set(unmatched.length ? unmatched.join(' ') : apiError.message);
        },
      });
  }

  /** Habilita só os campos do tipo de conta escolhido (os desabilitados não são validados). */
  private applyRole(role: UserRole): void {
    const company = role === 'Company';
    this.isCompany.set(company);
    const { fullName, legalName, tradeName } = this.form.controls;
    if (company) {
      fullName.disable();
      legalName.enable();
      tradeName.enable();
    } else {
      fullName.enable();
      legalName.disable();
      tradeName.disable();
    }
  }
}
