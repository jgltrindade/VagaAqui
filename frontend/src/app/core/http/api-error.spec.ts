import { HttpErrorResponse } from '@angular/common/http';
import { FormControl, FormGroup } from '@angular/forms';
import { applyServerErrors, parseApiError } from './api-error';

describe('parseApiError', () => {
  it('maps validation problem details to camelCase field errors', () => {
    const error = new HttpErrorResponse({
      status: 400,
      error: { title: 'Dados inválidos', errors: { FullName: ['Informe seu nome completo.'], '$.role': ['Tipo inválido.'] } },
    });

    const result = parseApiError(error);

    expect(result.fieldErrors).toEqual({ fullName: ['Informe seu nome completo.'], role: ['Tipo inválido.'] });
    expect(result.message).toBe('Revise os campos destacados.');
  });

  it('uses the problem detail as message', () => {
    const error = new HttpErrorResponse({ status: 409, error: { detail: 'Já existe uma conta cadastrada com este e-mail.' } });
    expect(parseApiError(error).message).toBe('Já existe uma conta cadastrada com este e-mail.');
  });

  it('explains connection failures and hides server internals', () => {
    expect(parseApiError(new HttpErrorResponse({ status: 0 })).message).toContain('conectar ao servidor');
    expect(parseApiError(new HttpErrorResponse({ status: 500, error: { detail: 'stack trace' } })).message).not.toContain('stack');
  });
});

describe('applyServerErrors', () => {
  it('sets server errors on matching controls and returns the rest', () => {
    const form = new FormGroup({ email: new FormControl('a@b.co') });

    const unmatched = applyServerErrors(form, { email: ['E-mail já cadastrado.'], other: ['Outro erro.'] });

    expect(form.controls.email.errors).toEqual({ server: 'E-mail já cadastrado.' });
    expect(form.controls.email.touched).toBe(true);
    expect(unmatched).toEqual(['Outro erro.']);
  });
});
