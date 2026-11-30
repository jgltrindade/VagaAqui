import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRouteSnapshot, NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { AppFooter } from './shared/components/app-footer/app-footer';
import { AppHeader } from './shared/components/app-header/app-header';

@Component({
  selector: 'va-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, AppHeader, AppFooter],
  template: `
    <a class="va-skip-link" href="#conteudo">Pular para o conteúdo</a>
    <va-app-header [capsule]="fullScreen()" />
    <main id="conteudo" class="app-main" tabindex="-1">
      <router-outlet />
    </main>
    @if (!fullScreen()) {
      <va-app-footer />
    }
  `,
  styleUrl: './app.scss',
})
export class App {
  private readonly router = inject(Router);

  /** Rotas com `data: { fullScreen: true }` (como o mapa) ocupam a tela toda, sem rodapé. */
  protected readonly fullScreen = toSignal(
    this.router.events.pipe(
      filter((e) => e instanceof NavigationEnd),
      map(() => isFullScreen(this.router.routerState.snapshot.root)),
    ),
    { initialValue: false },
  );
}

function isFullScreen(route: ActivatedRouteSnapshot): boolean {
  let current: ActivatedRouteSnapshot | null = route;
  while (current) {
    if (current.data['fullScreen'] === true) {
      return true;
    }
    current = current.firstChild;
  }
  return false;
}
