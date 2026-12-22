export const ACCOUNT_DELETE_CONFIRMATION = "DELETE";

export function isAccountDeletionConfirmed(value: string): boolean {
  return value === ACCOUNT_DELETE_CONFIRMATION;
}
