import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { applyServerErrors, parseApiError } from '../../../core/http/api-error';
import { AuthService } from '../../../core/services/auth.service';
import { controlErrorMessage } from '../../../shared/forms/form-errors';
import { PASSWORD_POLICY_MESSAGE, matchFieldsValidator, passwordPolicyValidator } from '../../../shared/forms/validators';
import { AuthShell } from '../auth-shell/auth-shell';

@Component({
  selector: 'va-reset-password-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressSpinnerModule,
    AuthShell,
  ],
  template: `
    <va-auth-shell heading="Criar nova senha">
      @if (!token() || linkInvalid()) {
        <div class="alert alert--error" role="alert">
          <mat-icon>link_off</mat-icon>
          <span>{{ linkInvalid() ?? 'Link de redefinição inválido. Use o link completo enviado por e-mail.' }}</span>
        </div>
        <a mat-flat-button class="auth-form__submit" routerLink="/esqueci-senha">Solicitar novo link</a>
      } @else {
        @if (errorMessage(); as message) {
          <div class="alert alert--error" role="alert">
            <mat-icon>error</mat-icon>
            <span>{{ message }}</span>
          </div>
        }
        <form class="auth-form" [formGroup]="form" (ngSubmit)="submit()" novalidate>
          <mat-form-field appearance="outline">
            <mat-label>Nova senha</mat-label>
            <input matInput type="password" formControlName="newPassword" autocomplete="new-password" />
            <mat-icon matPrefix>lock</mat-icon>
            <mat-hint>{{ passwordHint }}</mat-hint>
            <mat-error>{{ error('newPassword') }}</mat-error>
          </mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>Confirme a nova senha</mat-label>
            <input matInput type="password" formControlName="confirmPassword" autocomplete="new-password" />
            <mat-icon matPrefix>lock</mat-icon>
            <mat-error>{{ error('confirmPassword') }}</mat-error>
          </mat-form-field>

          <button mat-flat-button class="auth-form__submit" type="submit" [disabled]="submitting()">
            @if (submitting()) {
              <mat-progress-spinner mode="indeterminate" diameter="20" />
            }
            Salvar nova senha
          </button>
        </form>
      }
    </va-auth-shell>
  `,
  styleUrl: '../auth-form.scss',
})
export class ResetPasswordPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  /** Token de uso único recebido no link do e-mail (`?token=`). */
  readonly token = input<string | undefined>();

  protected readonly passwordHint = PASSWORD_POLICY_MESSAGE;
  protected readonly form = inject(NonNullableFormBuilder).group(
    {
      newPassword: ['', [Validators.required, passwordPolicyValidator]],
      confirmPassword: ['', Validators.required],
    },
    { validators: matchFieldsValidator('newPassword', 'confirmPassword') },
  );
  protected readonly submitting = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly linkInvalid = signal<string | null>(null);

  protected error(field: 'newPassword' | 'confirmPassword'): string | null {
    return controlErrorMessage(this.form.controls[field]);
  }

  protected submit(): void {
    const token = this.token();
    if (!token || this.form.invalid || this.submitting()) {
      this.form.markAllAsTouched();
      return;
    }

    this.submitting.set(true);
    this.errorMessage.set(null);
    this.auth
      .resetPassword(token, this.form.controls.newPassword.value)
      .pipe(finalize(() => this.submitting.set(false)))
      .subscribe({
        next: () => void this.router.navigate(['/entrar'], { queryParams: { senha: 'redefinida' } }),
        error: (error: unknown) => {
          const apiError = parseApiError(error);
          const { token: tokenErrors, ...fieldErrors } = apiError.fieldErrors;
          if (tokenErrors?.length) {
            this.linkInvalid.set(tokenErrors[0]);
            return;
          }
          const unmatched = applyServerErrors(this.form, fieldErrors);
          this.errorMessage.set(unmatched.length ? unmatched.join(' ') : apiError.message);
        },
      });
  }
}
