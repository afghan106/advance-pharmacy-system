// Small helper for talking to the local backend API.
// The login token is kept in localStorage and sent with every request.
export function getToken() { return localStorage.getItem('ap-token') || ''; }
export function setToken(t) { t ? localStorage.setItem('ap-token', t) : localStorage.removeItem('ap-token'); }

export async function api(path, options = {}) {
  const res = await fetch('/api' + path, {
    method: options.method || 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...(getToken() ? { Authorization: 'Bearer ' + getToken() } : {}),
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || ('Request failed: ' + res.status));
    err.code = data.code; err.status = res.status; err.feature = data.feature;
    throw err;
  }
  return data;
}

export const money = (n) => Number(n || 0).toFixed(2);
