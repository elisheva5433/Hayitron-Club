async function request(path, options = {}) {
  const response = await fetch(path, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || 'הפעולה נכשלה');
  }

  return data;
}

function authedRequest(path, options = {}) {
  const token = localStorage.getItem('admin_token') || '';
  return request(path, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });
}

export async function adminLogin({ email, password, totpCode }) {
  return request('/api/admin/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password, totpCode }),
  });
}

export async function getAdminSession() {
  return authedRequest('/api/admin/auth/me', { method: 'GET' });
}

export async function setupTwoFactor() {
  return authedRequest('/api/admin/auth/2fa/setup', { method: 'POST' });
}

export async function enableTwoFactor(totpCode) {
  return authedRequest('/api/admin/auth/2fa/enable', {
    method: 'POST',
    body: JSON.stringify({ totpCode }),
  });
}

export async function disableTwoFactor() {
  return authedRequest('/api/admin/auth/2fa/disable', { method: 'POST' });
}
