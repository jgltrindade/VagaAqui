import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { API_BASE_URL } from '../config/api.config';
import { AuthService } from '../services/auth.service';
import { authInterceptor } from './auth.interceptor';

const API = 'http://api.test/api';

describe('authInterceptor', () => {
  let http: HttpClient;
  let controller: HttpTestingController;
  let auth: { accessToken: ReturnType<typeof vi.fn>; handleUnauthorized: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    auth = { accessToken: vi.fn().mockReturnValue('jwt-123'), handleUnauthorized: vi.fn() };
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: API_BASE_URL, useValue: API },
        { provide: AuthService, useValue: auth },
      ],
    });
    http = TestBed.inject(HttpClient);
    controller = TestBed.inject(HttpTestingController);
  });

  afterEach(() => controller.verify());

  it('adds the bearer token to API requests', () => {
    http.get(`${API}/candidates/me`).subscribe();

    const request = controller.expectOne(`${API}/candidates/me`);
    expect(request.request.headers.get('Authorization')).toBe('Bearer jwt-123');
    request.flush({});
  });

  it('never sends the token to other hosts', () => {
    http.get('https://nominatim.openstreetmap.org/search').subscribe();
    http.get('http://api.test/api-falsa/dados').subscribe();

    expect(controller.expectOne('https://nominatim.openstreetmap.org/search').request.headers.has('Authorization')).toBe(false);
    expect(controller.expectOne('http://api.test/api-falsa/dados').request.headers.has('Authorization')).toBe(false);
  });

  it('sends no header when there is no session', () => {
    auth.accessToken.mockReturnValue(null);
    http.get(`${API}/jobs`).subscribe();

    expect(controller.expectOne(`${API}/jobs`).request.headers.has('Authorization')).toBe(false);
  });

  it('ends the session when the API rejects the token with 401', async () => {
    const result = firstValueFrom(http.get(`${API}/candidates/me`)).catch((error) => error);
    controller.expectOne(`${API}/candidates/me`).flush({}, { status: 401, statusText: 'Unauthorized' });

    expect((await result).status).toBe(401);
    expect(auth.handleUnauthorized).toHaveBeenCalledOnce();
  });

  it('does not end the session on 403 (authenticated, wrong profile)', async () => {
    const result = firstValueFrom(http.get(`${API}/companies/me`)).catch((error) => error);
    controller.expectOne(`${API}/companies/me`).flush({}, { status: 403, statusText: 'Forbidden' });

    await result;
    expect(auth.handleUnauthorized).not.toHaveBeenCalled();
  });
});
