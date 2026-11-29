export type UserRole = 'Candidate' | 'Company';

export interface AuthUser {
  id: number;
  email: string;
  role: UserRole;
  displayName: string;
}

/** Resposta de `POST /api/auth/login` e `POST /api/auth/register`. */
export interface AuthResponse {
  accessToken: string;
  /** Data/hora UTC (ISO 8601) de expiração do token. */
  expiresAt: string;
  user: AuthUser;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  role: UserRole;
  email: string;
  password: string;
  fullName?: string;
  legalName?: string;
  tradeName?: string;
}

export interface MessageResponse {
  message: string;
}

/** Sessão persistida no navegador. */
export interface Session {
  accessToken: string;
  /** Expiração em milissegundos desde a época (Unix). */
  expiresAt: number;
  user: AuthUser;
}
