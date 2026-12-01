import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { parseApiError } from '../../../core/http/api-error';
import { AuthService, homeUrlFor } from '../../../core/services/auth.service';
import { DemoAccount, DemoService } from '../../../core/services/demo.service';
import { NotificationService } from '../../../core/services/notification.service';
import { controlErrorMessage } from '../../../shared/forms/form-errors';
import { safeReturnUrl } from '../../../shared/forms/safe-return-url';
import { AuthShell } from '../auth-shell/auth-shell';

@Component({
  selector: 'va-login-page',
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
    <va-auth-shell heading="Entrar" subtitle="Acesse sua conta de candidato ou empresa.">
      @if (notice(); as n) {
        <div class="alert" [class.alert--info]="n.kind === 'info'" [class.alert--success]="n.kind === 'success'" role="status">
          <mat-icon>{{ n.kind === 'success' ? 'check_circle' : 'info' }}</mat-icon>
          <span>{{ n.text }}</span>
        </div>
      }
      @if (errorMessage(); as message) {
        <div class="alert alert--error" role="alert">
          <mat-icon>error</mat-icon>
          <span>{{ message }}</span>
        </div>
      }

      @if (demo.enabled()) {
        <section class="demo" aria-labelledby="demo-title">
          <h2 id="demo-title"><mat-icon>science</mat-icon> Ambiente de demonstração</h2>
          <p>Entre com uma conta de exemplo para testar. {{ demo.notice() }}</p>
          <div class="demo__accounts">
            @for (account of demo.info().accounts; track account.email) {
              <button mat-stroked-button type="button" (click)="loginAs(account)" [disabled]="submitting()">
                <mat-icon>{{ account.role === 'Company' ? 'storefront' : 'person' }}</mat-icon>
                {{ account.label }}
              </button>
            }
          </div>
        </section>
      }

      <form class="auth-form" [formGroup]="form" (ngSubmit)="submit()" novalidate>
        <mat-form-field appearance="outline">
          <mat-label>E-mail</mat-label>
          <input matInput type="email" formControlName="email" autocomplete="email" inputmode="email" />
          <mat-icon matPrefix>mail</mat-icon>
          <mat-error>{{ error('email') }}</mat-error>
        </mat-form-field>

        <mat-form-field appearance="outline">
          <mat-label>Senha</mat-label>
          <input matInput [type]="showPassword() ? 'text' : 'password'" formControlName="password" autocomplete="current-password" />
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
          <mat-error>{{ error('password') }}</mat-error>
        </mat-form-field>

        @if (!demo.enabled()) {
          <!-- Na demonstração não há envio de e-mail: as contas de exemplo são restauradas todo dia. -->
          <div class="auth-form__row">
            <a routerLink="/esqueci-senha">Esqueci minha senha</a>
          </div>
        }

        <button mat-flat-button class="auth-form__submit" type="submit" [disabled]="submitting()">
          @if (submitting()) {
            <mat-progress-spinner mode="indeterminate" diameter="20" />
          }
          Entrar
        </button>
      </form>

      <p class="auth-form__footer">
        Ainda não tem conta? <a routerLink="/cadastro" [queryParams]="{ returnUrl: returnUrl() }">Cadastre-se grátis</a>
      </p>
    </va-auth-shell>
  `,
  styleUrl: '../auth-form.scss',
})
export class LoginPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly notifications = inject(NotificationService);
  protected readonly demo = inject(DemoService);

  /** Query params (ligados via withComponentInputBinding). */
  readonly returnUrl = input<string | undefined>();
  readonly sessao = input<string | undefined>();
  readonly senha = input<string | undefined>();

  protected readonly form = inject(NonNullableFormBuilder).group({
    email: ['', [Validators.required]],
    password: ['', [Validators.required]],
  });
  protected readonly submitting = signal(false);
  protected readonly showPassword = signal(false);
  protected readonly errorMessage = signal<string | null>(null);

  protected readonly notice = computed(() => {
    if (this.senha() === 'redefinida') {
      return { kind: 'success' as const, text: 'Senha redefinida com sucesso. Entre com a nova senha.' };
    }
    if (this.sessao() === 'expirada') {
      return { kind: 'info' as const, text: 'Sua sessão expirou. Entre novamente para continuar.' };
    }
    return null;
  });

  protected error(field: 'email' | 'password'): string | null {
    return controlErrorMessage(this.form.controls[field]);
  }

  /** Acesso em um clique com uma conta de exemplo da demonstração. */
  protected loginAs(account: DemoAccount): void {
    this.form.setValue({ email: account.email, password: account.password });
    this.submit();
  }

  protected submit(): void {
    if (this.form.invalid || this.submitting()) {
      this.form.markAllAsTouched();
      return;
    }

    this.submitting.set(true);
    this.errorMessage.set(null);
    this.auth
      .login(this.form.getRawValue())
      .pipe(finalize(() => this.submitting.set(false)))
      .subscribe({
        next: (user) => {
          this.notifications.success(`Bem-vindo(a), ${user.displayName}!`);
          void this.router.navigateByUrl(safeReturnUrl(this.returnUrl()) ?? homeUrlFor(user.role));
        },
        error: (error: unknown) => this.errorMessage.set(parseApiError(error).message),
      });
  }
}
