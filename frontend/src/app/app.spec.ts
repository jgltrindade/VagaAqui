import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
  });

  it('renders the shell with header, main content and footer', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;

    expect(element.querySelector('va-app-header va-logo')).toBeTruthy();
    expect(element.querySelector('main#conteudo')).toBeTruthy();
    expect(element.querySelector('va-app-footer')).toBeTruthy();

    // O indicador de API (somente desenvolvimento) dispara o health check.
    TestBed.inject(HttpTestingController).match(() => true);
  });
});
