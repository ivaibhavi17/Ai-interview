// Use same-origin relative URLs by default so Vercel Services rewrites (and Vite dev proxy) handle routing.
// Set VITE_API_URL only when calling an external backend origin directly.
export const API_BASE_URL = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

export function apiUrl(path) {
    const cleanPath = path.startsWith('/') ? path : `/${path}`;
    return `${API_BASE_URL}${cleanPath}`;
}

export function authHeaders(extra = {}) {
    const token = localStorage.getItem('token');
    return {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...extra
    };
}
