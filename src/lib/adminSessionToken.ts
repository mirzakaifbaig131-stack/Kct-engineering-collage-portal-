// In-memory admin Bearer token holder for non-React service modules
// Strictly kept in JS memory only (never written to localStorage or sessionStorage).

let activeAdminApiToken: string | null = null;

export function setAdminApiToken(token: string | null): void {
  activeAdminApiToken = token && token.trim().length > 0 ? token.trim() : null;
}

export function getAdminApiToken(): string | null {
  return activeAdminApiToken;
}
