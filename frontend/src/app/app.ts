import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { AppFooter } from './shared/components/app-footer/app-footer';
import { AppHeader } from './shared/components/app-header/app-header';

@Component({
  selector: 'va-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, AppHeader, AppFooter],
  template: `
    <a class="va-skip-link" href="#conteudo">Pular para o conteúdo</a>
    <va-app-header />
    <main id="conteudo" class="app-main" tabindex="-1">
      <router-outlet />
    </main>
    <va-app-footer />
  `,
  styleUrl: './app.scss',
})
export class App {}
