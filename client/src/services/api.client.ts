function normalizeApiBase(raw?: string): string {
  const cleaned = (raw || '').trim().replace(/\/+$/, '');
  if (!cleaned) return '/api/v1';
  return cleaned.endsWith('/api/v1') ? cleaned : `${cleaned}/api/v1`;
}

const API_BASE = normalizeApiBase(import.meta.env.VITE_API_URL);

export class ApiError extends Error {
  public readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export function getStoredToken(): string | null {
  return localStorage.getItem('prosport_token');
}

export function setStoredToken(token: string | null): void {
  if (token) {
    localStorage.setItem('prosport_token', token);
  } else {
    localStorage.removeItem('prosport_token');
  }
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(options.headers);
  headers.set('Content-Type', 'application/json');
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const payload = await response.json().catch(() => ({
    success: false,
    message: 'Invalid server response',
  }));

  if (!response.ok || payload.success === false) {
    if (response.status === 401) {
      window.dispatchEvent(new CustomEvent('prosport:unauthorized'));
    }
    throw new ApiError(payload.message || 'Request failed', response.status);
  }

  return payload.data as T;
}
