import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { API_BASE_URL } from '../config/api.config';
import { HealthService } from './health.service';

describe('HealthService', () => {
  let service: HealthService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: 'http://api.test/api' },
      ],
    });
    service = TestBed.inject(HealthService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('returns online when API and database are up', async () => {
    const result = firstValueFrom(service.check());
    http.expectOne('http://api.test/api/health').flush({ status: 'healthy', database: 'up' });
    expect(await result).toBe('online');
  });

  it('returns degraded when the API answers 503 (database down)', async () => {
    const result = firstValueFrom(service.check());
    http
      .expectOne('http://api.test/api/health')
      .flush({ status: 'degraded', database: 'down' }, { status: 503, statusText: 'Service Unavailable' });
    expect(await result).toBe('degraded');
  });

  it('returns offline when the API cannot be reached', async () => {
    const result = firstValueFrom(service.check());
    http.expectOne('http://api.test/api/health').error(new ProgressEvent('error'));
    expect(await result).toBe('offline');
  });
});
