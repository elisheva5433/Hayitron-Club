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

export async function getProfile(email) {
  return request(`/api/profile?email=${encodeURIComponent(email)}`, { method: 'GET' });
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

export async function getBenefits() {
  return request('/api/benefits', { method: 'GET' });
}

export async function getBenefit(benefitId) {
  return request(`/api/benefits/${encodeURIComponent(benefitId)}`, { method: 'GET' });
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

export async function getAdminAuditLogs({ limit, beforeId } = {}) {
  const params = new URLSearchParams();
  if (limit != null) params.set('limit', limit);
  if (beforeId != null) params.set('beforeId', beforeId);
  return adminRequest(`/api/admin/audit-logs?${params.toString()}`, { method: 'GET' });
}

export async function getAdminUsers({ limit, offset, search } = {}) {
  const params = new URLSearchParams();
  if (limit != null) params.set('limit', limit);
  if (offset != null) params.set('offset', offset);
  if (search) params.set('search', search);
  const query = params.toString();
  return adminRequest(`/api/admin/users${query ? `?${query}` : ''}`, { method: 'GET' });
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

export async function getAdminVotingRounds({ status = 'work', query = '' } = {}) {
  const params = new URLSearchParams();
  if (status) params.set('status', status);
  if (query) params.set('q', query);
  return adminRequest(`/api/admin/voting-rounds?${params.toString()}`, { method: 'GET' });
}

export async function createAdminVotingRound(payload) {
  return adminRequest('/api/admin/voting-rounds', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateAdminVotingRound(roundId, payload) {
  return adminRequest(`/api/admin/voting-rounds/${encodeURIComponent(roundId)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function deleteAdminVotingRound(roundId) {
  return adminRequest(`/api/admin/voting-rounds/${encodeURIComponent(roundId)}`, { method: 'DELETE' });
}

export async function createAdminVotingCandidate(roundId, payload) {
  return adminRequest(`/api/admin/voting-rounds/${encodeURIComponent(roundId)}/candidates`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateAdminVotingCandidate(candidateId, payload) {
  return adminRequest(`/api/admin/voting-candidates/${encodeURIComponent(candidateId)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function deleteAdminVotingCandidate(candidateId) {
  return adminRequest(`/api/admin/voting-candidates/${encodeURIComponent(candidateId)}`, { method: 'DELETE' });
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

export async function getAdminAnnouncements({ limit, offset } = {}) {
  const params = new URLSearchParams();
  if (limit != null) params.set('limit', limit);
  if (offset != null) params.set('offset', offset);
  const query = params.toString();
  return adminRequest(`/api/admin/announcements${query ? `?${query}` : ''}`, { method: 'GET' });
}

export async function createAdminAnnouncement(payload) {
  return adminRequest('/api/admin/announcements', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateAdminAnnouncement(announcementId, payload) {
  return adminRequest(`/api/admin/announcements/${announcementId}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function deleteAdminAnnouncement(announcementId) {
  return adminRequest(`/api/admin/announcements/${announcementId}`, { method: 'DELETE' });
}

export async function createBroadcast(payload) {
  return adminRequest('/api/admin/broadcasts', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function getAdminBroadcasts({ limit, offset } = {}) {
  const params = new URLSearchParams();
  if (limit != null) params.set('limit', limit);
  if (offset != null) params.set('offset', offset);
  const query = params.toString();
  return adminRequest(`/api/admin/broadcasts${query ? `?${query}` : ''}`, { method: 'GET' });
}

export async function getPurchaseGroups({ status, limit, offset } = {}) {
  const params = new URLSearchParams();
  if (status) params.set('status', status);
  if (limit != null) params.set('limit', limit);
  if (offset != null) params.set('offset', offset);
  const query = params.toString();
  return adminRequest(`/api/admin/purchase-groups${query ? `?${query}` : ''}`, { method: 'GET' });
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

export async function getPurchaseGroupOrders(groupId) {
  return adminRequest(`/api/admin/purchase-groups/${groupId}/orders`, { method: 'GET' });
}

export async function deletePurchaseGroup(groupId) {
  return adminRequest(`/api/admin/purchase-groups/${groupId}`, { method: 'DELETE' });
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

export async function getCommunityAnnouncements() {
  return request('/api/community/announcements', { method: 'GET' });
}

export async function getForumCategories() {
  return request('/api/community/forum/categories', { method: 'GET' });
}

export async function getForumThreads({ query = '', categoryId = '' } = {}) {
  const params = new URLSearchParams();
  if (query) params.set('q', query);
  if (categoryId) params.set('categoryId', String(categoryId));
  return request(`/api/community/forum/threads${params.toString() ? `?${params.toString()}` : ''}`, { method: 'GET' });
}

export async function getForumThread(threadId) {
  return request(`/api/community/forum/threads/${encodeURIComponent(threadId)}`, { method: 'GET' });
}

export async function createForumThread(payload) {
  return request('/api/community/forum/threads', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function createForumReply(threadId, payload) {
  return request(`/api/community/forum/threads/${encodeURIComponent(threadId)}/replies`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function getForumBlockStatus(userEmail) {
  const query = userEmail ? `?userEmail=${encodeURIComponent(userEmail)}` : '';
  return request(`/api/community/forum/block-status${query}`, { method: 'GET' });
}

export async function getCommunityPurchaseProducts() {
  return request('/api/community/purchase-products', { method: 'GET' });
}

export async function getCommunityPurchaseGroups() {
  return request('/api/community/purchase-groups', { method: 'GET' });
}

export async function checkoutCommunityPurchaseProduct(productId, payload) {
  return request(`/api/community/purchase-products/${encodeURIComponent(productId)}/checkout`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function getCommunityContent() {
  return request('/api/community/content', { method: 'GET' });
}

export async function getAdminForumThreads(status = 'pending', { limit, offset } = {}) {
  const params = new URLSearchParams({ status });
  if (limit != null) params.set('limit', limit);
  if (offset != null) params.set('offset', offset);
  return adminRequest(`/api/admin/forum/threads?${params.toString()}`, { method: 'GET' });
}

export async function updateAdminForumThread(threadId, payload) {
  return adminRequest(`/api/admin/forum/threads/${encodeURIComponent(threadId)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function deleteAdminForumReply(replyId) {
  return adminRequest(`/api/admin/forum/replies/${encodeURIComponent(replyId)}`, { method: 'DELETE' });
}

export async function getAdminForumThreadReplies(threadId) {
  return adminRequest(`/api/admin/forum/threads/${encodeURIComponent(threadId)}/replies`, { method: 'GET' });
}

export async function getAdminForumBlocks({ limit, offset } = {}) {
  const params = new URLSearchParams();
  if (limit != null) params.set('limit', limit);
  if (offset != null) params.set('offset', offset);
  const query = params.toString();
  return adminRequest(`/api/admin/forum/blocks${query ? `?${query}` : ''}`, { method: 'GET' });
}

export async function createAdminForumBlock(payload) {
  return adminRequest('/api/admin/forum/blocks', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateAdminForumBlock(blockId, payload) {
  return adminRequest(`/api/admin/forum/blocks/${encodeURIComponent(blockId)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function cancelAdminForumBlock(blockId) {
  return adminRequest(`/api/admin/forum/blocks/${encodeURIComponent(blockId)}/cancel`, {
    method: 'PATCH',
    body: JSON.stringify({}),
  });
}

export async function getUserBanHistory(userId) {
  return adminRequest(`/api/admin/users/${encodeURIComponent(userId)}/blocks`, { method: 'GET' });
}

export async function getAdminCommunityContent({ limit, offset } = {}) {
  const params = new URLSearchParams();
  if (limit != null) params.set('limit', limit);
  if (offset != null) params.set('offset', offset);
  const query = params.toString();
  return adminRequest(`/api/admin/community-content${query ? `?${query}` : ''}`, { method: 'GET' });
}

export async function createAdminCommunityContent(payload) {
  return adminRequest('/api/admin/community-content', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateAdminCommunityContent(itemId, payload) {
  return adminRequest(`/api/admin/community-content/${encodeURIComponent(itemId)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function deleteAdminCommunityContent(itemId) {
  return adminRequest(`/api/admin/community-content/${encodeURIComponent(itemId)}`, { method: 'DELETE' });
}
