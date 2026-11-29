/**
 * Aceita apenas caminhos internos da aplicação como destino pós-login,
 * evitando redirecionamento para sites externos (open redirect).
 */
export function safeReturnUrl(value: string | null | undefined): string | null {
  if (!value || !value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) {
    return null;
  }
  return value;
}
