// Reliable API fetch wrapper that relies on HttpOnly session cookies plus optional in-memory bearer token
let inMemorySessionToken: string | null = null;

export function setInMemorySessionToken(token: string | null): void {
  inMemorySessionToken = token ? String(token).trim() : null;
}

export function getInMemorySessionToken(): string | null {
  return inMemorySessionToken;
}

export async function apiFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const headers = new Headers(init?.headers || (input instanceof Request ? input.headers : undefined));
  try {
    const token = inMemorySessionToken || sessionStorage.getItem('vault_session_token');
    if (token) {
      if (!headers.has('x-session-token')) {
        headers.set('x-session-token', token);
      }
      if (!headers.has('Authorization')) {
        headers.set('Authorization', `Bearer ${token}`);
      }
    }
  } catch {
    // Ignore storage read errors in restricted contexts
  }
  return window.fetch(input, {
    ...init,
    credentials: 'same-origin',
    headers,
  });
}
