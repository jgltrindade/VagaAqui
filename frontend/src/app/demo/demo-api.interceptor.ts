import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { defer, from, switchMap, timer } from 'rxjs';
import { API_BASE_URL } from '../core/config/api.config';
import { DemoApi } from './demo-api';

/** Pequena espera, para que os indicadores de carregamento apareçam como num servidor real. */
const LATENCY_MS = 150;

/** Responde às chamadas da API no próprio navegador, sem rede. As demais requisições seguem normalmente. */
export const demoApiInterceptor: HttpInterceptorFn = (request, next) => {
  const baseUrl = inject(API_BASE_URL);
  if (!request.url.startsWith(`${baseUrl}/`)) {
    return next(request);
  }
  const api = inject(DemoApi);
  return timer(LATENCY_MS).pipe(switchMap(() => defer(() => from(api.handle(request, request.url.slice(baseUrl.length))))));
};
