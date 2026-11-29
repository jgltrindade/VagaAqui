import { HttpErrorResponse } from '@angular/common/http';
import { AbstractControl, FormGroup } from '@angular/forms';

/** Erro da API normalizado para exibição (a API responde no formato ProblemDetails / RFC 7807). */
export interface ApiError {
  status: number;
  message: string;
  /** Erros por campo, com chaves em camelCase (ex.: `fullName`). */
  fieldErrors: Record<string, string[]>;
}

interface ProblemDetailsBody {
  title?: string;
  detail?: string;
  errors?: Record<string, string[]>;
}

const DEFAULT_MESSAGE = 'Não foi possível concluir a operação. Tente novamente.';

export function parseApiError(error: unknown, fallback = DEFAULT_MESSAGE): ApiError {
  if (!(error instanceof HttpErrorResponse)) {
    return { status: -1, message: fallback, fieldErrors: {} };
  }

  if (error.status === 0) {
    return {
      status: 0,
      message: 'Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.',
      fieldErrors: {},
    };
  }

  const body = (typeof error.error === 'object' && error.error !== null ? error.error : {}) as ProblemDetailsBody;
  const fieldErrors: Record<string, string[]> = {};
  for (const [key, messages] of Object.entries(body.errors ?? {})) {
    const field = toCamelCase(key.replace(/^\$\./, ''));
    fieldErrors[field] = [...(fieldErrors[field] ?? []), ...messages];
  }

  const hasFieldErrors = Object.keys(fieldErrors).length > 0;
  const message =
    error.status >= 500
      ? 'Ocorreu um erro no servidor. Tente novamente em instantes.'
      : (!hasFieldErrors && body.detail) || (hasFieldErrors ? 'Revise os campos destacados.' : null) || body.detail || fallback;

  return { status: error.status, message, fieldErrors };
}

/**
 * Exibe nos campos do formulário os erros de validação retornados pela API.
 * Retorna as mensagens que não correspondem a nenhum campo.
 */
export function applyServerErrors(form: FormGroup, fieldErrors: Record<string, string[]>): string[] {
  const unmatched: string[] = [];
  for (const [field, messages] of Object.entries(fieldErrors)) {
    const control: AbstractControl | null = form.get(field);
    if (control && messages.length) {
      control.setErrors({ ...(control.errors ?? {}), server: messages[0] });
      control.markAsTouched();
    } else {
      unmatched.push(...messages);
    }
  }
  return unmatched;
}

function toCamelCase(value: string): string {
  return value ? value.charAt(0).toLowerCase() + value.slice(1) : value;
}
