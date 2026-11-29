import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree, provideRouter } from '@angular/router';
import { UserRole } from '../models/auth.model';
import { AuthService } from '../services/auth.service';
import { authGuard, guestGuard, roleGuard } from './auth.guards';

describe('auth guards', () => {
  let session: { valid: boolean; role: UserRole | null };

  beforeEach(() => {
    session = { valid: false, role: null };
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: { hasValidSession: () => session.valid, role: () => session.role },
        },
      ],
    });
  });

  const state = (url: string) => ({ url }) as RouterStateSnapshot;
  const route = {} as ActivatedRouteSnapshot;
  const run = (guard: typeof authGuard, url = '/candidato') =>
    TestBed.runInInjectionContext(() => guard(route, state(url)));
  const serialize = (result: unknown) => TestBed.inject(Router).serializeUrl(result as UrlTree);

  it('authGuard sends anonymous users to login keeping the return url', () => {
    expect(serialize(run(authGuard, '/candidato'))).toBe('/entrar?returnUrl=%2Fcandidato');
  });

  it('authGuard lets authenticated users through', () => {
    session = { valid: true, role: 'Candidate' };
    expect(run(authGuard)).toBe(true);
  });

  it('roleGuard allows only the expected profile', () => {
    session = { valid: true, role: 'Company' };
    expect(run(roleGuard('Company'), '/empresa')).toBe(true);
    expect(serialize(run(roleGuard('Candidate'), '/candidato'))).toBe('/empresa');
  });

  it('roleGuard sends anonymous users to login', () => {
    expect(serialize(run(roleGuard('Company'), '/empresa'))).toBe('/entrar?returnUrl=%2Fempresa');
  });

  it('guestGuard redirects authenticated users to their dashboard', () => {
    expect(run(guestGuard, '/entrar')).toBe(true);
    session = { valid: true, role: 'Candidate' };
    expect(serialize(run(guestGuard, '/entrar'))).toBe('/candidato');
  });
});
