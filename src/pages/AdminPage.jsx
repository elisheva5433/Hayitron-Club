import { useEffect, useRef, useState } from 'react';
import { useAdminAuth } from '../context/AdminAuthContext';
import { usePaginatedList } from '../hooks/usePaginatedList';
import AdminOverviewTab from '../components/admin/AdminOverviewTab';
import AdminUsersTab from '../components/admin/AdminUsersTab';
import AdminGroupsTab from '../components/admin/AdminGroupsTab';
import AdminForumTab from '../components/admin/AdminForumTab';
import AdminMarketingTab from '../components/admin/AdminMarketingTab';
import AdminAuditTab from '../components/admin/AdminAuditTab';
import {
  createBanner,
  createBroadcast,
  createAdminAnnouncement,
  createAdminCommunityContent,
  deleteAdminCommunityContent,
  createAdminForumBlock,
  createPurchaseGroup,
  deletePurchaseGroup,
  deleteAdminAnnouncement,
  deleteAdminForumReply,
  getAdminAnnouncements,
  getAdminBroadcasts,
  getAdminCommunityContent,
  getAdminForumBlocks,
  getAdminForumThreads,
  getAdminForumThreadReplies,
  getAdminAuditLogs,
  getAdminCardOrders,
  getAdminSummary,
  getAdminPosts,
  getPurchaseGroupOrders,
  getPurchaseGroups,
  getAdminUsers,
  getUserBanHistory,
  updateAdminAnnouncement,
  updateAdminCommunityContent,
  updateAdminForumThread,
  updateAdminForumBlock,
  updateAdminPost,
  updateAdminUser,
  updateBanner,
  updatePurchaseGroup,
  cancelAdminForumBlock,
} from '../services/api';
import * as XLSX from 'xlsx';

const ADMIN_TABS = [
  { id: 'overview', label: 'סקירה כללית' },
  { id: 'users', label: 'משתמשים' },
  { id: 'groups', label: 'קבוצות רכישה' },
  { id: 'forum', label: 'פורום וקהילה' },
  { id: 'marketing', label: 'שיווק ותוכן' },
  { id: 'audit', label: 'יומן פעולות' },
];
const USERS_PAGE_SIZE = 15;
const AUDIT_LOG_PAGE_SIZE = 20;
const THREADS_PAGE_SIZE = 10;
const GROUPS_PAGE_SIZE = 10;
const ANNOUNCEMENTS_PAGE_SIZE = 10;
const CONTENT_PAGE_SIZE = 10;
const BLOCKS_PAGE_SIZE = 10;
const BROADCASTS_PAGE_SIZE = 10;

// Stable fetch adapters for usePaginatedList: each maps its admin API call's response
// shape to the hook's generic { items, total } contract.
function fetchUsersPage({ filters, limit, offset }) {
  return getAdminUsers({ limit, offset, search: filters.search }).then((data) => ({ items: data.users, total: data.total }));
}
function fetchGroupsPage({ filters, limit, offset }) {
  return getPurchaseGroups({ status: filters.status, limit, offset }).then((data) => ({ items: data.groups, total: data.total }));
}
function fetchThreadsQueuePage({ filters, limit, offset }) {
  return getAdminForumThreads(filters.status, { limit, offset }).then((data) => ({ items: data.threads, total: data.total }));
}
function fetchAnnouncementsPage({ limit, offset }) {
  return getAdminAnnouncements({ limit, offset }).then((data) => ({ items: data.announcements, total: data.total }));
}
function fetchContentPage({ limit, offset }) {
  return getAdminCommunityContent({ limit, offset }).then((data) => ({ items: data.items, total: data.total }));
}
function fetchBlocksPage({ limit, offset }) {
  return getAdminForumBlocks({ limit, offset }).then((data) => ({ items: data.blocks, total: data.total }));
}
function fetchBroadcastsPage({ limit, offset }) {
  return getAdminBroadcasts({ limit, offset }).then((data) => ({ items: data.broadcasts, total: data.total }));
}

