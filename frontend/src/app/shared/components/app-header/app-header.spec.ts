import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { DemoService } from '../../../core/services/demo.service';
import { AppHeader } from './app-header';

describe('AppHeader', () => {
  async function render(enabled: boolean) {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        { provide: DemoService, useValue: { enabled: signal(enabled), simulated: signal(true), notice: signal('') } },
      ],
    });
    const fixture = TestBed.createComponent(AppHeader);
    await fixture.whenStable();
    return (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('.header__demo');
  }

  it('does not show the demo badge outside the demo', async () => {
    expect(await render(false)).toBeNull();
  });

  it('shows the demo badge, which explains the limitations', async () => {
    const badge = await render(true);
    expect(badge!.textContent).toContain('Demonstração');

    badge!.click();

    await vi.waitFor(() => expect(document.querySelector('va-demo-dialog')?.textContent).toContain('A API é simulada no navegador'));
  });
});
