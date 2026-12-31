import { InjectionToken, inject } from '@angular/core';
import { environment } from '../../../environments/environment';

/** URL base da API (sem barra final). Injetável para facilitar testes. */
export const API_BASE_URL = new InjectionToken<string>('API_BASE_URL', {
  providedIn: 'root',
  factory: () => environment.apiUrl.replace(/\/+$/, ''),
});

/** URL pública do logotipo de uma empresa, para usar em `<img src>`. */
export const COMPANY_LOGO_URL = new InjectionToken<(companyId: number) => string>('COMPANY_LOGO_URL', {
  providedIn: 'root',
  factory: () => {
    const baseUrl = inject(API_BASE_URL);
    return (companyId) => `${baseUrl}/companies/${companyId}/logo`;
  },
});
