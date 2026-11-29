import { HttpErrorResponse } from '@angular/common/http';
import { Signal, signal } from '@angular/core';
import { Observable } from 'rxjs';
import { parseApiError } from '../../../core/http/api-error';

/** Estado de carregamento de um recurso: dados, carregando e mensagem de erro. */
export interface LoadState<T> {
  readonly data: Signal<T | null>;
  readonly loading: Signal<boolean>;
  readonly error: Signal<string | null>;
  reload(): void;
}

/**
 * Carrega um recurso da API expondo signals para os estados de carregamento, sucesso e erro.
 * Erros 401 são tratados pelo interceptor (fim da sessão); aqui viram apenas mensagem.
 */
export function loadResource<T>(source: () => Observable<T>, fallbackError: string): LoadState<T> {
  const data = signal<T | null>(null);
  const loading = signal(true);
  const error = signal<string | null>(null);

  const reload = () => {
    loading.set(true);
    error.set(null);
    source().subscribe({
      next: (value) => {
        data.set(value);
        loading.set(false);
      },
      error: (err: HttpErrorResponse) => {
        error.set(parseApiError(err, fallbackError).message);
        loading.set(false);
      },
    });
  };

  reload();
  return { data, loading, error, reload };
}
