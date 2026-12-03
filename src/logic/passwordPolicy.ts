export interface PasswordCheck {
  id: string;
  label: string;
  ok: boolean;
}

export function getPasswordChecks(password: string): PasswordCheck[] {
  return [
    { id: 'length', label: '8 caractères minimum', ok: password.length >= 8 },
    { id: 'lower', label: 'Une minuscule', ok: /[a-z]/.test(password) },
    { id: 'upper', label: 'Une majuscule', ok: /[A-Z]/.test(password) },
    { id: 'digit', label: 'Un chiffre', ok: /\d/.test(password) },
  ];
}

export function isStrongPassword(password: string): boolean {
  return getPasswordChecks(password).every((check) => check.ok);
}
