import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, map } from 'rxjs';
import { API_BASE_URL } from '../config/api.config';
import {
  AuthResponse,
  AuthUser,
  LoginRequest,
  MessageResponse,
  RegisterRequest,
  Session,
  UserRole,
} from '../models/auth.model';

const STORAGE_KEY = 'va.session';
/** Áreas que exigem login: ao expirar a sessão nelas, o usuário volta para a tela de login. */
const PROTECTED_AREAS = ['/candidato', '/empresa'];
/** Limite do setTimeout (~24,8 dias). */
const MAX_TIMER_MS = 2_147_483_647;

/** Página inicial de cada perfil após o login. */
export function homeUrlFor(role: UserRole): string {
  return role === 'Company' ? '/empresa' : '/candidato';
}

/**
 * Sessão do usuário (token JWT + dados básicos), persistida no localStorage e encerrada
 * automaticamente quando o token expira. As permissões reais são sempre verificadas na API.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly baseUrl = inject(API_BASE_URL);

  private readonly sessionState = signal<Session | null>(readStoredSession());
  private expiryTimer: ReturnType<typeof setTimeout> | undefined;

  readonly user = computed<AuthUser | null>(() => this.sessionState()?.user ?? null);
  readonly role = computed<UserRole | null>(() => this.user()?.role ?? null);
  readonly isAuthenticated = computed(() => this.sessionState() !== null);

  constructor() {
    this.scheduleExpiry();
  }

  login(request: LoginRequest): Observable<AuthUser> {
    return this.http
      .post<AuthResponse>(`${this.baseUrl}/auth/login`, request)
      .pipe(map((response) => this.startSession(response)));
  }

  register(request: RegisterRequest): Observable<AuthUser> {
    return this.http
      .post<AuthResponse>(`${this.baseUrl}/auth/register`, request)
      .pipe(map((response) => this.startSession(response)));
  }

  requestPasswordReset(email: string): Observable<string> {
    return this.http
      .post<MessageResponse>(`${this.baseUrl}/auth/forgot-password`, { email })
      .pipe(map((response) => response.message));
  }

  resetPassword(token: string, newPassword: string): Observable<void> {
    return this.http.post<void>(`${this.baseUrl}/auth/reset-password`, { token, newPassword });
  }

  /** Encerra a sessão local (o JWT é stateless: basta descartá-lo). */
  logout(): void {
    clearTimeout(this.expiryTimer);
    this.expiryTimer = undefined;
    this.sessionState.set(null);
    localStorage.removeItem(STORAGE_KEY);
  }

  /** Token válido para enviar à API, ou `null` (encerrando a sessão se já expirou). */
  accessToken(): string | null {
    const session = this.sessionState();
    if (!session) {
      return null;
    }
    if (session.expiresAt <= Date.now()) {
      this.logout();
      return null;
    }
    return session.accessToken;
  }

  /** Há uma sessão ainda dentro da validade. */
  hasValidSession(): boolean {
    return this.accessToken() !== null;
  }

  /** Chamado quando a API recusa o token (401): encerra a sessão e leva ao login. */
  handleUnauthorized(): void {
    const returnUrl = this.router.url;
    this.logout();
    void this.router.navigate(['/entrar'], {
      queryParams: { sessao: 'expirada', returnUrl: isProtectedUrl(returnUrl) ? returnUrl : null },
    });
  }

  private startSession(response: AuthResponse): AuthUser {
    const session: Session = {
      accessToken: response.accessToken,
      expiresAt: Date.parse(response.expiresAt),
      user: response.user,
    };
    this.sessionState.set(session);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    this.scheduleExpiry();
    return session.user;
  }

  private scheduleExpiry(): void {
    clearTimeout(this.expiryTimer);
    const session = this.sessionState();
    if (!session) {
      return;
    }

    const remaining = session.expiresAt - Date.now();
    this.expiryTimer = setTimeout(() => {
      const wasInProtectedArea = isProtectedUrl(this.router.url);
      this.logout();
      if (wasInProtectedArea) {
        void this.router.navigate(['/entrar'], {
          queryParams: { sessao: 'expirada', returnUrl: this.router.url },
        });
      }
    }, Math.min(Math.max(remaining, 0), MAX_TIMER_MS));
  }
}

function isProtectedUrl(url: string): boolean {
  return PROTECTED_AREAS.some((area) => url === area || url.startsWith(`${area}/`) || url.startsWith(`${area}?`));
}

function readStoredSession(): Session | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return null;
    }
    const session = JSON.parse(raw) as Session;
    const valid =
      typeof session?.accessToken === 'string' &&
      typeof session.expiresAt === 'number' &&
      session.expiresAt > Date.now() &&
      (session.user?.role === 'Candidate' || session.user?.role === 'Company');
    if (!valid) {
      localStorage.removeItem(STORAGE_KEY);
      return null;
    }
    return session;
  } catch {
    localStorage.removeItem(STORAGE_KEY);
    return null;
  }
}