function AdminPage() {
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('overview');
  const { adminUser, logout: logoutAdmin } = useAdminAuth();
  const usersList = usePaginatedList({ fetchPage: fetchUsersPage, pageSize: USERS_PAGE_SIZE, initialFilters: { search: '' }, onError: setError });
  const groupsList = usePaginatedList({ fetchPage: fetchGroupsPage, pageSize: GROUPS_PAGE_SIZE, initialFilters: { status: 'active' }, onError: setError });
  const threadsQueueList = usePaginatedList({ fetchPage: fetchThreadsQueuePage, pageSize: THREADS_PAGE_SIZE, initialFilters: { status: 'pending' }, onError: setError });
  const announcementsList = usePaginatedList({ fetchPage: fetchAnnouncementsPage, pageSize: ANNOUNCEMENTS_PAGE_SIZE, onError: setError });
  const contentList = usePaginatedList({ fetchPage: fetchContentPage, pageSize: CONTENT_PAGE_SIZE, onError: setError });
  const blocksList = usePaginatedList({ fetchPage: fetchBlocksPage, pageSize: BLOCKS_PAGE_SIZE, onError: setError });
  const broadcastsList = usePaginatedList({ fetchPage: fetchBroadcastsPage, pageSize: BROADCASTS_PAGE_SIZE, onError: setError });
  const [summary, setSummary] = useState({
    kpis: { totalUsers: 0, activeUsers: 0, issuedCards: 0, activeCards: 0, totalVolume: 0 },
    votes: [],
    votingOpen: false,
    banners: [],
  });
  const [showNewsletter, setShowNewsletter] = useState(false);
  const [newsletterSubject, setNewsletterSubject] = useState('');
  const [newsletterText, setNewsletterText] = useState('');
  const [newsletterDelivery, setNewsletterDelivery] = useState(null);
  const [bannerForm, setBannerForm] = useState({ title: '', placement: 'עמוד הבית', imagePath: '', imageBase64: '' });
  const [announcementForm, setAnnouncementForm] = useState({ bannerText: '', orderNo: 0 });
  const [editingAnnouncementId, setEditingAnnouncementId] = useState(null);
  const [editingAnnouncementForm, setEditingAnnouncementForm] = useState({ bannerText: '', orderNo: 0, isActive: true });
  const [groupForm, setGroupForm] = useState({ title: '', description: '', category: 'בית וגינה', region: 'כל הארץ', supplier: '', closesAt: '', inventory: '', targetPrice: '', imageBase64: '' });
  const [groupTab, setGroupTab] = useState('active');
  const [editingGroupId, setEditingGroupId] = useState(null);
  const [editingGroupForm, setEditingGroupForm] = useState({ title: '', description: '', category: '', region: '', supplier: '', closesAt: '', inventory: '', targetPrice: '', imageBase64: '', imageUrl: '' });
  const [viewingOrdersGroupId, setViewingOrdersGroupId] = useState(null);
  const [groupOrders, setGroupOrders] = useState([]);
  const [groupOrdersLoading, setGroupOrdersLoading] = useState(false);
  const [postFilter, setPostFilter] = useState('all');
  const [userQuery, setUserQuery] = useState('');
  const [auditLogs, setAuditLogs] = useState([]);
  const [auditLogsCursor, setAuditLogsCursor] = useState(null);
  const [auditLogsLoadingMore, setAuditLogsLoadingMore] = useState(false);
  const [forumThreadStatusFilter, setForumThreadStatusFilter] = useState('pending');
  const [blockForm, setBlockForm] = useState({ userId: '', blockType: 'temporary', endsAt: '', reasonText: '', scope: 'forum' });
  const [contentForm, setContentForm] = useState({ itemType: 'article', title: '', text: '', imageBase64: '' });
  const [editingThreadId, setEditingThreadId] = useState(null);
  const [editingThreadForm, setEditingThreadForm] = useState({ title: '', text: '', categoryId: '', keywords: '' });
  const [editingBlockId, setEditingBlockId] = useState(null);
  const [editingBlockForm, setEditingBlockForm] = useState({ blockType: 'temporary', endsAt: '', reasonText: '', scope: 'forum' });
  const [editingContentId, setEditingContentId] = useState(null);
  const [editingContentForm, setEditingContentForm] = useState({ itemType: 'article', title: '', text: '', orderNo: 0, imageLink: '', imageBase64: '' });
  const [banHistoryUserId, setBanHistoryUserId] = useState(null);
  const [banHistory, setBanHistory] = useState([]);
  const [banHistoryLoading, setBanHistoryLoading] = useState(false);
  const [quickBlockThreadId, setQuickBlockThreadId] = useState(null);
  const [quickBlockForm, setQuickBlockForm] = useState({ scope: 'forum', blockType: 'temporary', endsAt: '', reasonText: '' });
  const [viewingRepliesThreadId, setViewingRepliesThreadId] = useState(null);
  const [threadReplies, setThreadReplies] = useState([]);
  const [threadRepliesLoading, setThreadRepliesLoading] = useState(false);
  useEffect(() => {
    async function loadAdmin() {
      try {
        setLoading(true);
        const [summaryData, auditData] = await Promise.all([
          getAdminSummary(),
          getAdminAuditLogs({ limit: AUDIT_LOG_PAGE_SIZE }),
        ]);
        setSummary(summaryData);
        setAuditLogs(auditData.logs || []);
        setAuditLogsCursor(auditData.nextCursor ?? null);
        await Promise.all([
          usersList.load({ search: '' }),
          groupsList.load({ status: 'active' }),
          threadsQueueList.load({ status: 'pending' }),
          announcementsList.load(),
          contentList.load(),
          blocksList.load(),
          broadcastsList.load(),
        ]);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }

    loadAdmin();
  }, []);

  // Server-side search: refetch the first page of users whenever the query changes (skip the redundant call on mount)
  const isFirstUserQueryRun = useRef(true);
  useEffect(() => {
    if (isFirstUserQueryRun.current) {
      isFirstUserQueryRun.current = false;
      return undefined;
    }
    const timer = window.setTimeout(() => {
      usersList.load({ search: userQuery });
    }, 350);
    return () => window.clearTimeout(timer);
  }, [userQuery]);

  useEffect(() => {
    if (!error) return undefined;
    const timer = window.setTimeout(() => setError(''), 7000);
    return () => window.clearTimeout(timer);
  }, [error]);

  async function refreshUsersAndSummary() {
    const [summaryData, auditData] = await Promise.all([
      getAdminSummary(),
      getAdminAuditLogs({ limit: AUDIT_LOG_PAGE_SIZE }),
    ]);
    setSummary(summaryData);
    setAuditLogs(auditData.logs || []);
    setAuditLogsCursor(auditData.nextCursor ?? null);
    await Promise.all([
      usersList.load({ search: userQuery }),
      groupsList.load({ status: groupTab }),
      threadsQueueList.load({ status: forumThreadStatusFilter }),
      announcementsList.load(),
      contentList.load(),
      blocksList.load(),
      broadcastsList.load(),
    ]);
  }

  async function loadMoreAuditLogs() {
    if (auditLogsLoadingMore || !auditLogsCursor) return;
    setAuditLogsLoadingMore(true);
    try {
      const data = await getAdminAuditLogs({ limit: AUDIT_LOG_PAGE_SIZE, beforeId: auditLogsCursor });
      setAuditLogs((current) => [...current, ...(data.logs || [])]);
      setAuditLogsCursor(data.nextCursor ?? null);
    } catch (err) {
      setError(err.message);
    } finally {
      setAuditLogsLoadingMore(false);
    }
  }

  async function handleGroupTabChange(nextTab) {
    if (nextTab === groupTab) return;
    setGroupTab(nextTab);
    setViewingOrdersGroupId(null);
    await groupsList.load({ status: nextTab });
  }

  async function handleForumStatusFilterChange(nextStatus) {
    setForumThreadStatusFilter(nextStatus);
    await threadsQueueList.load({ status: nextStatus });
  }

  async function handleForumThreadDecision(threadId, status) {
    try {
      await updateAdminForumThread(threadId, { status });
      await refreshUsersAndSummary();
    } catch (err) {
      setError(err.message);
    }
  }

  function startThreadEdit(thread) {
    setEditingThreadId(thread.id);
    setEditingThreadForm({
      title: thread.title || '',
      text: thread.text || '',
      categoryId: String(thread.categoryId || ''),
      keywords: Array.isArray(thread.keywords) ? thread.keywords.join(', ') : String(thread.keywords || ''),
    });
  }

  async function saveThreadEdit(threadId) {
    try {
      await updateAdminForumThread(threadId, {
        title: editingThreadForm.title,
        text: editingThreadForm.text,
        categoryId: Number(editingThreadForm.categoryId || 0),
        keywords: editingThreadForm.keywords.split(',').map((item) => item.trim()).filter(Boolean).slice(0, 3),
      });
      setEditingThreadId(null);
      await refreshUsersAndSummary();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleForumBlockSubmit(event) {
    event.preventDefault();
    if (!blockForm.reasonText.trim()) {
      setError('יש לציין סיבת חסימה');
      return;
    }
    try {
      await createAdminForumBlock({
        userId: Number(blockForm.userId),
        blockType: blockForm.blockType,
        endsAt: blockForm.blockType === 'temporary' ? blockForm.endsAt : null,
        reasonText: blockForm.reasonText,
        scope: blockForm.scope,
      });
      setBlockForm({ userId: '', blockType: 'temporary', endsAt: '', reasonText: '', scope: 'forum' });
      await refreshUsersAndSummary();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleCancelBlock(blockId) {
    try {
      await cancelAdminForumBlock(blockId);
      await refreshUsersAndSummary();
    } catch (err) {
      setError(err.message);
    }
  }

  function startBlockEdit(block) {
    setEditingBlockId(block.id);
    setEditingBlockForm({
      blockType: block.blockType || 'temporary',
      endsAt: block.endsAt ? String(block.endsAt).slice(0, 16) : '',
      reasonText: block.reasonText || '',
      scope: block.scope || 'forum',
    });
  }

  async function saveBlockEdit(blockId) {
    try {
      await updateAdminForumBlock(blockId, {
        blockType: editingBlockForm.blockType,
        endsAt: editingBlockForm.blockType === 'temporary' ? editingBlockForm.endsAt : null,
        reasonText: editingBlockForm.reasonText,
        scope: editingBlockForm.scope,
      });
      setEditingBlockId(null);
      await refreshUsersAndSummary();
    } catch (err) {
      setError(err.message);
    }
  }

  async function toggleBanHistory(userId) {
    if (banHistoryUserId === userId) {
      setBanHistoryUserId(null);
      return;
    }
    setBanHistoryUserId(userId);
    setBanHistoryLoading(true);
    try {
      const data = await getUserBanHistory(userId);
      setBanHistory(data.blocks || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setBanHistoryLoading(false);
    }
  }

  function openQuickBlock(thread) {
    setQuickBlockThreadId(quickBlockThreadId === thread.id ? null : thread.id);
    setQuickBlockForm({ scope: 'forum', blockType: 'temporary', endsAt: '', reasonText: '' });
  }

  async function submitQuickBlock(thread) {
    if (!thread.authorId) {
      setError('לא ניתן לזהות את כותב האשכול לצורך חסימה');
      return;
    }
    if (!quickBlockForm.reasonText.trim()) {
      setError('יש לציין סיבת חסימה');
      return;
    }
    try {
      await createAdminForumBlock({
        userId: thread.authorId,
        blockType: quickBlockForm.blockType,
        endsAt: quickBlockForm.blockType === 'temporary' ? quickBlockForm.endsAt : null,
        reasonText: quickBlockForm.reasonText,
        scope: quickBlockForm.scope,
      });
      setQuickBlockThreadId(null);
      await refreshUsersAndSummary();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleThreadDelete(threadId) {
    const confirmed = window.confirm('למחוק את האשכול?');
    if (!confirmed) {
      return;
    }
    await handleForumThreadDecision(threadId, 'deleted');
  }

  async function toggleThreadReplies(threadId) {
    if (viewingRepliesThreadId === threadId) {
      setViewingRepliesThreadId(null);
      return;
    }
    setViewingRepliesThreadId(threadId);
    setThreadRepliesLoading(true);
    try {
      const data = await getAdminForumThreadReplies(threadId);
      setThreadReplies(data.replies || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setThreadRepliesLoading(false);
    }
  }

  async function handleReplyDelete(replyId) {
    const confirmed = window.confirm('למחוק את התגובה?');
    if (!confirmed) {
      return;
    }
    try {
      await deleteAdminForumReply(replyId);
      setThreadReplies((current) => current.filter((reply) => reply.id !== replyId));
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleContentSubmit(event) {
    event.preventDefault();
    try {
      await createAdminCommunityContent(contentForm);
      setContentForm({ itemType: 'article', title: '', text: '', imageBase64: '' });
      await refreshUsersAndSummary();
    } catch (err) {
      setError(err.message);
    }
  }

  function handleContentImageFileChange(event) {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setContentForm((current) => ({ ...current, imageBase64: String(reader.result || '') }));
    };
    reader.readAsDataURL(file);
  }

  async function handleContentToggle(item) {
    try {
      await updateAdminCommunityContent(item.id, { isActive: !item.isActive });
      await refreshUsersAndSummary();
    } catch (err) {
      setError(err.message);
    }
  }

  function startContentEdit(item) {
    setEditingContentId(item.id);
    setEditingContentForm({
      itemType: item.itemType || 'article',
      title: item.title || '',
      text: item.text || '',
      orderNo: Number(item.orderNo || 0),
      imageLink: item.imageLink || '',
      imageBase64: '',
    });
  }

  function handleEditingContentImageFileChange(event) {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setEditingContentForm((current) => ({ ...current, imageBase64: String(reader.result || '') }));
    };
    reader.readAsDataURL(file);
  }

  async function saveContentEdit(itemId) {
    try {
      await updateAdminCommunityContent(itemId, editingContentForm);
      setEditingContentId(null);
      await refreshUsersAndSummary();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleContentDelete(itemId) {
    const confirmed = window.confirm('למחוק את פריט התוכן?');
    if (!confirmed) {
      return;
    }
    try {
      await deleteAdminCommunityContent(itemId);
      await refreshUsersAndSummary();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handlePostStatus(postId, status) {
    try {
      await updateAdminPost(postId, { status });
      await refreshUsersAndSummary();
    } catch (err) {
      setError(err.message);
    }
  }

  async function exportToExcel() {
    let cardOrders = [];
    let allUsers = usersList.items;
    try {
      const [ordersData, usersData] = await Promise.all([getAdminCardOrders(), getAdminUsers()]);
      cardOrders = ordersData.orders || [];
      allUsers = usersData.users || [];
    } catch (err) {
      setError(err.message);
      return;
    }
    const workbook = XLSX.utils.book_new();
    const cardRows = cardOrders.map((order) => ({
      מזהה_הזמנה: order.id,
      סטטוס: order.paymentStatus,
      מספר_כרטיס: order.cardNumber || '',
      סוג_כרטיס: order.cardTitle,
      שם_בעל_הכרטיס: order.holderName,
      תעודת_זהות_בעל_הכרטיס: order.holderIdNumber,
      כתובת_בעל_הכרטיס: order.holderAddress,
      טלפון_בעל_הכרטיס: order.holderPhone,
      מייל_בעל_הכרטיס: order.holderEmail,
      שם_על_הכרטיס: order.holderCardName,
      שם_המזמין: order.purchaserName,
      טלפון_המזמין: order.purchaserPhone,
      מייל_המזמין: order.purchaserEmail,
      קבלת_הכרטיס: order.deliveryMethod === 'home_delivery' ? 'משלוח עד הבית' : 'איסוף מנקודת חלוקה',
      נקודת_חלוקה: order.pickupPoint || '',
      מחיר_כרטיס: order.cardPrice,
      דמי_משלוח: order.shippingFee,
      סהכ: order.totalAmount,
      אסמכתת_תשלום: order.paymentReference || '',
      תאריך_הזמנה: order.createdAt,
      תאריך_תשלום: order.paidAt || '',
    }));
    const cardsSheet = XLSX.utils.json_to_sheet(cardRows);
    XLSX.utils.book_append_sheet(workbook, cardsSheet, 'כל הכרטיסים');

    const usersSheet = XLSX.utils.json_to_sheet(allUsers.map((user) => ({
      מזהה_משתמש: user.id,
      שם: user.name,
      אימייל: user.email,
      טלפון: user.phone || '',
      תעודת_זהות: user.idNumber || '',
      כתובת: user.address || '',
      סטטוס: user.status,
      יתרה: user.balance,
      מספר_כרטיס: user.cardNumber || '',
      שם_על_הכרטיס: user.cardName || '',
      תפקיד: user.role,
    })));
    XLSX.utils.book_append_sheet(workbook, usersSheet, 'משתמשים');
    XLSX.writeFile(workbook, 'hayitron-admin-cards.xlsx');
  }

  async function handleUserStatus(userId, nextStatus) {
    try {
      await updateAdminUser(userId, { status: nextStatus });
      if (nextStatus === 'active') {
        const history = await getUserBanHistory(userId).catch(() => ({ blocks: [] }));
        const activeAccountBlocks = (history.blocks || []).filter((block) => block.scope === 'account' && !block.cancelledAt);
        await Promise.all(activeAccountBlocks.map((block) => cancelAdminForumBlock(block.id).catch(() => {})));
      }
      await refreshUsersAndSummary();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleCredit(userId) {
    const value = window.prompt('סכום זיכוי ידני בש"ח', '50');
    if (!value) {
      return;
    }

    try {
      await updateAdminUser(userId, { creditAmount: Number(value) });
      await refreshUsersAndSummary();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleBannerSubmit(event) {
    event.preventDefault();
    if (!bannerForm.title.trim()) {
      return;
    }

    try {
      await createBanner(bannerForm);
      setBannerForm({ title: '', placement: 'עמוד הבית', imagePath: '', imageBase64: '' });
      await refreshUsersAndSummary();
    } catch (err) {
      setError(err.message);
    }
  }

  function handleBannerFileChange(event) {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setBannerForm((current) => ({
        ...current,
        imageBase64: String(reader.result || ''),
        imagePath: file.name,
      }));
    };
    reader.readAsDataURL(file);
  }

  async function handleBannerStatus(bannerId, status) {
    try {
      await updateBanner(bannerId, { status });
      await refreshUsersAndSummary();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleAnnouncementSubmit(event) {
    event.preventDefault();
    if (!announcementForm.bannerText.trim()) {
      return;
    }

    try {
      await createAdminAnnouncement({ bannerText: announcementForm.bannerText, orderNo: Number(announcementForm.orderNo || 0) });
      setAnnouncementForm({ bannerText: '', orderNo: 0 });
      await refreshUsersAndSummary();
    } catch (err) {
      setError(err.message);
    }
  }

  function startAnnouncementEdit(announcement) {
    setEditingAnnouncementId(announcement.id);
    setEditingAnnouncementForm({
      bannerText: announcement.bannerText || '',
      orderNo: Number(announcement.orderNo || 0),
      isActive: Boolean(announcement.isActive),
    });
  }

  async function saveAnnouncementEdit(announcementId) {
    try {
      await updateAdminAnnouncement(announcementId, editingAnnouncementForm);
      setEditingAnnouncementId(null);
      await refreshUsersAndSummary();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleAnnouncementToggle(announcement) {
    try {
      await updateAdminAnnouncement(announcement.id, { isActive: !announcement.isActive });
      await refreshUsersAndSummary();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleAnnouncementDelete(announcementId) {
    const confirmed = window.confirm('למחוק את ההודעה?');
    if (!confirmed) {
      return;
    }
    try {
      await deleteAdminAnnouncement(announcementId);
      await refreshUsersAndSummary();
    } catch (err) {
      setError(err.message);
    }
  }

  async function sendNewsletter() {
    if (!newsletterSubject.trim() || !newsletterText.trim()) {
      return;
    }

    try {
      const result = await createBroadcast({ subject: newsletterSubject, body: newsletterText });
      setNewsletterDelivery(result.delivery || null);
      setNewsletterSubject('');
      setNewsletterText('');
      setShowNewsletter(false);
      await refreshUsersAndSummary();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleGroupSubmit(event) {
    event.preventDefault();
    if (!groupForm.title.trim()) {
      return;
    }

    try {
      await createPurchaseGroup({ ...groupForm, status: 'draft' });
      setGroupForm({ title: '', description: '', category: 'בית וגינה', region: 'כל הארץ', supplier: '', closesAt: '', inventory: '', targetPrice: '', imageBase64: '' });
      await refreshUsersAndSummary();
    } catch (err) {
      setError(err.message);
    }
  }

  function handleGroupImageFileChange(event) {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setGroupForm((current) => ({ ...current, imageBase64: String(reader.result || '') }));
    };
    reader.readAsDataURL(file);
  }

  async function handleGroupStatus(groupId, nextStatus) {
    try {
      await updatePurchaseGroup(groupId, { status: nextStatus });
      if (viewingOrdersGroupId === groupId) {
        setViewingOrdersGroupId(null);
      }
      await refreshUsersAndSummary();
    } catch (err) {
      setError(err.message);
    }
  }

  function startGroupEdit(group) {
    setEditingGroupId(group.id);
    setEditingGroupForm({
      title: group.title || group.name || '',
      description: group.description || '',
      category: group.category || '',
      region: group.region || 'כל הארץ',
      supplier: group.supplier || '',
      closesAt: group.closesAt ? String(group.closesAt).slice(0, 10) : '',
      inventory: String(group.inventory ?? group.quantityMax ?? ''),
      targetPrice: String(group.targetPrice ?? ''),
      imageBase64: '',
      imageUrl: group.imageUrl || '',
    });
  }

  function handleEditingGroupFileChange(event) {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setEditingGroupForm((current) => ({ ...current, imageBase64: String(reader.result || '') }));
    };
    reader.readAsDataURL(file);
  }

  async function saveGroupEdit(groupId) {
    try {
      await updatePurchaseGroup(groupId, editingGroupForm);
      setEditingGroupId(null);
      await refreshUsersAndSummary();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleGroupDelete(group) {
    const confirmed = window.confirm(`למחוק את קבוצת הרכישה "${group.title || group.name}"? אם יש נרשמים לקבוצה היא תועבר לארכיון במקום מחיקה.`);
    if (!confirmed) {
      return;
    }
    try {
      const result = await deletePurchaseGroup(group.id);
      if (!result.deleted) {
        setError('');
        window.alert('לקבוצה זו יש נרשמים/הזמנות, ולכן היא הועברה לארכיון ולא נמחקה לצמיתות.');
      }
      if (viewingOrdersGroupId === group.id) {
        setViewingOrdersGroupId(null);
      }
      await refreshUsersAndSummary();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleToggleGroupOrders(groupId) {
    if (viewingOrdersGroupId === groupId) {
      setViewingOrdersGroupId(null);
      return;
    }
    setViewingOrdersGroupId(groupId);
    setGroupOrdersLoading(true);
    try {
      const data = await getPurchaseGroupOrders(groupId);
      setGroupOrders(data.orders || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setGroupOrdersLoading(false);
    }
  }

  function exportGroupOrdersToExcel(group) {
    const rows = groupOrders.map((order) => ({
      מזהה_הזמנה: order.id,
      שם_רוכש: order.buyerName || order.buyername || '',
      טלפון: order.buyerPhone || order.buyerphone || '',
      אימייל: order.buyerEmail || order.buyeremail || '',
      סטטוס_תשלום: order.paymentStatus || order.paymentstatus || '',
      סכום: order.amount,
      אסמכתת_תשלום: order.paymentreference || '',
      תאריך_הזמנה: order.createdAt || order.createdat || '',
    }));
    const workbook = XLSX.utils.book_new();
    const sheet = XLSX.utils.json_to_sheet(rows);
    XLSX.utils.book_append_sheet(workbook, sheet, 'נרשמים');
    XLSX.writeFile(workbook, `purchase-group-${group.id}-orders.xlsx`);
  }

  const GROUP_TABS = [
    { id: 'active', label: 'פעילות' },
    { id: 'closed', label: 'סגורות / בדיעבד' },
    { id: 'draft', label: 'טיוטות / עתידיות' },
    { id: 'archived', label: 'ארכיון' },
  ];

  function matchesGroupTab(group, tab) {
    const status = String(group.status || 'draft');
    if (tab === 'active') return status === 'active';
    if (tab === 'closed') return status === 'closed' || status === 'sold_out';
    if (tab === 'draft') return status === 'draft';
    if (tab === 'archived') return status === 'archived';
    return true;
  }

  const groupStatusLabels = {
    draft: 'טיוטה',
    active: 'פעיל',
    sold_out: 'אזל המלאי',
    closed: 'סגור',
    archived: 'בארכיון',
  };

  const filteredGroups = groupsList.items.filter((group) => matchesGroupTab(group, groupTab));

  if (loading) {
    return <section className="section-pad"><div className="container">טוען נתוני ניהול...</div></section>;
  }

  const filteredUsers = usersList.items.filter((user) => {
    const query = userQuery.trim();
    if (!query) {
      return true;
    }
    return user.name.includes(query) || user.email.includes(query) || String(user.cardNumber || '').includes(query);
  });

  const filteredPosts = summary.posts.filter((post) => postFilter === 'all' || post.status === postFilter);

  return (
    <>
      {error ? (
        <div className="admin-toast-error" role="alert" aria-live="assertive">
          <div>
            <strong>שגיאה</strong>
            <span>{error}</span>
          </div>
          <button type="button" onClick={() => setError('')} aria-label="סגירת הודעת שגיאה">×</button>
        </div>
      ) : null}
      <section style={{ background: 'var(--ink)', color: 'white', padding: '3.5rem 0' }}>
        <div className="container" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <h2 className="font-display" style={{ margin: 0, color: 'white' }}>לוח ניהול מערכת</h2>
            <p style={{ color: 'rgba(255,255,255,0.6)', margin: '0.5rem 0 0' }}>מחובר/ת כ-{adminUser?.email}</p>
          </div>
          <button className="btn-ghost" type="button" onClick={logoutAdmin}>התנתקות</button>
        </div>
      </section>

      <section className="section-pad">
        <div className="container">
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '2rem', position: 'sticky', top: 0, zIndex: 5, background: 'var(--paper)', paddingTop: '0.5rem', paddingBottom: '0.75rem', borderBottom: '1px solid var(--line)' }}>
            {ADMIN_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={activeTab === tab.id ? 'btn-teal' : 'btn-ghost'}
                style={{ marginTop: 0 }}
              >
                {tab.label}
              </button>
            ))}
          </div>
          {newsletterDelivery ? (
            <div style={{ marginBottom: '1rem', padding: '0.85rem 1rem', borderRadius: '12px', background: 'rgba(47,111,98,0.08)' }}>
              <strong>סטטוס דיוור:</strong> {newsletterDelivery.provider === 'resend' ? `נשלח ל-${newsletterDelivery.delivered} נמענים תקינים מתוך ${newsletterDelivery.requestedRecipients || newsletterDelivery.delivered}` : `לא נשלח. חסר חיבור פעיל ל-Resend, ${newsletterDelivery.skipped} נמענים דולגו`}
              {typeof newsletterDelivery.invalidRecipients === 'number' && newsletterDelivery.invalidRecipients > 0 ? (
                <div style={{ marginTop: '0.3rem', color: 'var(--coral)' }}>זוהו {newsletterDelivery.invalidRecipients} כתובות אימייל לא תקינות ונופו אוטומטית.</div>
              ) : null}
              {newsletterDelivery.providerError ? (
                <div style={{ marginTop: '0.3rem', color: 'var(--coral)' }}>שגיאת ספק דיוור: {newsletterDelivery.providerError}</div>
              ) : null}
            </div>
          ) : null}

          {activeTab === 'overview' && (
            <AdminOverviewTab summary={summary} refreshUsersAndSummary={refreshUsersAndSummary} />
          )}

          {activeTab === 'groups' && (
            <AdminGroupsTab
              groupForm={groupForm}
              setGroupForm={setGroupForm}
              handleGroupSubmit={handleGroupSubmit}
              handleGroupImageFileChange={handleGroupImageFileChange}
              GROUP_TABS={GROUP_TABS}
              groupTab={groupTab}
              handleGroupTabChange={handleGroupTabChange}
              filteredGroups={filteredGroups}
              editingGroupId={editingGroupId}
              editingGroupForm={editingGroupForm}
              setEditingGroupForm={setEditingGroupForm}
              handleEditingGroupFileChange={handleEditingGroupFileChange}
              saveGroupEdit={saveGroupEdit}
              setEditingGroupId={setEditingGroupId}
              startGroupEdit={startGroupEdit}
              handleGroupStatus={handleGroupStatus}
              viewingOrdersGroupId={viewingOrdersGroupId}
              handleToggleGroupOrders={handleToggleGroupOrders}
              handleGroupDelete={handleGroupDelete}
              groupOrdersLoading={groupOrdersLoading}
              groupOrders={groupOrders}
              exportGroupOrdersToExcel={exportGroupOrdersToExcel}
              groupsList={groupsList}
              groupStatusLabels={groupStatusLabels}
            />
          )}

          {activeTab === 'users' && (
            <AdminUsersTab
              usersList={usersList}
              userQuery={userQuery}
              setUserQuery={setUserQuery}
              filteredUsers={filteredUsers}
              exportToExcel={exportToExcel}
              handleUserStatus={handleUserStatus}
              handleCredit={handleCredit}
              toggleBanHistory={toggleBanHistory}
              banHistoryUserId={banHistoryUserId}
              banHistoryLoading={banHistoryLoading}
              banHistory={banHistory}
            />
          )}

          {activeTab === 'forum' && (
            <AdminForumTab
              forumThreadStatusFilter={forumThreadStatusFilter}
              handleForumStatusFilterChange={handleForumStatusFilterChange}
              threadsQueueList={threadsQueueList}
              editingThreadId={editingThreadId}
              editingThreadForm={editingThreadForm}
              setEditingThreadForm={setEditingThreadForm}
              saveThreadEdit={saveThreadEdit}
              setEditingThreadId={setEditingThreadId}
              startThreadEdit={startThreadEdit}
              handleForumThreadDecision={handleForumThreadDecision}
              handleThreadDelete={handleThreadDelete}
              openQuickBlock={openQuickBlock}
              quickBlockThreadId={quickBlockThreadId}
              toggleThreadReplies={toggleThreadReplies}
              viewingRepliesThreadId={viewingRepliesThreadId}
              threadRepliesLoading={threadRepliesLoading}
              threadReplies={threadReplies}
              handleReplyDelete={handleReplyDelete}
              quickBlockForm={quickBlockForm}
              setQuickBlockForm={setQuickBlockForm}
              submitQuickBlock={submitQuickBlock}
              setQuickBlockThreadId={setQuickBlockThreadId}
              blockForm={blockForm}
              setBlockForm={setBlockForm}
              usersList={usersList}
              handleForumBlockSubmit={handleForumBlockSubmit}
              blocksList={blocksList}
              editingBlockId={editingBlockId}
              editingBlockForm={editingBlockForm}
              setEditingBlockForm={setEditingBlockForm}
              saveBlockEdit={saveBlockEdit}
              setEditingBlockId={setEditingBlockId}
              handleCancelBlock={handleCancelBlock}
              startBlockEdit={startBlockEdit}
              contentForm={contentForm}
              setContentForm={setContentForm}
              handleContentSubmit={handleContentSubmit}
              handleContentImageFileChange={handleContentImageFileChange}
              contentList={contentList}
              editingContentId={editingContentId}
              editingContentForm={editingContentForm}
              setEditingContentForm={setEditingContentForm}
              handleEditingContentImageFileChange={handleEditingContentImageFileChange}
              saveContentEdit={saveContentEdit}
              setEditingContentId={setEditingContentId}
              handleContentToggle={handleContentToggle}
              startContentEdit={startContentEdit}
              handleContentDelete={handleContentDelete}
              postFilter={postFilter}
              setPostFilter={setPostFilter}
              filteredPosts={filteredPosts}
              handlePostStatus={handlePostStatus}
              summary={summary}
            />
          )}

          {activeTab === 'marketing' && (
            <AdminMarketingTab
              bannerForm={bannerForm}
              setBannerForm={setBannerForm}
              handleBannerSubmit={handleBannerSubmit}
              handleBannerFileChange={handleBannerFileChange}
              summary={summary}
              handleBannerStatus={handleBannerStatus}
              broadcastsList={broadcastsList}
              announcementForm={announcementForm}
              setAnnouncementForm={setAnnouncementForm}
              handleAnnouncementSubmit={handleAnnouncementSubmit}
              announcementsList={announcementsList}
              editingAnnouncementId={editingAnnouncementId}
              editingAnnouncementForm={editingAnnouncementForm}
              setEditingAnnouncementForm={setEditingAnnouncementForm}
              saveAnnouncementEdit={saveAnnouncementEdit}
              setEditingAnnouncementId={setEditingAnnouncementId}
              handleAnnouncementToggle={handleAnnouncementToggle}
              startAnnouncementEdit={startAnnouncementEdit}
              handleAnnouncementDelete={handleAnnouncementDelete}
              showNewsletter={showNewsletter}
              setShowNewsletter={setShowNewsletter}
              newsletterSubject={newsletterSubject}
              setNewsletterSubject={setNewsletterSubject}
              newsletterText={newsletterText}
              setNewsletterText={setNewsletterText}
              sendNewsletter={sendNewsletter}
            />
          )}

          {activeTab === 'audit' && (
            <AdminAuditTab
              auditLogs={auditLogs}
              auditLogsCursor={auditLogsCursor}
              loadMoreAuditLogs={loadMoreAuditLogs}
              auditLogsLoadingMore={auditLogsLoadingMore}
            />
          )}
        </div>
      </section>
    </>
  );
}

export default AdminPage;
