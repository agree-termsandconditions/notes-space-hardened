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

export function uploadFormDataWithProgress<T = any>(
  url: string,
  formData: FormData,
  onProgress: (percent: number) => void
): Promise<{ ok: boolean; status: number; data: T }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', url, true);
    xhr.withCredentials = true;

    try {
      const token = inMemorySessionToken || sessionStorage.getItem('vault_session_token');
      if (token) {
        xhr.setRequestHeader('x-session-token', token);
        xhr.setRequestHeader('Authorization', `Bearer ${token}`);
      }
    } catch {
      // Ignore storage read errors in restricted contexts
    }

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        const percent = Math.min(100, Math.round((event.loaded / event.total) * 100));
        onProgress(percent);
      }
    };

    xhr.onload = () => {
      onProgress(100);
      try {
        const data = JSON.parse(xhr.responseText || '{}') as T;
        resolve({ ok: xhr.status >= 200 && xhr.status < 300, status: xhr.status, data });
      } catch {
        reject(new Error('Invalid server response during upload.'));
      }
    };

    xhr.onerror = () => reject(new Error('Network error while uploading file.'));
    xhr.onabort = () => reject(new Error('Upload was cancelled.'));
    xhr.send(formData);
  });
}
