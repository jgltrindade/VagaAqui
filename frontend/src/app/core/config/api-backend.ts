import { EnvironmentProviders, Provider } from '@angular/core';
import { HttpInterceptorFn } from '@angular/common/http';

/**
 * Ponto de troca da API. Aqui, nada: as requisições vão para a API real. No build `demo` (GitHub Pages), o
 * `angular.json` substitui este arquivo por `api-backend.demo.ts`, que responde no próprio navegador. Assim,
 * nenhum código da simulação entra no build de produção.
 */
export const apiInterceptors: HttpInterceptorFn[] = [];
export const apiProviders: (Provider | EnvironmentProviders)[] = [];
