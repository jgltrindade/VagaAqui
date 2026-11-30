import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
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

  it('uses the floating capsule header and hides the footer on full-screen routes such as the map', async () => {
    TestBed.resetTestingModule();
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideRouter([
          { path: '', component: EmptyPage },
          { path: 'mapa', component: EmptyPage, data: { fullScreen: true } },
        ]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(App);
    const router = TestBed.inject(Router);
    const footer = () => (fixture.nativeElement as HTMLElement).querySelector('va-app-footer');
    const capsule = () => (fixture.nativeElement as HTMLElement).querySelector('va-app-header')!.classList.contains('is-capsule');

    await router.navigateByUrl('/mapa');
    await fixture.whenStable();
    expect(footer()).toBeNull();
    expect(capsule()).toBe(true);

    await router.navigateByUrl('/');
    await fixture.whenStable();
    expect(footer()).toBeTruthy();
    expect(capsule()).toBe(false);

    TestBed.inject(HttpTestingController).match(() => true);
  });
});

@Component({ template: '' })
class EmptyPage {}
