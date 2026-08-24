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

function adminRequest(path, options = {}) {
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

export async function loginUser(cardNumber) {
  return request('/api/login', {
    method: 'POST',
    body: JSON.stringify({ cardNumber }),
  });
}

export async function registerUser({ name, email, password, cardNumber, cardId, idNumber, address, phone, cardName }) {
  return request('/api/register', {
    method: 'POST',
    body: JSON.stringify({ name, email, password, cardNumber, cardId, idNumber, address, phone, cardName }),
  });
}

export async function createCardOrder(payload) {
  return request('/api/card-orders', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function payCardOrder(orderId) {
  return request(`/api/card-orders/${orderId}/pay`, {
    method: 'POST',
    body: JSON.stringify({ paymentReference: `demo-${Date.now()}` }),
  });
}

export async function submitBusinessJoin(payload) {
  return request('/api/business-join', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function submitContact(payload) {
  return request('/api/contact', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function getCards() {
  return request('/api/cards', { method: 'GET' });
}

export async function getCardBenefits(cardId) {
  return request(`/api/cards/${encodeURIComponent(cardId)}/benefits`, { method: 'GET' });
}

export async function topupBalance(email, amount) {
  return request('/api/topup', {
    method: 'POST',
    body: JSON.stringify({ email, amount }),
  });
}

export async function getTransactions(email) {
  return request(`/api/transactions?email=${encodeURIComponent(email)}`, { method: 'GET' });
}

export async function getVotes(userEmail) {
  const query = userEmail ? `?userEmail=${encodeURIComponent(userEmail)}` : '';
  return request(`/api/votes${query}`, { method: 'GET' });
}

export async function castVote({ optionId, userEmail }) {
  return request('/api/votes', {
    method: 'POST',
    body: JSON.stringify({ optionId, userEmail }),
  });
}

export async function getAdminSummary() {
  return adminRequest('/api/admin/summary', { method: 'GET' });
}

export async function getAdminAuditLogs(limit = 50) {
  return adminRequest(`/api/admin/audit-logs?limit=${encodeURIComponent(limit)}`, { method: 'GET' });
}

export async function getAdminUsers() {
  return adminRequest('/api/admin/users', { method: 'GET' });
}

export async function getAdminCardOrders() {
  return adminRequest('/api/admin/card-orders', { method: 'GET' });
}

export async function updateAdminUser(userId, payload) {
  return adminRequest(`/api/admin/users/${userId}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function updateVotingWindow(votingOpen) {
  return adminRequest('/api/admin/voting-window', {
    method: 'PATCH',
    body: JSON.stringify({ votingOpen }),
  });
}

export async function createBanner(payload) {
  return adminRequest('/api/admin/banners', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateBanner(bannerId, payload) {
  return adminRequest(`/api/admin/banners/${bannerId}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function createBroadcast(payload) {
  return adminRequest('/api/admin/broadcasts', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function getPurchaseGroups() {
  return adminRequest('/api/admin/purchase-groups', { method: 'GET' });
}

export async function createPurchaseGroup(payload) {
  return adminRequest('/api/admin/purchase-groups', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updatePurchaseGroup(groupId, payload) {
  return adminRequest(`/api/admin/purchase-groups/${groupId}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function getAdminPosts() {
  return adminRequest('/api/admin/posts', { method: 'GET' });
}

export async function updateAdminPost(postId, payload) {
  return adminRequest(`/api/admin/posts/${postId}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function getCommunityPosts() {
  return request('/api/community-posts', { method: 'GET' });
}

export async function createCommunityPost(payload) {
  return request('/api/community-posts', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}
