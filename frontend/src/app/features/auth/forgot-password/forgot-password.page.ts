import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { parseApiError } from '../../../core/http/api-error';
import { AuthService } from '../../../core/services/auth.service';
import { controlErrorMessage } from '../../../shared/forms/form-errors';
import { emailValidator } from '../../../shared/forms/validators';
import { AuthShell } from '../auth-shell/auth-shell';

@Component({
  selector: 'va-forgot-password-page',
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
    <va-auth-shell heading="Recuperar senha" subtitle="Informe o e-mail da sua conta e enviaremos um link para criar uma nova senha.">
      @if (sentMessage(); as message) {
        <div class="alert alert--success" role="status">
          <mat-icon>mark_email_read</mat-icon>
          <span>{{ message }} O link é válido por 30 minutos.</span>
        </div>
        <a mat-stroked-button class="auth-form__submit" routerLink="/entrar">Voltar para o login</a>
      } @else {
        @if (errorMessage(); as message) {
          <div class="alert alert--error" role="alert">
            <mat-icon>error</mat-icon>
            <span>{{ message }}</span>
          </div>
        }
        <form class="auth-form" [formGroup]="form" (ngSubmit)="submit()" novalidate>
          <mat-form-field appearance="outline">
            <mat-label>E-mail</mat-label>
            <input matInput type="email" formControlName="email" autocomplete="email" inputmode="email" />
            <mat-icon matPrefix>mail</mat-icon>
            <mat-error>{{ emailError() }}</mat-error>
          </mat-form-field>

          <button mat-flat-button class="auth-form__submit" type="submit" [disabled]="submitting()">
            @if (submitting()) {
              <mat-progress-spinner mode="indeterminate" diameter="20" />
            }
            Enviar link
          </button>
        </form>
        <p class="auth-form__footer">Lembrou a senha? <a routerLink="/entrar">Entrar</a></p>
      }
    </va-auth-shell>
  `,
  styleUrl: '../auth-form.scss',
})
export class ForgotPasswordPage {
  private readonly auth = inject(AuthService);

  protected readonly form = inject(NonNullableFormBuilder).group({
    email: ['', [Validators.required, emailValidator]],
  });
  protected readonly submitting = signal(false);
  protected readonly sentMessage = signal<string | null>(null);
  protected readonly errorMessage = signal<string | null>(null);

  protected emailError(): string | null {
    return controlErrorMessage(this.form.controls.email);
  }

  protected submit(): void {
    if (this.form.invalid || this.submitting()) {
      this.form.markAllAsTouched();
      return;
    }

    this.submitting.set(true);
    this.errorMessage.set(null);
    this.auth
      .requestPasswordReset(this.form.controls.email.value.trim())
      .pipe(finalize(() => this.submitting.set(false)))
      .subscribe({
        next: (message) => this.sentMessage.set(message),
        error: (error: unknown) => this.errorMessage.set(parseApiError(error).message),
      });
  }
}
