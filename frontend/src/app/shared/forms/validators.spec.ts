import { FormControl, FormGroup } from '@angular/forms';
import { safeReturnUrl } from './safe-return-url';
import { emailValidator, matchFieldsValidator, passwordPolicyValidator } from './validators';

describe('form validators', () => {
  it.each([
    ['Senha123', true],
    ['ação2026', true],
    ['curta1', false],
    ['SomenteLetras', false],
    ['12345678', false],
  ])('passwordPolicyValidator(%s) valid=%s', (value, valid) => {
    expect(passwordPolicyValidator(new FormControl(value)) === null).toBe(valid);
  });

  it.each([
    ['ana@empresa.com.br', true],
    ['ana@localhost', false],
    ['sem-arroba.com', false],
  ])('emailValidator(%s) valid=%s', (value, valid) => {
    expect(emailValidator(new FormControl(value)) === null).toBe(valid);
  });

  it('matchFieldsValidator flags and clears mismatched confirmation', () => {
    const form = new FormGroup(
      { password: new FormControl('Senha123'), confirm: new FormControl('Outra123') },
      { validators: matchFieldsValidator('password', 'confirm') },
    );
    expect(form.controls.confirm.hasError('fieldsMismatch')).toBe(true);

    form.controls.confirm.setValue('Senha123');
    expect(form.controls.confirm.errors).toBeNull();
  });
});

describe('safeReturnUrl', () => {
  it.each([
    ['/candidato', '/candidato'],
    ['/empresa?aba=vagas', '/empresa?aba=vagas'],
    ['//evil.com', null],
    ['https://evil.com', null],
    ['/\\evil.com', null],
    [null, null],
  ])('safeReturnUrl(%s) = %s', (value, expected) => {
    expect(safeReturnUrl(value)).toBe(expected);
  });
});
