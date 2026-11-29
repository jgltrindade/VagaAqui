import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTooltipModule } from '@angular/material/tooltip';
import { RouterLink } from '@angular/router';
import { filter, switchMap } from 'rxjs';
import { parseApiError } from '../../../core/http/api-error';
import { Establishment } from '../../../core/models/company.model';
import { NotificationService } from '../../../core/services/notification.service';
import { confirmAction } from '../../../shared/components/confirm-dialog/confirm-dialog';
import { loadResource } from '../../../shared/components/load-state/load-state';
import { CompanyService } from '../company.service';

@Component({
  selector: 'va-establishment-list-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, MatButtonModule, MatIconModule, MatProgressSpinnerModule, MatTooltipModule],
  template: `
    <header class="page__header">
      <div>
        <h1>Estabelecimentos</h1>
        <p>Os locais físicos onde suas vagas presenciais acontecem. Cada vaga fica vinculada a um deles.</p>
      </div>
      <a mat-flat-button routerLink="novo"><mat-icon>add_location_alt</mat-icon> Novo estabelecimento</a>
    </header>

    @if (establishments.loading()) {
      <div class="state" role="status"><mat-progress-spinner mode="indeterminate" diameter="40" /> Carregando…</div>
    } @else if (establishments.error(); as error) {
      <div class="state" role="alert">
        <mat-icon>cloud_off</mat-icon>
        <p>{{ error }}</p>
        <button mat-stroked-button type="button" (click)="establishments.reload()">Tentar novamente</button>
      </div>
    } @else if (establishments.data()?.length === 0) {
      <div class="state panel">
        <mat-icon>storefront</mat-icon>
        <h2>Cadastre sua primeira unidade</h2>
        <p>Informe o endereço e confirme o ponto no mapa. É ele que aparece para os candidatos na busca por proximidade.</p>
        <a mat-flat-button routerLink="novo">Cadastrar estabelecimento</a>
      </div>
    } @else {
      <ul class="cards">
        @for (e of establishments.data(); track e.id) {
          <li class="card">
            <div class="card__icon"><mat-icon>location_on</mat-icon></div>
            <div class="card__body">
              <h2>{{ e.name }}</h2>
              <p>{{ e.street }}, {{ e.number }}{{ e.complement ? ' — ' + e.complement : '' }}</p>
              <p>{{ e.neighborhood }} · {{ e.city }} - {{ e.state }} · CEP {{ formatZip(e.zipCode) }}</p>
              <p class="card__meta">
                <mat-icon inline>work</mat-icon>
                {{ e.jobsCount }} {{ e.jobsCount === 1 ? 'vaga' : 'vagas' }} ({{ e.publishedJobsCount }} publicadas)
              </p>
            </div>
            <div class="card__actions">
              <a mat-stroked-button [routerLink]="[e.id, 'editar']"><mat-icon>edit</mat-icon> Editar</a>
              <span [matTooltip]="e.jobsCount > 0 ? 'Há vagas vinculadas a este estabelecimento' : ''">
                <button mat-button type="button" class="danger" [disabled]="e.jobsCount > 0" (click)="remove(e)">
                  <mat-icon>delete</mat-icon> Excluir
                </button>
              </span>
            </div>
          </li>
        }
      </ul>
    }
  `,
  styleUrl: '../../../shared/styles/page.scss',
  styles: `
    .cards { list-style: none; margin: 0; padding: 0; display: grid; gap: 16px; }
    .card {
      display: grid;
      grid-template-columns: auto 1fr auto;
      gap: 16px;
      align-items: start;
      padding: 20px;
      border: 1px solid var(--mat-sys-outline-variant);
      border-radius: var(--va-radius-md);
      background: var(--mat-sys-surface-container-lowest);
      box-shadow: var(--va-shadow-sm);
    }
    .card__icon {
      display: grid; place-items: center; width: 44px; height: 44px; border-radius: 50%;
      background: var(--va-brand-primary-soft); color: var(--va-brand-primary);
    }
    .card h2 { margin: 0 0 4px; font: var(--mat-sys-title-medium); font-weight: 700; }
    .card p { margin: 2px 0; color: var(--mat-sys-on-surface-variant); }
    .card__meta { display: flex; align-items: center; gap: 4px; margin-top: 8px !important; font-weight: 500; }
    .card__actions { display: flex; flex-wrap: wrap; gap: 8px; justify-content: flex-end; }
    .danger:not([disabled]) { color: var(--mat-sys-error); }
    @media (max-width: 700px) {
      .card { grid-template-columns: auto 1fr; }
      .card__actions { grid-column: 1 / -1; justify-content: flex-start; }
    }
  `,
})
export class EstablishmentListPage {
  private readonly companies = inject(CompanyService);
  private readonly dialog = inject(MatDialog);
  private readonly notifications = inject(NotificationService);

  protected readonly establishments = loadResource(() => this.companies.getEstablishments(), 'Não foi possível carregar os estabelecimentos.');

  protected formatZip(zip: string): string {
    return zip.length === 8 ? `${zip.slice(0, 5)}-${zip.slice(5)}` : zip;
  }

  protected remove(establishment: Establishment): void {
    confirmAction(this.dialog, {
      title: 'Excluir estabelecimento?',
      message: `"${establishment.name}" será removido. Esta ação não pode ser desfeita.`,
      confirmLabel: 'Excluir',
      danger: true,
    })
      .pipe(
        filter(Boolean),
        switchMap(() => this.companies.deleteEstablishment(establishment.id)),
      )
      .subscribe({
        next: () => {
          this.notifications.success('Estabelecimento excluído.');
          this.establishments.reload();
        },
        error: (error: unknown) => this.notifications.error(parseApiError(error).message),
      });
  }
}
