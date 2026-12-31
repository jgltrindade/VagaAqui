import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Router, RouterLink } from '@angular/router';
import { parseApiError } from '../../../core/http/api-error';
import { FavoriteJob } from '../../../core/models/application.model';
import { ApplicationService } from '../../../core/services/application.service';
import { NotificationService } from '../../../core/services/notification.service';
import { JobCard } from '../../../shared/components/job-card/job-card';
import { loadResource } from '../../../shared/components/load-state/load-state';

/** Vagas salvas pelo candidato (RF10). Vagas encerradas continuam na lista, marcadas como indisponíveis. */
@Component({
  selector: 'va-favorites-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, MatButtonModule, MatIconModule, MatProgressSpinnerModule, JobCard],
  template: `
    <header class="page__header">
      <div>
        <h1>Vagas salvas</h1>
        <p>Oportunidades que você guardou para ver com calma.</p>
      </div>
    </header>

    @if (favorites.loading()) {
      <div class="state" role="status"><mat-progress-spinner mode="indeterminate" diameter="40" /> Carregando…</div>
    } @else if (favorites.error(); as error) {
      <div class="state" role="alert">
        <mat-icon>cloud_off</mat-icon><p>{{ error }}</p>
        <button mat-stroked-button type="button" (click)="favorites.reload()">Tentar novamente</button>
      </div>
    } @else if ((favorites.data() ?? []).length === 0) {
      <div class="state panel">
        <mat-icon>favorite_border</mat-icon>
        <h2>Nenhuma vaga salva</h2>
        <p>Toque no coração na página de uma vaga para guardá-la aqui.</p>
        <a mat-flat-button routerLink="/mapa">Buscar vagas</a>
      </div>
    } @else {
      <ul class="list">
        @for (f of favorites.data(); track f.job.id) {
          <li [class.unavailable]="!f.isAvailable">
            @if (!f.isAvailable) {
              <span class="badge">Não recebe mais candidaturas</span>
            }
            <va-job-card [job]="f.job" (jobSelect)="open($event)" />
            <button mat-button type="button" class="remove" (click)="remove(f)"><mat-icon>heart_broken</mat-icon> Remover</button>
          </li>
        }
      </ul>
    }
  `,
  styleUrl: '../../../shared/styles/page.scss',
  styles: `
    .list { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 16px; margin: 0; padding: 0; list-style: none; }
    li { position: relative; display: grid; gap: 4px; }
    .unavailable va-job-card { opacity: 0.6; }
    .badge {
      justify-self: start; padding: 2px 10px; border-radius: 999px; background: #f3e3e3; color: #7f1d1d;
      font: var(--mat-sys-label-medium); font-weight: 700;
    }
    .remove { justify-self: start; color: var(--mat-sys-on-surface-variant); }
  `,
})
export class FavoritesPage {
  private readonly api = inject(ApplicationService);
  private readonly router = inject(Router);
  private readonly notifications = inject(NotificationService);

  protected readonly favorites = loadResource(() => this.api.myFavorites(), 'Não foi possível carregar suas vagas salvas.');

  protected open(jobId: number): void {
    void this.router.navigate(['/vagas', jobId]);
  }

  protected remove(favorite: FavoriteJob): void {
    this.api.removeFavorite(favorite.job.id).subscribe({
      next: () => {
        this.notifications.info('Vaga removida dos favoritos.');
        this.favorites.reload();
      },
      error: (error: unknown) => this.notifications.error(parseApiError(error).message),
    });
  }
}
