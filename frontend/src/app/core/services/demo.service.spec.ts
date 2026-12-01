import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { DemoService } from './demo.service';

describe('DemoService', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
  });

  it('exposes the demo accounts and the daily reset notice', () => {
    const demo = TestBed.inject(DemoService);
    http.expectOne((r) => r.url.endsWith('/demo')).flush({
      enabled: true,
      resetHour: 4,
      accounts: [{ role: 'Candidate', label: 'Candidata de exemplo', email: 'ana@vagaaqui.test', password: 'x' }],
    });

    expect(demo.enabled()).toBe(true);
    expect(demo.info().accounts).toHaveLength(1);
    expect(demo.notice()).toBe('Os dados são fictícios e restaurados todo dia às 4h.');
  });

  it('treats an unavailable API as "not a demo" so the site keeps working', () => {
    const demo = TestBed.inject(DemoService);
    http.expectOne((r) => r.url.endsWith('/demo')).flush(null, { status: 503, statusText: 'Unavailable' });

    expect(demo.enabled()).toBe(false);
    expect(demo.info().accounts).toEqual([]);
  });
});
