import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

/** Mesmas regras da API (PasswordPolicy): 8 a 128 caracteres, com letra e número. */
export const PASSWORD_POLICY_MESSAGE =
  'Use de 8 a 128 caracteres, com pelo menos uma letra e um número.';

export const passwordPolicyValidator: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const value = control.value as string | null;
  if (!value) {
    return null; // "required" cuida do vazio
  }
  const valid = value.length >= 8 && value.length <= 128 && /\p{L}/u.test(value) && /\d/.test(value);
  return valid ? null : { passwordPolicy: true };
};

/** E-mail com domínio (mais estrito que Validators.email, alinhado à API). */
export const emailValidator: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const value = (control.value as string | null)?.trim();
  if (!value) {
    return null;
  }
  return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value) ? null : { email: true };
};

/** Validador de grupo: o campo de confirmação deve ser igual ao original. */
export function matchFieldsValidator(field: string, confirmation: string): ValidatorFn {
  return (group: AbstractControl): ValidationErrors | null => {
    const confirmControl = group.get(confirmation);
    if (!confirmControl) {
      return null;
    }
    const mismatch = !!confirmControl.value && group.get(field)?.value !== confirmControl.value;
    const { fieldsMismatch: _removed, ...otherErrors } = confirmControl.errors ?? {};
    if (mismatch) {
      confirmControl.setErrors({ ...otherErrors, fieldsMismatch: true });
    } else {
      confirmControl.setErrors(Object.keys(otherErrors).length ? otherErrors : null);
    }
    return null;
  };
}
