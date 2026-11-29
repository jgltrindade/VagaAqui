import { AbstractControl } from '@angular/forms';
import { PASSWORD_POLICY_MESSAGE } from './validators';

/** Mensagem de erro (em português) do primeiro erro do controle, para uso em `<mat-error>`. */
export function controlErrorMessage(control: AbstractControl | null): string | null {
  const errors = control?.errors;
  if (!errors) {
    return null;
  }
  if (errors['server']) return errors['server'] as string;
  if (errors['required']) return 'Campo obrigatório.';
  if (errors['email']) return 'Informe um e-mail válido.';
  if (errors['passwordPolicy']) return PASSWORD_POLICY_MESSAGE;
  if (errors['fieldsMismatch']) return 'As senhas não conferem.';
  if (errors['maxlength']) return `Use no máximo ${errors['maxlength'].requiredLength} caracteres.`;
  if (errors['minlength']) return `Use pelo menos ${errors['minlength'].requiredLength} caracteres.`;
  return 'Valor inválido.';
}
