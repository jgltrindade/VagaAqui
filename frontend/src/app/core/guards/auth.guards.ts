import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { UserRole } from '../models/auth.model';
import { AuthService, homeUrlFor } from '../services/auth.service';

/** Exige sessão válida; caso contrário, redireciona ao login preservando o destino. */
export const authGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthService);
  return auth.hasValidSession()
    ? true
    : inject(Router).createUrlTree(['/entrar'], { queryParams: { returnUrl: state.url } });
};

/** Exige sessão válida e o perfil indicado; outro perfil é levado ao próprio painel. */
export function roleGuard(role: UserRole): CanActivateFn {
  return (_route, state) => {
    const auth = inject(AuthService);
    const router = inject(Router);
    if (!auth.hasValidSession()) {
      return router.createUrlTree(['/entrar'], { queryParams: { returnUrl: state.url } });
    }
    const currentRole = auth.role();
    return currentRole === role ? true : router.createUrlTree([homeUrlFor(currentRole!)]);
  };
}

/** Telas de login/cadastro: quem já está autenticado vai direto ao seu painel. */
export const guestGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.hasValidSession() ? inject(Router).createUrlTree([homeUrlFor(auth.role()!)]) : true;
};
