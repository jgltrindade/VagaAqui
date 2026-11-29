import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { API_BASE_URL } from '../config/api.config';
import { AuthResponse, Session } from '../models/auth.model';
import { AuthService, homeUrlFor } from './auth.service';

const API = 'http://api.test/api';

function authResponse(minutesToExpire = 60): AuthResponse {
  return {
    accessToken: 'token-abc',
    expiresAt: new Date(Date.now() + minutesToExpire * 60_000).toISOString(),
    user: { id: 7, email: 'ana@teste.dev', role: 'Candidate', displayName: 'Ana' },
  };
}

function storeSession(session: Session): void {
  localStorage.setItem('va.session', JSON.stringify(session));
}

describe('AuthService', () => {
  let http: HttpTestingController;

  function setup(): AuthService {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([]), { provide: API_BASE_URL, useValue: API }],
    });
    http = TestBed.inject(HttpTestingController);
    return TestBed.inject(AuthService);
  }

  beforeEach(() => localStorage.clear());
  afterEach(() => {
    http?.verify();
    vi.useRealTimers();
  });

  it('starts a session on login and persists it', async () => {
    const auth = setup();
    const result = firstValueFrom(auth.login({ email: 'ana@teste.dev', password: 'Senha123' }));

    const request = http.expectOne(`${API}/auth/login`);
    expect(request.request.method).toBe('POST');
    request.flush(authResponse());

    expect((await result).displayName).toBe('Ana');
    expect(auth.isAuthenticated()).toBe(true);
    expect(auth.role()).toBe('Candidate');
    expect(auth.accessToken()).toBe('token-abc');
    expect(JSON.parse(localStorage.getItem('va.session')!).user.id).toBe(7);
  });

  it('restores a valid stored session', () => {
    storeSession({ accessToken: 'stored', expiresAt: Date.now() + 60_000, user: authResponse().user });

    const auth = setup();

    expect(auth.isAuthenticated()).toBe(true);
    expect(auth.accessToken()).toBe('stored');
  });

  it('discards expired or malformed stored sessions', () => {
    storeSession({ accessToken: 'old', expiresAt: Date.now() - 1, user: authResponse().user });
    expect(setup().isAuthenticated()).toBe(false);
    expect(localStorage.getItem('va.session')).toBeNull();

    TestBed.resetTestingModule();
    localStorage.setItem('va.session', '{nao-e-json');
    expect(setup().isAuthenticated()).toBe(false);
  });

  it('clears the session on logout', () => {
    storeSession({ accessToken: 'stored', expiresAt: Date.now() + 60_000, user: authResponse().user });
    const auth = setup();

    auth.logout();

    expect(auth.isAuthenticated()).toBe(false);
    expect(auth.accessToken()).toBeNull();
    expect(localStorage.getItem('va.session')).toBeNull();
  });

  it('ends the session automatically when the token expires', async () => {
    vi.useFakeTimers();
    const auth = setup();
    const login = firstValueFrom(auth.login({ email: 'ana@teste.dev', password: 'Senha123' }));
    http.expectOne(`${API}/auth/login`).flush(authResponse(1));
    await login;

    vi.advanceTimersByTime(61_000);

    expect(auth.isAuthenticated()).toBe(false);
  });

  it('handleUnauthorized logs out and redirects to login', () => {
    storeSession({ accessToken: 'stored', expiresAt: Date.now() + 60_000, user: authResponse().user });
    const auth = setup();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

    auth.handleUnauthorized();

    expect(auth.isAuthenticated()).toBe(false);
    expect(navigate).toHaveBeenCalledWith(['/entrar'], expect.objectContaining({ queryParams: expect.objectContaining({ sessao: 'expirada' }) }));
  });

  it('maps each role to its dashboard', () => {
    expect(homeUrlFor('Candidate')).toBe('/candidato');
    expect(homeUrlFor('Company')).toBe('/empresa');
  });
});
