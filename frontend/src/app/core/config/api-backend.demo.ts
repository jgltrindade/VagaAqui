import { EnvironmentProviders, Provider, inject } from '@angular/core';
import { HttpInterceptorFn } from '@angular/common/http';
import { DemoApi } from '../../demo/demo-api';
import { demoApiInterceptor } from '../../demo/demo-api.interceptor';
import { COMPANY_LOGO_URL } from './api.config';

/** Demonstração sem servidor: a API é simulada no navegador (veja `src/app/demo`). */
export const apiInterceptors: HttpInterceptorFn[] = [demoApiInterceptor];
export const apiProviders: (Provider | EnvironmentProviders)[] = [
  {
    provide: COMPANY_LOGO_URL,
    useFactory: () => {
      const api = inject(DemoApi);
      return (companyId: number) => api.logoUrl(companyId);
    },
  },
];
