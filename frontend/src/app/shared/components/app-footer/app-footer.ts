import { ChangeDetectionStrategy, Component, DOCUMENT, inject } from '@angular/core';
import { environment } from '../../../../environments/environment';
import { AuthService } from '../../../core/services/auth.service';
import { DemoService } from '../../../core/services/demo.service';
import { ApiStatus } from '../api-status/api-status';
import { Logo } from '../logo/logo';

@Component({
  selector: 'va-app-footer',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Logo, ApiStatus],
  template: `
    <footer class="footer">
      <div class="footer__inner va-container">
        <div class="footer__brand">
          <va-logo inverse />
          <p>Empregos presenciais perto de você.</p>
        </div>
        <div class="footer__meta">
          @if (showApiStatus) {
            <va-api-status />
          }
          @if (demo.enabled()) {
            <small class="footer__demo">Demonstração · {{ demo.notice() }}</small>
            @if (demo.simulated()) {
              <div class="footer__links">
                <button type="button" (click)="resetDemo()">Restaurar dados de exemplo</button>
                <a [href]="repositoryUrl" target="_blank" rel="noopener">Código no GitHub</a>
              </div>
            }
          }
          <small>© {{ year }} VagaAqui · Projeto de portfólio</small>
        </div>
      </div>
    </footer>
  `,
  styles: `
    .footer {
      background: var(--va-footer-bg);
      color: rgb(255 255 255 / 0.82);
      padding-block: 32px;
    }
    .footer__inner {
      display: flex;
      flex-wrap: wrap;
      gap: 24px;
      align-items: center;
      justify-content: space-between;
    }
    .footer__brand p { margin: 8px 0 0; font: var(--mat-sys-body-medium); }
    .footer__meta {
      display: flex;
      flex-direction: column;
      align-items: flex-end;
      gap: 8px;
    }
    .footer__links { display: flex; flex-wrap: wrap; gap: 16px; }
    .footer__links a,
    .footer__links button {
      padding: 0; border: 0; background: none; color: inherit; cursor: pointer;
      font: var(--mat-sys-label-large); text-decoration: underline;
    }
    @media (max-width: 600px) {
      .footer__meta { align-items: flex-start; }
    }
  `,
})
export class AppFooter {
  protected readonly year = new Date().getFullYear();
  protected readonly showApiStatus = !environment.production;
  protected readonly demo = inject(DemoService);
  protected readonly repositoryUrl = 'https://github.com/jgltrindade/VagaAqui';
  private readonly auth = inject(AuthService);
  private readonly document = inject(DOCUMENT);

  protected resetDemo(): void {
    this.demo.reset().subscribe(() => {
      this.auth.logout();
      // Recarrega a partir da página inicial, para que nenhuma tela mantenha dados antigos.
      this.document.location.assign(this.document.baseURI);
    });
  }
}
