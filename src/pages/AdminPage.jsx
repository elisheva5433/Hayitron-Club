import { Fragment, useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAdminAuth } from '../context/AdminAuthContext';
import AdminRecordsPanel from '../components/AdminRecordsPanel';
import {
  createBanner,
  createBroadcast,
  createAdminAnnouncement,
  createAdminCommunityContent,
  deleteAdminCommunityContent,
  createAdminForumBlock,
  createAdminVotingRound,
  createAdminVotingCandidate,
  createPurchaseGroup,
  deletePurchaseGroup,
  deleteAdminAnnouncement,
  deleteAdminForumReply,
  deleteAdminVotingRound,
  deleteAdminVotingCandidate,
  getAdminAnnouncements,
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
  getAdminVotingRounds,
  updateAdminAnnouncement,
  updateAdminCommunityContent,
  updateAdminForumThread,
  updateAdminForumBlock,
  updateAdminPost,
  updateAdminUser,
  updateBanner,
  updatePurchaseGroup,
  updateVotingWindow,
  updateAdminVotingRound,
  updateAdminVotingCandidate,
  cancelAdminForumBlock,
} from '../services/api';
import * as XLSX from 'xlsx';

const CHART_COLORS = ['#2f6f62', '#c9a050', '#c1483d', '#6c7a9a', '#184f41'];

const VOTING_STATUS_LABELS = {
  draft: 'טיוטה',
  active: 'פעיל',
  closed: 'סגור',
  canceled: 'מבוטל',
  archived: 'מבוטל',
  open: 'פעיל',
};

function getNextMonthValue() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 2).padStart(2, '0')}`;
}

function getDefaultVotingEndDate(monthValue = getNextMonthValue()) {
  const [year, month] = String(monthValue || '').split('-').map(Number);
  const safeYear = Number.isInteger(year) ? year : new Date().getFullYear();
  const safeMonthIndex = Number.isInteger(month) ? month - 1 : new Date().getMonth();
  const endDate = new Date(safeYear, safeMonthIndex, 25);
  return endDate.toISOString().slice(0, 10);
}

function AdminPage() {
  const [users, setUsers] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const { adminUser, logout: logoutAdmin } = useAdminAuth();
  const [summary, setSummary] = useState({
    kpis: { totalUsers: 0, activeUsers: 0, issuedCards: 0, activeCards: 0, totalVolume: 0 },
    votes: [],
    votingOpen: false,
    banners: [],
    broadcasts: [],
  });
  const [showNewsletter, setShowNewsletter] = useState(false);
  const [newsletterSubject, setNewsletterSubject] = useState('');
  const [newsletterText, setNewsletterText] = useState('');
  const [newsletterDelivery, setNewsletterDelivery] = useState(null);
  const [bannerForm, setBannerForm] = useState({ title: '', placement: 'עמוד הבית', imagePath: '', imageBase64: '' });
  const [announcements, setAnnouncements] = useState([]);
  const [announcementForm, setAnnouncementForm] = useState({ bannerText: '', orderNo: 0 });
  const [editingAnnouncementId, setEditingAnnouncementId] = useState(null);
  const [editingAnnouncementForm, setEditingAnnouncementForm] = useState({ bannerText: '', orderNo: 0, isActive: true });
  const [groups, setGroups] = useState([]);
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
  const [cardOrders, setCardOrders] = useState([]);
  const [forumThreadsQueue, setForumThreadsQueue] = useState([]);
  const [forumThreadStatusFilter, setForumThreadStatusFilter] = useState('pending');
  const [forumBlocks, setForumBlocks] = useState([]);
  const [contentItems, setContentItems] = useState([]);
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
  const [votingRounds, setVotingRounds] = useState([]);
  const [votingRoundTab, setVotingRoundTab] = useState('work');
  const [votingRoundSearch, setVotingRoundSearch] = useState('');
  const [showCanceledCandidatesByRound, setShowCanceledCandidatesByRound] = useState({});
  const [newRoundForm, setNewRoundForm] = useState({ title: 'הצבעת מוצר לחודש הבא', targetMonth: getNextMonthValue(), endsAt: getDefaultVotingEndDate() });
  const [candidateForms, setCandidateForms] = useState({});
  const [editingCandidateId, setEditingCandidateId] = useState(null);
  const [editingCandidateForm, setEditingCandidateForm] = useState({ name: '', imageLink: '', imageBase64: '', currentPrice: '' });

  useEffect(() => {
    async function loadAdmin() {
      try {
        setLoading(true);
        const [summaryData, usersData, auditData, ordersData] = await Promise.all([
          getAdminSummary(),
          getAdminUsers(),
          getAdminAuditLogs(80),
          getAdminCardOrders(),
        ]);
        setSummary(summaryData);
        setUsers(usersData.users || []);
        setAuditLogs(auditData.logs || []);
        setCardOrders(ordersData.orders || []);
        const groupsData = await getPurchaseGroups();
        setGroups(groupsData.groups || []);
        const [threadsQueueData, blocksData, contentData] = await Promise.all([
          getAdminForumThreads('pending'),
          getAdminForumBlocks(),
          getAdminCommunityContent(),
        ]);
        setForumThreadsQueue(threadsQueueData.threads || []);
        setForumBlocks(blocksData.blocks || []);
        setContentItems(contentData.items || []);
        const announcementsData = await getAdminAnnouncements();
        setAnnouncements(announcementsData.announcements || []);
        const votingRoundsData = await getAdminVotingRounds({ status: 'work' });
        setVotingRounds(votingRoundsData.rounds || []);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }

    loadAdmin();
  }, []);

  useEffect(() => {
    if (!error) return undefined;
    const timer = window.setTimeout(() => setError(''), 7000);
    return () => window.clearTimeout(timer);
  }, [error]);

  useEffect(() => {
    let mounted = true;
    getAdminVotingRounds({ status: votingRoundTab, query: votingRoundSearch })
      .then((data) => {
        if (mounted) setVotingRounds(data.rounds || []);
      })
      .catch((err) => {
        if (mounted) setError(err.message);
      });
    return () => {
      mounted = false;
    };
  }, [votingRoundTab, votingRoundSearch]);

  async function refreshUsersAndSummary() {
    const [summaryData, usersData, auditData, ordersData] = await Promise.all([
      getAdminSummary(),
      getAdminUsers(),
      getAdminAuditLogs(80),
      getAdminCardOrders(),
    ]);
    setSummary(summaryData);
    setUsers(usersData.users || []);
    setAuditLogs(auditData.logs || []);
    setCardOrders(ordersData.orders || []);
    const groupsData = await getPurchaseGroups();
    setGroups(groupsData.groups || []);
    const [threadsQueueData, blocksData, contentData] = await Promise.all([
      getAdminForumThreads(forumThreadStatusFilter),
      getAdminForumBlocks(),
      getAdminCommunityContent(),
    ]);
    setForumThreadsQueue(threadsQueueData.threads || []);
    setForumBlocks(blocksData.blocks || []);
    setContentItems(contentData.items || []);
    const announcementsData = await getAdminAnnouncements();
    setAnnouncements(announcementsData.announcements || []);
    const votingRoundsData = await getAdminVotingRounds({ status: votingRoundTab, query: votingRoundSearch });
    setVotingRounds(votingRoundsData.rounds || []);
  }

  async function handleForumStatusFilterChange(nextStatus) {
    setForumThreadStatusFilter(nextStatus);
    try {
      const queueData = await getAdminForumThreads(nextStatus);
      setForumThreadsQueue(queueData.threads || []);
    } catch (err) {
      setError(err.message);
    }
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

  function exportToExcel() {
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

    const usersSheet = XLSX.utils.json_to_sheet(users.map((user) => ({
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

  async function handleVotingToggle() {
    try {
      await updateVotingWindow(!summary.votingOpen);
      await refreshUsersAndSummary();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleCreateVotingRound(event) {
    event.preventDefault();
    if (!newRoundForm.title.trim() || !newRoundForm.endsAt) {
      setError('יש להזין כותרת ותאריך סיום לסבב הצבעה');
      return;
    }
    try {
      await createAdminVotingRound(newRoundForm);
      const nextMonth = getNextMonthValue();
      setNewRoundForm({ title: 'הצבעת מוצר לחודש הבא', targetMonth: nextMonth, endsAt: getDefaultVotingEndDate(nextMonth) });
      await refreshUsersAndSummary();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleVotingRoundStatus(roundId, status) {
    try {
      await updateAdminVotingRound(roundId, { status });
      await refreshUsersAndSummary();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleVotingRoundDelete(round) {
    const isDraft = round.status === 'draft';
    const confirmed = window.confirm(isDraft ? `למחוק את סבב ההצבעה "${round.title}"?` : `לא ניתן למחוק סבב שאינו טיוטה. להעביר את "${round.title}" למצב מבוטל?`);
    if (!confirmed) {
      return;
    }
    try {
      await deleteAdminVotingRound(round.id);
      await refreshUsersAndSummary();
    } catch (err) {
      setError(err.message);
      window.alert(err.message);
    }
  }

  function getCandidateForm(roundId) {
    return candidateForms[roundId] || { name: '', imageLink: '', imageBase64: '', currentPrice: '' };
  }

  function updateCandidateForm(roundId, patch) {
    setCandidateForms((current) => ({ ...current, [roundId]: { ...getCandidateForm(roundId), ...patch } }));
  }

  function handleCandidateFileChange(roundId, event) {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      updateCandidateForm(roundId, { imageBase64: String(reader.result || '') });
    };
    reader.readAsDataURL(file);
  }

  async function handleCandidateSubmit(event, roundId) {
    event.preventDefault();
    const form = getCandidateForm(roundId);
    if (!form.name.trim()) {
      return;
    }
    try {
      await createAdminVotingCandidate(roundId, form);
      setCandidateForms((current) => ({ ...current, [roundId]: { name: '', imageLink: '', imageBase64: '', currentPrice: '' } }));
      await refreshUsersAndSummary();
    } catch (err) {
      setError(err.message);
    }
  }

  function startCandidateEdit(candidate) {
    setEditingCandidateId(candidate.id);
    setEditingCandidateForm({
      name: candidate.name || '',
      imageLink: candidate.imageLink || '',
      imageBase64: '',
      currentPrice: candidate.currentPrice || '',
    });
  }

  function handleEditingCandidateFileChange(event) {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setEditingCandidateForm((current) => ({ ...current, imageBase64: String(reader.result || '') }));
    };
    reader.readAsDataURL(file);
  }

  async function saveCandidateEdit(candidateId) {
    try {
      await updateAdminVotingCandidate(candidateId, editingCandidateForm);
      setEditingCandidateId(null);
      await refreshUsersAndSummary();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleCandidateDelete(candidateId) {
    const confirmed = window.confirm('למחוק את המועמד?');
    if (!confirmed) {
      return;
    }
    try {
      await deleteAdminVotingCandidate(candidateId);
      await refreshUsersAndSummary();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleCandidateRestore(candidateId) {
    try {
      await updateAdminVotingCandidate(candidateId, { status: 'active' });
      await refreshUsersAndSummary();
    } catch (err) {
      setError(err.message);
    }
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
      שם_רוכש: order.buyername,
      טלפון: order.buyerphone,
      אימייל: order.buyeremail,
      סטטוס_תשלום: order.paymentstatus,
      סכום: order.amount,
      אסמכתת_תשלום: order.paymentreference || '',
      תאריך_הזמנה: order.createdat,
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

  const filteredGroups = groups.filter((group) => matchesGroupTab(group, groupTab));

  const VOTING_ROUND_TABS = [
    { id: 'work', label: 'פעילים וטיוטות', match: (round) => ['active', 'draft'].includes(round.status) },
    { id: 'active', label: 'פעילים', match: (round) => round.status === 'active' },
    { id: 'draft', label: 'טיוטות', match: (round) => round.status === 'draft' },
    { id: 'closed', label: 'סגורים', match: (round) => round.status === 'closed' },
    { id: 'canceled', label: 'מבוטלים', match: (round) => round.status === 'canceled' },
    { id: 'archived', label: 'ארכיון', match: (round) => round.status === 'archived' },
  ];

  if (loading) {
    return <section className="section-pad"><div className="container">טוען נתוני ניהול...</div></section>;
  }

  const filteredUsers = users.filter((user) => {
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

          {/* KPIs */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1.5rem', marginBottom: '3rem' }}>
            <div className="card card-body">
              <div className="eyebrow" style={{ color: 'var(--teal)', marginBottom: '0.5rem' }}>משתמשים פעילים</div>
              <div className="font-num" style={{ fontSize: '2.5rem', fontWeight: 700, color: 'var(--ink)' }}>{summary.kpis.activeUsers}</div>
              <div style={{ fontSize: '0.85rem', color: 'var(--ink-soft)' }}>מתוך {summary.kpis.totalUsers} חברי מערכת</div>
            </div>
            <div className="card card-body">
              <div className="eyebrow" style={{ color: 'var(--gold-soft)', marginBottom: '0.5rem' }}>כרטיסים שהונפקו</div>
              <div className="font-num" style={{ fontSize: '2.5rem', fontWeight: 700, color: 'var(--ink)' }}>{summary.kpis.issuedCards}</div>
              <div style={{ fontSize: '0.85rem', color: 'var(--ink-soft)' }}>{summary.kpis.activeCards} כרטיסים פעילים כרגע</div>
            </div>
            <div className="card card-body">
              <div className="eyebrow" style={{ color: 'var(--coral)', marginBottom: '0.5rem' }}>סה״כ יתרות</div>
              <div className="font-num" style={{ fontSize: '2.5rem', fontWeight: 700, color: 'var(--ink)' }}>₪{summary.kpis.totalVolume}</div>
              <div style={{ fontSize: '0.85rem', color: 'var(--ink-soft)' }}>בחשבונות משתמשים</div>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '1.5rem', marginBottom: '3rem' }}>
            <div className="card card-body">
              <h3 className="font-display" style={{ marginTop: 0, marginBottom: '1rem', fontSize: '1.2rem' }}>תוצאות הצבעה מובילות</h3>
              <div style={{ display: 'grid', gap: '0.75rem' }}>
                {summary.votes.length ? summary.votes.map((vote) => (
                  <div key={vote.optionId}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
                      <span style={{ fontWeight: 600 }}>{vote.optionId}</span>
                      <span className="font-num">{vote.count}</span>
                    </div>
                    <div style={{ height: '10px', borderRadius: '999px', background: 'var(--paper-2)', overflow: 'hidden' }}>
                      <div style={{ width: `${Math.min(100, Number(vote.count) * 12)}%`, height: '100%', background: 'linear-gradient(90deg, var(--gold), var(--teal))' }} />
                    </div>
                  </div>
                )) : <div style={{ color: 'var(--ink-soft)' }}>עדיין אין נתוני הצבעה להצגה.</div>}
              </div>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '1.5rem', marginBottom: '3rem' }}>
            <div className="card card-body">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '1rem' }}>
                <h3 className="font-display" style={{ margin: 0, fontSize: '1.25rem' }}>ניהול הצבעה חודשית</h3>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                  <span style={{ fontSize: '0.85rem', color: summary.votingOpen ? 'var(--teal)' : 'var(--coral)', fontWeight: 700 }}>
                    חלון הצבעה: {summary.votingOpen ? 'פתוח' : 'סגור'}
                  </span>
                  <button className={summary.votingOpen ? 'btn-ghost' : 'btn-teal'} style={{ marginTop: 0 }} onClick={handleVotingToggle} type="button">
                    {summary.votingOpen ? 'סגור הצבעה' : 'פתח הצבעה'}
                  </button>
                </div>
              </div>
              <form onSubmit={handleCreateVotingRound} style={{ display: 'grid', gridTemplateColumns: '1.4fr 0.8fr 0.8fr auto', gap: '0.65rem', marginBottom: '1.25rem', alignItems: 'start' }}>
                <input placeholder="כותרת סבב ההצבעה" value={newRoundForm.title} onChange={(event) => setNewRoundForm((current) => ({ ...current, title: event.target.value }))} />
                <input type="month" value={newRoundForm.targetMonth} onChange={(event) => setNewRoundForm((current) => ({ ...current, targetMonth: event.target.value, endsAt: getDefaultVotingEndDate(event.target.value) }))} aria-label="חודש יעד" />
                <input type="date" value={newRoundForm.endsAt} onChange={(event) => setNewRoundForm((current) => ({ ...current, endsAt: event.target.value }))} aria-label="תאריך סיום" />
                <button className="btn-primary" type="submit" style={{ marginTop: 0 }}>צור טיוטה</button>
              </form>

              <AdminRecordsPanel
                tabs={VOTING_ROUND_TABS}
                records={votingRounds}
                activeTab={votingRoundTab}
                onTabChange={setVotingRoundTab}
                searchValue={votingRoundSearch}
                onSearchChange={setVotingRoundSearch}
                searchPlaceholder="חיפוש לפי שם סבב או חודש"
                pageSize={10}
                getRecordId={(round) => round.id}
                getRecordSearchText={(round) => `${round.title || ''} ${round.targetMonth || ''} ${(round.candidates || []).map((candidate) => candidate.name).join(' ')}`}
                renderSummary={(round) => (
                  <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
                    <div>
                      <div style={{ fontWeight: 700 }}>{round.title}</div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--ink-soft)' }}>
                        חודש יעד: {round.targetMonth || 'לא צוין'} · עד {String(round.endsAt || '').slice(0, 10)} · סטטוס: {VOTING_STATUS_LABELS[round.status] || round.status}
                      </div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--ink-soft)' }}>
                        {(round.candidates || []).filter((candidate) => candidate.status !== 'canceled').length} מועמדים פעילים · {(round.candidates || []).reduce((sum, candidate) => sum + Number(candidate.voteCount || 0), 0)} קולות
                        {round.winningOptionId ? ` · זוכה: ${round.candidates.find((candidate) => candidate.optionId === round.winningOptionId)?.name || round.winningOptionId}` : ''}
                      </div>
                    </div>
                    <span className="tag">לחצו לפתיחה</span>
                  </div>
                )}
                renderDetails={(round) => {
                  const showCanceled = Boolean(showCanceledCandidatesByRound[round.id]);
                  const candidatesToShow = showCanceled ? round.candidates : (round.candidates || []).filter((candidate) => candidate.status !== 'canceled');
                  return (
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '0.75rem' }}>
                      <div>
                        <div style={{ fontSize: '0.8rem', color: 'var(--ink-soft)' }}>
                          ניתן לשנות בחירה עד סגירת הסבב
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                        {round.status !== 'active' && round.status !== 'closed' && round.status !== 'canceled' ? (
                          <button className="btn-teal" style={{ marginTop: 0, fontSize: '0.8rem' }} type="button" onClick={() => handleVotingRoundStatus(round.id, 'active')}>פתח סבב זה</button>
                        ) : round.status === 'active' ? (
                          <button className="btn-ghost" style={{ marginTop: 0, fontSize: '0.8rem' }} type="button" onClick={() => handleVotingRoundStatus(round.id, 'closed')}>סגור הצבעה</button>
                        ) : round.status === 'closed' && new Date(round.endsAt) > new Date() ? (
                          <button className="btn-teal" style={{ marginTop: 0, fontSize: '0.8rem' }} type="button" onClick={() => handleVotingRoundStatus(round.id, 'active')}>פתח מחדש</button>
                        ) : (
                          null
                        )}
                        {round.status !== 'closed' ? (
                          <button className="btn-ghost" style={{ marginTop: 0, fontSize: '0.8rem', color: 'var(--coral)' }} type="button" onClick={() => handleVotingRoundDelete(round)}>{round.status === 'draft' ? 'מחיקה' : 'ביטול'}</button>
                        ) : null}
                      </div>
                    </div>

                    <div style={{ display: 'grid', gap: '0.6rem', marginBottom: '0.75rem' }}>
                      {(round.candidates || []).some((candidate) => candidate.status === 'canceled') ? (
                        <button className="btn-ghost" style={{ justifySelf: 'start', marginTop: 0, fontSize: '0.78rem' }} type="button" onClick={() => setShowCanceledCandidatesByRound((current) => ({ ...current, [round.id]: !current[round.id] }))}>
                          {showCanceled ? 'הסתר מועמדים שבוטלו' : 'הצג מועמדים שבוטלו'}
                        </button>
                      ) : null}
                      {candidatesToShow.length ? candidatesToShow.map((candidate) => (
                        <div key={candidate.id} className="tile" style={{ display: 'flex', justifyContent: 'space-between', gap: '0.75rem', alignItems: 'center' }}>
                          {editingCandidateId === candidate.id ? (
                            <div style={{ display: 'grid', gap: '0.5rem', width: '100%' }}>
                              <input value={editingCandidateForm.name} onChange={(event) => setEditingCandidateForm((current) => ({ ...current, name: event.target.value }))} placeholder="שם מוצר" />
                              <input value={editingCandidateForm.currentPrice} onChange={(event) => setEditingCandidateForm((current) => ({ ...current, currentPrice: event.target.value }))} placeholder="מחיר נוכחי, לדוגמה: ₪890 במקום ₪1,450" />
                              <div>
                                <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--ink-soft)', marginBottom: '0.35rem' }}>תמונת מוצר</label>
                                <input type="file" accept="image/*" onChange={handleEditingCandidateFileChange} />
                                {(editingCandidateForm.imageBase64 || editingCandidateForm.imageLink) ? (
                                  <img src={editingCandidateForm.imageBase64 || editingCandidateForm.imageLink} alt="תצוגה מקדימה" style={{ marginTop: '0.5rem', height: '70px', borderRadius: '8px', objectFit: 'contain', background: 'var(--paper-2)' }} />
                                ) : null}
                              </div>
                              <div style={{ display: 'flex', gap: '0.5rem' }}>
                                <button className="btn-teal" style={{ marginTop: 0 }} type="button" onClick={() => saveCandidateEdit(candidate.id)}>שמור עריכה</button>
                                <button className="btn-ghost" style={{ marginTop: 0 }} type="button" onClick={() => setEditingCandidateId(null)}>בטל</button>
                              </div>
                            </div>
                          ) : (
                            <>
                              <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'center' }}>
                                {candidate.imageLink ? <img src={candidate.imageLink} alt={candidate.name} style={{ width: '46px', height: '46px', borderRadius: '8px', objectFit: 'contain', background: 'var(--paper-2)', flexShrink: 0 }} /> : null}
                                <div>
                                  <div style={{ fontWeight: 700 }}>{candidate.name}</div>
                                  <div style={{ fontSize: '0.8rem', color: 'var(--ink-soft)' }}>{candidate.currentPrice || 'ללא מחיר'} · {candidate.voteCount} קולות{candidate.status === 'canceled' ? ' · בוטל' : ''}</div>
                                </div>
                              </div>
                              <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                                {round.status === 'draft' ? (
                                  <button className="btn-primary" style={{ marginTop: 0, fontSize: '0.8rem' }} type="button" onClick={() => startCandidateEdit(candidate)}>עריכה</button>
                                ) : null}
                                {round.status === 'active' && candidate.status === 'canceled' ? (
                                  <button className="btn-teal" style={{ marginTop: 0, fontSize: '0.8rem' }} type="button" onClick={() => handleCandidateRestore(candidate.id)}>החזר לפעילות</button>
                                ) : null}
                                {round.status !== 'closed' && candidate.status !== 'canceled' ? (
                                  <button className="btn-ghost" style={{ marginTop: 0, fontSize: '0.8rem', color: 'var(--coral)' }} type="button" onClick={() => handleCandidateDelete(candidate.id)}>{round.status === 'draft' ? 'מחיקה' : 'ביטול מועמד'}</button>
                                ) : null}
                              </div>
                            </>
                          )}
                        </div>
                      )) : <div style={{ color: 'var(--ink-soft)', fontSize: '0.85rem' }}>אין עדיין מועמדים בסבב זה.</div>}
                    </div>

                    {round.status === 'draft' ? <form onSubmit={(event) => handleCandidateSubmit(event, round.id)} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr auto', gap: '0.5rem', alignItems: 'start' }}>
                      <input placeholder="שם מוצר חדש" value={getCandidateForm(round.id).name} onChange={(event) => updateCandidateForm(round.id, { name: event.target.value })} />
                      <input placeholder="מחיר נוכחי" value={getCandidateForm(round.id).currentPrice} onChange={(event) => updateCandidateForm(round.id, { currentPrice: event.target.value })} />
                      <button className="btn-teal" type="submit" style={{ marginTop: 0 }}>הוסף מועמד</button>
                      <input type="file" accept="image/*" onChange={(event) => handleCandidateFileChange(round.id, event)} style={{ gridColumn: '1 / -1' }} />
                      {getCandidateForm(round.id).imageBase64 ? (
                        <img src={getCandidateForm(round.id).imageBase64} alt="תצוגה מקדימה" style={{ height: '60px', borderRadius: '8px', objectFit: 'contain', background: 'var(--paper-2)', gridColumn: '1 / -1' }} />
                      ) : null}
                    </form> : <div style={{ color: 'var(--ink-soft)', fontSize: '0.85rem' }}>מועמדים ניתנים לעריכה רק לפני פתיחת הסבב.</div>}
                    </div>
                  );
                }}
                emptyText="אין סבבי הצבעה בתצוגה הזו."
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '1.5rem', marginBottom: '3rem' }}>
            <div className="card card-body">
              <h3 className="font-display" style={{ marginTop: 0, marginBottom: '1rem', fontSize: '1.1rem' }}>פילוח עסקאות לפי קטגוריה</h3>
              <div style={{ width: '100%', height: '250px' }}>
                <ResponsiveContainer>
                  <BarChart data={summary.charts.categories}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Bar dataKey="total" radius={[8, 8, 0, 0]}>
                      {summary.charts.categories.map((entry, index) => <Cell key={entry.label} fill={CHART_COLORS[index % CHART_COLORS.length]} />)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="card card-body">
              <h3 className="font-display" style={{ marginTop: 0, marginBottom: '1rem', fontSize: '1.1rem' }}>פילוח עסקאות לפי אזור</h3>
              <div style={{ width: '100%', height: '250px' }}>
                <ResponsiveContainer>
                  <PieChart>
                    <Pie data={summary.charts.regions} dataKey="total" nameKey="label" outerRadius={90} innerRadius={45} paddingAngle={3}>
                      {summary.charts.regions.map((entry, index) => <Cell key={entry.label} fill={CHART_COLORS[index % CHART_COLORS.length]} />)}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="card card-body">
              <h3 className="font-display" style={{ marginTop: 0, marginBottom: '1rem', fontSize: '1.1rem' }}>עסקים מובילים</h3>
              <div style={{ display: 'grid', gap: '0.75rem' }}>
                {summary.charts.businesses.map((item) => (
                  <div key={item.label} className="tile" style={{ padding: '0.8rem 0.9rem' }}>
                    <div style={{ fontWeight: 700 }}>{item.label}</div>
                    <div className="font-num" style={{ color: 'var(--teal)' }}>₪{Math.round(item.total)}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '1.5rem', marginBottom: '3rem' }}>
            <div className="card card-body">
              <h3 className="font-display" style={{ marginTop: 0, marginBottom: '1rem', fontSize: '1.25rem' }}>ניהול קבוצות רכישה</h3>
              <form onSubmit={handleGroupSubmit} style={{ display: 'grid', gap: '0.75rem', marginBottom: '1.5rem' }}>
                <input placeholder="שם קבוצת רכישה" value={groupForm.title} onChange={(event) => setGroupForm((current) => ({ ...current, title: event.target.value }))} />
                <textarea placeholder="תיאור המוצר" value={groupForm.description} onChange={(event) => setGroupForm((current) => ({ ...current, description: event.target.value }))} style={{ minHeight: '70px', resize: 'vertical' }} />
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.75rem' }}>
                  <select value={groupForm.category} onChange={(event) => setGroupForm((current) => ({ ...current, category: event.target.value }))}>
                    <option>בית וגינה</option>
                    <option>חינוך</option>
                    <option>אוכל ומסעדנות</option>
                    <option>פנאי ותיירות</option>
                  </select>
                  <select value={groupForm.region} onChange={(event) => setGroupForm((current) => ({ ...current, region: event.target.value }))}>
                    <option>כל הארץ</option>
                    <option>גוש דן</option>
                    <option>ירושלים והסביבה</option>
                    <option>חיפה והצפון</option>
                  </select>
                  <input type="number" placeholder="מחיר יעד" value={groupForm.targetPrice} onChange={(event) => setGroupForm((current) => ({ ...current, targetPrice: event.target.value }))} />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.75rem' }}>
                  <input placeholder="ספק" value={groupForm.supplier} onChange={(event) => setGroupForm((current) => ({ ...current, supplier: event.target.value }))} />
                  <input type="date" value={groupForm.closesAt} onChange={(event) => setGroupForm((current) => ({ ...current, closesAt: event.target.value }))} />
                  <input type="number" placeholder="יעד רוכשים / מלאי" value={groupForm.inventory} onChange={(event) => setGroupForm((current) => ({ ...current, inventory: event.target.value }))} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--ink-soft)', marginBottom: '0.35rem' }}>תמונת מוצר</label>
                  <input type="file" accept="image/*" onChange={handleGroupImageFileChange} />
                  {groupForm.imageBase64 ? (
                    <img src={groupForm.imageBase64} alt="תצוגה מקדימה" style={{ marginTop: '0.5rem', height: '90px', borderRadius: '8px', objectFit: 'contain', background: 'var(--paper-2)' }} />
                  ) : null}
                </div>
                <button className="btn-primary" type="submit">צור קבוצה (טיוטה)</button>
              </form>

              <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem', flexWrap: 'wrap' }}>
                {GROUP_TABS.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setGroupTab(tab.id)}
                    className={groupTab === tab.id ? 'btn-teal' : 'btn-ghost'}
                    style={{ marginTop: 0 }}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.9rem' }}>
                  <thead>
                    <tr style={{ borderBottom: '2px solid var(--line)' }}>
                      <th style={{ textAlign: 'right', padding: '0.6rem', fontWeight: 700 }}>קבוצה</th>
                      <th style={{ textAlign: 'right', padding: '0.6rem', fontWeight: 700 }}>פתיחה / סגירה</th>
                      <th style={{ textAlign: 'right', padding: '0.6rem', fontWeight: 700 }}>נרשמים / יעד</th>
                      <th style={{ textAlign: 'right', padding: '0.6rem', fontWeight: 700 }}>סטטוס</th>
                      <th style={{ textAlign: 'right', padding: '0.6rem', fontWeight: 700 }}>פעולות</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredGroups.length ? filteredGroups.map((group) => (
                      <Fragment key={group.id}>
                        {editingGroupId === group.id ? (
                          <tr key={`${group.id}-edit`} style={{ borderBottom: '1px solid var(--line)' }}>
                            <td colSpan={5} style={{ padding: '0.75rem' }}>
                              <div style={{ display: 'grid', gap: '0.6rem' }}>
                                <input placeholder="שם קבוצת רכישה" value={editingGroupForm.title} onChange={(event) => setEditingGroupForm((current) => ({ ...current, title: event.target.value }))} />
                                <textarea placeholder="תיאור המוצר" value={editingGroupForm.description} onChange={(event) => setEditingGroupForm((current) => ({ ...current, description: event.target.value }))} style={{ minHeight: '60px', resize: 'vertical' }} />
                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.6rem' }}>
                                  <input placeholder="קטגוריה" value={editingGroupForm.category} onChange={(event) => setEditingGroupForm((current) => ({ ...current, category: event.target.value }))} />
                                  <input placeholder="אזור" value={editingGroupForm.region} onChange={(event) => setEditingGroupForm((current) => ({ ...current, region: event.target.value }))} />
                                  <input type="number" placeholder="מחיר יעד" value={editingGroupForm.targetPrice} onChange={(event) => setEditingGroupForm((current) => ({ ...current, targetPrice: event.target.value }))} />
                                </div>
                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.6rem' }}>
                                  <input placeholder="ספק" value={editingGroupForm.supplier} onChange={(event) => setEditingGroupForm((current) => ({ ...current, supplier: event.target.value }))} />
                                  <input type="date" value={editingGroupForm.closesAt} onChange={(event) => setEditingGroupForm((current) => ({ ...current, closesAt: event.target.value }))} />
                                  <input type="number" placeholder="יעד רוכשים / מלאי" value={editingGroupForm.inventory} onChange={(event) => setEditingGroupForm((current) => ({ ...current, inventory: event.target.value }))} />
                                </div>
                                <div>
                                  <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--ink-soft)', marginBottom: '0.35rem' }}>תמונת מוצר</label>
                                  <input type="file" accept="image/*" onChange={handleEditingGroupFileChange} />
                                  {(editingGroupForm.imageBase64 || editingGroupForm.imageUrl) ? (
                                    <img src={editingGroupForm.imageBase64 || editingGroupForm.imageUrl} alt="תצוגה מקדימה" style={{ marginTop: '0.5rem', height: '80px', borderRadius: '8px', objectFit: 'contain', background: 'var(--paper-2)' }} />
                                  ) : null}
                                </div>
                                <div style={{ display: 'flex', gap: '0.5rem' }}>
                                  <button className="btn-teal" style={{ marginTop: 0 }} type="button" onClick={() => saveGroupEdit(group.id)}>שמור עריכה</button>
                                  <button className="btn-ghost" style={{ marginTop: 0 }} type="button" onClick={() => setEditingGroupId(null)}>בטל</button>
                                </div>
                              </div>
                            </td>
                          </tr>
                        ) : (
                          <tr key={group.id} style={{ borderBottom: '1px solid var(--line)' }}>
                            <td style={{ padding: '0.6rem' }}>
                              <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'center' }}>
                                {group.imageUrl ? (
                                  <img src={group.imageUrl} alt={group.title} style={{ width: '46px', height: '46px', borderRadius: '8px', objectFit: 'cover', flexShrink: 0 }} />
                                ) : null}
                                <div>
                                  <div style={{ fontWeight: 700 }}>{group.title}</div>
                                  <div style={{ fontSize: '0.8rem', color: 'var(--ink-soft)' }}>{group.category} · {group.region}</div>
                                  <div style={{ fontSize: '0.8rem', color: 'var(--ink-soft)' }}>₪{group.targetPrice} · {group.supplier || 'ללא ספק'}</div>
                                </div>
                              </div>
                            </td>
                            <td style={{ padding: '0.6rem', fontSize: '0.85rem', color: 'var(--ink-soft)' }}>
                              <div>פתיחה: {group.openDate ? String(group.openDate).slice(0, 10) : 'לא הוגדר'}</div>
                              <div>סגירה: {group.closesAt ? String(group.closesAt).slice(0, 10) : 'לא הוגדר'}</div>
                            </td>
                            <td style={{ padding: '0.6rem' }}>
                              {group.quantitySold ?? group.participants ?? 0} מתוך {group.quantityMax || group.inventory || '∞'}
                            </td>
                            <td style={{ padding: '0.6rem' }}>
                              <span style={{
                                display: 'inline-block',
                                padding: '0.25rem 0.6rem',
                                borderRadius: '999px',
                                background: group.status === 'active' ? 'rgba(47,111,98,0.12)' : group.status === 'archived' ? 'rgba(120,120,120,0.15)' : 'rgba(193,72,61,0.12)',
                                color: group.status === 'active' ? 'var(--teal)' : group.status === 'archived' ? 'var(--ink-soft)' : 'var(--coral)',
                                fontSize: '0.78rem',
                                fontWeight: 600,
                              }}>
                                {groupStatusLabels[group.status] || group.status}
                              </span>
                            </td>
                            <td style={{ padding: '0.6rem' }}>
                              <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                                <button className="btn-ghost" style={{ marginTop: 0, fontSize: '0.8rem', padding: '0.3rem 0.6rem' }} type="button" onClick={() => startGroupEdit(group)}>עריכה</button>
                                {group.status !== 'active' && group.status !== 'archived' ? (
                                  <button className="btn-teal" style={{ marginTop: 0, fontSize: '0.8rem', padding: '0.3rem 0.6rem' }} type="button" onClick={() => handleGroupStatus(group.id, 'active')}>
                                    {group.status === 'closed' || group.status === 'sold_out' ? 'פתיחה מחדש' : 'פתיחה'}
                                  </button>
                                ) : null}
                                {group.status === 'active' ? (
                                  <button className="btn-primary" style={{ marginTop: 0, fontSize: '0.8rem', padding: '0.3rem 0.6rem' }} type="button" onClick={() => handleGroupStatus(group.id, 'closed')}>סגירה ידנית</button>
                                ) : null}
                                <button className="btn-ghost" style={{ marginTop: 0, fontSize: '0.8rem', padding: '0.3rem 0.6rem' }} type="button" onClick={() => handleToggleGroupOrders(group.id)}>
                                  {viewingOrdersGroupId === group.id ? 'סגור נרשמים' : 'נרשמים / הזמנות'}
                                </button>
                                {group.status !== 'archived' ? (
                                  <button className="btn-ghost" style={{ marginTop: 0, fontSize: '0.8rem', padding: '0.3rem 0.6rem', color: 'var(--coral)' }} type="button" onClick={() => handleGroupDelete(group)}>מחיקה / ארכוב</button>
                                ) : null}
                              </div>
                            </td>
                          </tr>
                        )}
                        {viewingOrdersGroupId === group.id ? (
                          <tr key={`${group.id}-orders`} style={{ borderBottom: '1px solid var(--line)' }}>
                            <td colSpan={5} style={{ padding: '0.75rem', background: 'var(--paper-2)' }}>
                              {groupOrdersLoading ? (
                                <div style={{ color: 'var(--ink-soft)' }}>טוען נרשמים...</div>
                              ) : groupOrders.length ? (
                                <div style={{ display: 'grid', gap: '0.6rem' }}>
                                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <strong>{groupOrders.length} נרשמים</strong>
                                    <button className="btn-teal" style={{ marginTop: 0, fontSize: '0.8rem' }} type="button" onClick={() => exportGroupOrdersToExcel(group)}>📥 ייצוא Excel</button>
                                  </div>
                                  <div style={{ overflowX: 'auto' }}>
                                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
                                      <thead>
                                        <tr style={{ borderBottom: '1px solid var(--line)' }}>
                                          <th style={{ textAlign: 'right', padding: '0.4rem' }}>שם רוכש</th>
                                          <th style={{ textAlign: 'right', padding: '0.4rem' }}>טלפון</th>
                                          <th style={{ textAlign: 'right', padding: '0.4rem' }}>אימייל</th>
                                          <th style={{ textAlign: 'right', padding: '0.4rem' }}>סטטוס תשלום</th>
                                          <th style={{ textAlign: 'right', padding: '0.4rem' }}>סכום</th>
                                          <th style={{ textAlign: 'right', padding: '0.4rem' }}>תאריך</th>
                                        </tr>
                                      </thead>
                                      <tbody>
                                        {groupOrders.map((order) => (
                                          <tr key={order.id} style={{ borderBottom: '1px solid var(--line)' }}>
                                            <td style={{ padding: '0.4rem' }}>{order.buyername}</td>
                                            <td style={{ padding: '0.4rem' }}>{order.buyerphone}</td>
                                            <td style={{ padding: '0.4rem' }}>{order.buyeremail}</td>
                                            <td style={{ padding: '0.4rem' }}>{order.paymentstatus}</td>
                                            <td style={{ padding: '0.4rem' }}>₪{order.amount}</td>
                                            <td style={{ padding: '0.4rem' }}>{String(order.createdat || '').slice(0, 16).replace('T', ' ')}</td>
                                          </tr>
                                        ))}
                                      </tbody>
                                    </table>
                                  </div>
                                </div>
                              ) : (
                                <div style={{ color: 'var(--ink-soft)' }}>עדיין אין נרשמים לקבוצה זו.</div>
                              )}
                            </td>
                          </tr>
                        ) : null}
                      </Fragment>
                    )) : (
                      <tr>
                        <td colSpan={5} style={{ padding: '1rem', color: 'var(--ink-soft)' }}>אין קבוצות רכישה בתצוגה זו.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="card card-body">
              <h3 className="font-display" style={{ marginTop: 0, marginBottom: '1rem', fontSize: '1.25rem' }}>ביצועי קבוצות רכישה</h3>
              <div style={{ width: '100%', height: '320px' }}>
                <ResponsiveContainer>
                  <BarChart data={groups} layout="vertical" margin={{ top: 8, right: 16, left: 16, bottom: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                    <XAxis type="number" tick={{ fontSize: 12 }} />
                    <YAxis type="category" dataKey="title" width={130} tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Bar dataKey="participants" radius={[0, 8, 8, 0]} fill="#2f6f62" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem', marginBottom: '3rem' }}>
            <div className="card card-body">
              <h3 className="font-display" style={{ marginTop: 0, marginBottom: '1rem', fontSize: '1.25rem' }}>אישור אשכולות פורום</h3>
              <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.9rem', flexWrap: 'wrap' }}>
                {[
                  { id: 'pending', label: 'ממתינים' },
                  { id: 'approved', label: 'מאושרים' },
                  { id: 'rejected', label: 'נדחו' },
                ].map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleForumStatusFilterChange(item.id)}
                    className={forumThreadStatusFilter === item.id ? 'btn-teal' : 'btn-ghost'}
                    style={{ marginTop: 0 }}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              <div style={{ display: 'grid', gap: '0.75rem' }}>
                {forumThreadsQueue.length ? forumThreadsQueue.map((thread) => (
                  <div key={thread.id} className="tile">
                    {editingThreadId === thread.id ? (
                      <div style={{ display: 'grid', gap: '0.55rem' }}>
                        <input value={editingThreadForm.title} onChange={(event) => setEditingThreadForm((current) => ({ ...current, title: event.target.value }))} placeholder="כותרת" />
                        <textarea value={editingThreadForm.text} onChange={(event) => setEditingThreadForm((current) => ({ ...current, text: event.target.value }))} placeholder="תוכן" style={{ minHeight: '80px', resize: 'vertical' }} />
                        <input value={editingThreadForm.keywords} onChange={(event) => setEditingThreadForm((current) => ({ ...current, keywords: event.target.value }))} placeholder="מילות מפתח" />
                        <div style={{ display: 'flex', gap: '0.5rem' }}>
                          <button className="btn-teal" style={{ marginTop: 0 }} onClick={() => saveThreadEdit(thread.id)} type="button">שמור עריכה</button>
                          <button className="btn-ghost" style={{ marginTop: 0 }} onClick={() => setEditingThreadId(null)} type="button">בטל</button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div style={{ fontWeight: 700 }}>{thread.title}</div>
                        <div style={{ fontSize: '0.85rem', color: 'var(--ink-soft)' }}>{thread.category} · {thread.authorName}</div>
                        <p style={{ marginBottom: '0.6rem' }}>{thread.text}</p>
                        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                          <button className="btn-teal" style={{ marginTop: 0 }} onClick={() => handleForumThreadDecision(thread.id, 'approved')} type="button">אשר</button>
                          <button className="btn-primary" style={{ marginTop: 0 }} onClick={() => handleForumThreadDecision(thread.id, 'rejected')} type="button">דחה</button>
                          <button className="btn-ghost" style={{ marginTop: 0 }} onClick={() => startThreadEdit(thread)} type="button">עריכה מלאה</button>
                          <button className="btn-ghost" style={{ marginTop: 0, color: 'var(--coral)' }} onClick={() => handleThreadDelete(thread.id)} type="button">מחיקה</button>
                          <button className="btn-ghost" style={{ marginTop: 0 }} onClick={() => openQuickBlock(thread)} type="button">
                            {quickBlockThreadId === thread.id ? 'סגור חסימה מהירה' : 'חסימת משתמש'}
                          </button>
                          <button className="btn-ghost" style={{ marginTop: 0 }} onClick={() => toggleThreadReplies(thread.id)} type="button">
                            {viewingRepliesThreadId === thread.id ? 'סגור תגובות' : 'תגובות'}
                          </button>
                        </div>
                        {viewingRepliesThreadId === thread.id ? (
                          <div className="tile" style={{ marginTop: '0.6rem', background: 'var(--paper-2)', display: 'grid', gap: '0.5rem' }}>
                            {threadRepliesLoading ? (
                              <div style={{ color: 'var(--ink-soft)' }}>טוען תגובות...</div>
                            ) : threadReplies.length ? (
                              threadReplies.map((reply) => (
                                <div key={reply.id} style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', alignItems: 'flex-start', borderBottom: '1px solid var(--line)', paddingBottom: '0.5rem' }}>
                                  <div>
                                    <div style={{ fontWeight: 700, fontSize: '0.85rem' }}>{reply.authorname}</div>
                                    <div style={{ fontSize: '0.85rem' }}>{reply.text}</div>
                                    <div style={{ fontSize: '0.75rem', color: 'var(--ink-soft)' }}>{String(reply.createdat || '').slice(0, 16).replace('T', ' ')}</div>
                                  </div>
                                  <button className="btn-ghost" style={{ marginTop: 0, fontSize: '0.8rem', color: 'var(--coral)', flexShrink: 0 }} type="button" onClick={() => handleReplyDelete(reply.id)}>מחיקה</button>
                                </div>
                              ))
                            ) : (
                              <div style={{ color: 'var(--ink-soft)' }}>אין תגובות לאשכול זה.</div>
                            )}
                          </div>
                        ) : null}
                        {quickBlockThreadId === thread.id ? (
                          <div className="tile" style={{ marginTop: '0.6rem', background: 'var(--paper-2)', display: 'grid', gap: '0.5rem' }}>
                            <div style={{ fontWeight: 700, fontSize: '0.85rem' }}>חסימת {thread.authorName}</div>
                            <select value={quickBlockForm.scope} onChange={(event) => setQuickBlockForm((current) => ({ ...current, scope: event.target.value }))}>
                              <option value="forum">חסימת פורום בלבד</option>
                              <option value="account">חסימת חשבון מלאה</option>
                            </select>
                            <select value={quickBlockForm.blockType} onChange={(event) => setQuickBlockForm((current) => ({ ...current, blockType: event.target.value }))}>
                              <option value="temporary">חסימה זמנית</option>
                              <option value="permanent">חסימה לצמיתות</option>
                            </select>
                            {quickBlockForm.blockType === 'temporary' ? (
                              <input type="datetime-local" value={quickBlockForm.endsAt} onChange={(event) => setQuickBlockForm((current) => ({ ...current, endsAt: event.target.value }))} />
                            ) : null}
                            <input placeholder="סיבת חסימה (חובה)" value={quickBlockForm.reasonText} onChange={(event) => setQuickBlockForm((current) => ({ ...current, reasonText: event.target.value }))} />
                            <div style={{ display: 'flex', gap: '0.5rem' }}>
                              <button className="btn-primary" style={{ marginTop: 0 }} type="button" onClick={() => submitQuickBlock(thread)}>אשר חסימה</button>
                              <button className="btn-ghost" style={{ marginTop: 0 }} type="button" onClick={() => setQuickBlockThreadId(null)}>בטל</button>
                            </div>
                          </div>
                        ) : null}
                      </>
                    )}
                  </div>
                )) : <div style={{ color: 'var(--ink-soft)' }}>אין אשכולות ממתינים כרגע.</div>}
              </div>
            </div>

            <div className="card card-body">
              <h3 className="font-display" style={{ marginTop: 0, marginBottom: '1rem', fontSize: '1.25rem' }}>ניהול חסימות פורום</h3>
              <form onSubmit={handleForumBlockSubmit} style={{ display: 'grid', gap: '0.65rem', marginBottom: '1rem' }}>
                <select value={blockForm.userId} onChange={(event) => setBlockForm((current) => ({ ...current, userId: event.target.value }))} required>
                  <option value="">בחר משתמש לחסימה...</option>
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>{u.name} ({u.email})</option>
                  ))}
                </select>
                <select value={blockForm.scope} onChange={(event) => setBlockForm((current) => ({ ...current, scope: event.target.value }))}>
                  <option value="forum">חסימת פורום בלבד</option>
                  <option value="account">חסימת חשבון מלאה</option>
                </select>
                <select value={blockForm.blockType} onChange={(event) => setBlockForm((current) => ({ ...current, blockType: event.target.value }))}>
                  <option value="temporary">חסימה זמנית</option>
                  <option value="permanent">חסימה קבועה</option>
                </select>
                {blockForm.blockType === 'temporary' ? (
                  <input type="datetime-local" value={blockForm.endsAt} onChange={(event) => setBlockForm((current) => ({ ...current, endsAt: event.target.value }))} />
                ) : null}
                <input placeholder="סיבת חסימה (חובה)" value={blockForm.reasonText} onChange={(event) => setBlockForm((current) => ({ ...current, reasonText: event.target.value }))} />
                <button className="btn-primary" type="submit">חסום משתמש</button>
              </form>
              <div style={{ display: 'grid', gap: '0.55rem', maxHeight: '300px', overflowY: 'auto' }}>
                {forumBlocks.map((block) => (
                  <div key={block.id} className="tile" style={{ display: 'flex', justifyContent: 'space-between', gap: '0.6rem', alignItems: 'center' }}>
                    {editingBlockId === block.id ? (
                      <div style={{ display: 'grid', gap: '0.5rem', width: '100%' }}>
                        <select value={editingBlockForm.scope} onChange={(event) => setEditingBlockForm((current) => ({ ...current, scope: event.target.value }))}>
                          <option value="forum">חסימת פורום בלבד</option>
                          <option value="account">חסימת חשבון מלאה</option>
                        </select>
                        <select value={editingBlockForm.blockType} onChange={(event) => setEditingBlockForm((current) => ({ ...current, blockType: event.target.value }))}>
                          <option value="temporary">חסימה זמנית</option>
                          <option value="permanent">חסימה קבועה</option>
                        </select>
                        {editingBlockForm.blockType === 'temporary' ? <input type="datetime-local" value={editingBlockForm.endsAt} onChange={(event) => setEditingBlockForm((current) => ({ ...current, endsAt: event.target.value }))} /> : null}
                        <input value={editingBlockForm.reasonText} onChange={(event) => setEditingBlockForm((current) => ({ ...current, reasonText: event.target.value }))} placeholder="סיבת חסימה" />
                        <div style={{ display: 'flex', gap: '0.5rem' }}>
                          <button className="btn-teal" style={{ marginTop: 0 }} type="button" onClick={() => saveBlockEdit(block.id)}>שמור עריכה</button>
                          <button className="btn-ghost" style={{ marginTop: 0 }} type="button" onClick={() => setEditingBlockId(null)}>בטל</button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div>
                          <div style={{ fontWeight: 700 }}>{block.userName} ({block.userEmail})</div>
                          <div style={{ fontSize: '0.8rem', color: 'var(--ink-soft)' }}>{block.scope === 'account' ? 'חסימת חשבון מלאה' : 'חסימת פורום'} · {block.blockType} · התחלה: {block.startsAt}</div>
                          <div style={{ fontSize: '0.8rem', color: 'var(--ink-soft)' }}>סיום: {block.endsAt || 'ללא'}</div>
                          {block.reasonText ? <div style={{ fontSize: '0.8rem', color: 'var(--ink-soft)' }}>סיבה: {block.reasonText}</div> : null}
                        </div>
                        <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                          {!block.cancelledAt ? <button className="btn-ghost" style={{ marginTop: 0 }} onClick={() => handleCancelBlock(block.id)} type="button">בטל חסימה</button> : <span style={{ color: 'var(--ink-soft)', fontSize: '0.8rem' }}>בוטלה</span>}
                          <button className="btn-primary" style={{ marginTop: 0 }} onClick={() => startBlockEdit(block)} type="button">עריכה מלאה</button>
                        </div>
                      </>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem', marginBottom: '3rem' }}>
            <div className="card card-body">
              <h3 className="font-display" style={{ marginTop: 0, marginBottom: '1rem', fontSize: '1.25rem' }}>תוכן קהילתי דינמי</h3>
              <form onSubmit={handleContentSubmit} style={{ display: 'grid', gap: '0.65rem', marginBottom: '1rem' }}>
                <select value={contentForm.itemType} onChange={(event) => setContentForm((current) => ({ ...current, itemType: event.target.value }))}>
                  <option value="article">מאמר</option>
                  <option value="survey">סקר שוק</option>
                  <option value="guide">מידע כללי</option>
                </select>
                <input placeholder="כותרת" value={contentForm.title} onChange={(event) => setContentForm((current) => ({ ...current, title: event.target.value }))} />
                <textarea placeholder="תוכן" value={contentForm.text} onChange={(event) => setContentForm((current) => ({ ...current, text: event.target.value }))} style={{ minHeight: '90px', resize: 'vertical' }} />
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--ink-soft)', marginBottom: '0.35rem' }}>תמונה לפריט</label>
                  <input type="file" accept="image/*" onChange={handleContentImageFileChange} />
                  {contentForm.imageBase64 ? (
                    <img src={contentForm.imageBase64} alt="תצוגה מקדימה" style={{ marginTop: '0.5rem', height: '90px', borderRadius: '8px', objectFit: 'contain', background: 'var(--paper-2)' }} />
                  ) : null}
                </div>
                <button className="btn-primary" type="submit">הוסף פריט תוכן</button>
              </form>
              <div style={{ display: 'grid', gap: '0.6rem', maxHeight: '300px', overflowY: 'auto' }}>
                {contentItems.map((item) => (
                  <div key={item.id} className="tile" style={{ display: 'flex', justifyContent: 'space-between', gap: '0.6rem' }}>
                    {editingContentId === item.id ? (
                      <div style={{ display: 'grid', gap: '0.5rem', width: '100%' }}>
                        <select value={editingContentForm.itemType} onChange={(event) => setEditingContentForm((current) => ({ ...current, itemType: event.target.value }))}>
                          <option value="article">מאמר</option>
                          <option value="survey">סקר שוק</option>
                          <option value="guide">מידע כללי</option>
                        </select>
                        <input value={editingContentForm.title} onChange={(event) => setEditingContentForm((current) => ({ ...current, title: event.target.value }))} placeholder="כותרת" />
                        <textarea value={editingContentForm.text} onChange={(event) => setEditingContentForm((current) => ({ ...current, text: event.target.value }))} placeholder="תוכן" style={{ minHeight: '80px', resize: 'vertical' }} />
                        <input type="number" value={editingContentForm.orderNo} onChange={(event) => setEditingContentForm((current) => ({ ...current, orderNo: Number(event.target.value || 0) }))} placeholder="סדר" />
                        <div>
                          <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--ink-soft)', marginBottom: '0.35rem' }}>תמונה לפריט</label>
                          <input type="file" accept="image/*" onChange={handleEditingContentImageFileChange} />
                          {(editingContentForm.imageBase64 || editingContentForm.imageLink) ? (
                            <img src={editingContentForm.imageBase64 || editingContentForm.imageLink} alt="תצוגה מקדימה" style={{ marginTop: '0.5rem', height: '80px', borderRadius: '8px', objectFit: 'contain', background: 'var(--paper-2)' }} />
                          ) : null}
                        </div>
                        <div style={{ display: 'flex', gap: '0.5rem' }}>
                          <button className="btn-teal" style={{ marginTop: 0 }} type="button" onClick={() => saveContentEdit(item.id)}>שמור עריכה</button>
                          <button className="btn-ghost" style={{ marginTop: 0 }} type="button" onClick={() => setEditingContentId(null)}>בטל</button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div>
                          <div style={{ fontWeight: 700 }}>{item.title}</div>
                          <div style={{ fontSize: '0.8rem', color: 'var(--ink-soft)' }}>{item.itemType}</div>
                        </div>
                        <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                          <button className={item.isActive ? 'btn-ghost' : 'btn-teal'} style={{ marginTop: 0 }} onClick={() => handleContentToggle(item)} type="button">
                            {item.isActive ? 'הסתר' : 'הפעל'}
                          </button>
                          <button className="btn-primary" style={{ marginTop: 0 }} onClick={() => startContentEdit(item)} type="button">עריכה מלאה</button>
                          <button className="btn-ghost" style={{ marginTop: 0, color: 'var(--coral)' }} onClick={() => handleContentDelete(item.id)} type="button">מחיקה</button>
                        </div>
                      </>
                    )}
                  </div>
                ))}
              </div>
            </div>

          </div>

          {/* Users Management */}
          <div style={{ marginBottom: '3rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <h3 className="font-display" style={{ margin: 0, fontSize: '1.25rem' }}>ניהול משתמשים</h3>
              <button className="btn-primary" onClick={exportToExcel} type="button">📥 ייצוא Excel</button>
            </div>
            <input placeholder="חיפוש לפי שם, מייל או מספר כרטיס" value={userQuery} onChange={(event) => setUserQuery(event.target.value)} />
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.9rem' }}>
                <thead>
                  <tr style={{ borderBottom: '2px solid var(--line)' }}>
                    <th style={{ textAlign: 'right', padding: '0.75rem', fontWeight: 700 }}>שם</th>
                    <th style={{ textAlign: 'right', padding: '0.75rem', fontWeight: 700 }}>אימייל</th>
                    <th style={{ textAlign: 'right', padding: '0.75rem', fontWeight: 700 }}>סטטוס</th>
                    <th style={{ textAlign: 'right', padding: '0.75rem', fontWeight: 700 }}>יתרה</th>
                    <th style={{ textAlign: 'right', padding: '0.75rem', fontWeight: 700 }}>פעולות</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredUsers.slice(0, 15).map(u => (
                    <Fragment key={u.id}>
                      <tr style={{ borderBottom: '1px solid var(--line)' }}>
                        <td style={{ padding: '0.75rem' }}>{u.name}</td>
                        <td style={{ padding: '0.75rem', fontSize: '0.85rem', color: 'var(--ink-soft)' }}>{u.email}</td>
                        <td style={{ padding: '0.75rem' }}>
                          <span style={{
                            display: 'inline-block',
                            padding: '0.25rem 0.6rem',
                            borderRadius: '999px',
                            background: u.status === 'active' ? 'rgba(47,111,98,0.12)' : 'rgba(193,72,61,0.12)',
                            color: u.status === 'active' ? 'var(--teal)' : 'var(--coral)',
                            fontSize: '0.8rem',
                            fontWeight: 600,
                          }}>
                            {u.status === 'active' ? '✓ פעיל' : '✗ חסום'}
                          </span>
                        </td>
                        <td style={{ padding: '0.75rem', fontWeight: 600 }}>₪{u.balance}</td>
                        <td style={{ padding: '0.75rem' }}>
                          <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                            <button className="btn-ghost" style={{ fontSize: '0.8rem', padding: '0.3rem 0.6rem', marginTop: 0 }} onClick={() => handleUserStatus(u.id, u.status === 'active' ? 'inactive' : 'active')} type="button">
                              {u.status === 'active' ? 'חסום' : 'הפעל'}
                            </button>
                            <button className="btn-primary" style={{ fontSize: '0.8rem', padding: '0.3rem 0.6rem', marginTop: 0 }} onClick={() => handleCredit(u.id)} type="button">זיכוי</button>
                            <button className="btn-ghost" style={{ fontSize: '0.8rem', padding: '0.3rem 0.6rem', marginTop: 0 }} onClick={() => toggleBanHistory(u.id)} type="button">
                              {banHistoryUserId === u.id ? 'סגור היסטוריה' : 'היסטוריית חסימות'}
                            </button>
                          </div>
                        </td>
                      </tr>
                      {banHistoryUserId === u.id ? (
                        <tr style={{ borderBottom: '1px solid var(--line)' }}>
                          <td colSpan={5} style={{ padding: '0.75rem', background: 'var(--paper-2)' }}>
                            {banHistoryLoading ? (
                              <div style={{ color: 'var(--ink-soft)' }}>טוען היסטוריה...</div>
                            ) : banHistory.length ? (
                              <div style={{ display: 'grid', gap: '0.5rem' }}>
                                {banHistory.map((block) => (
                                  <div key={block.id} style={{ fontSize: '0.85rem', display: 'flex', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap' }}>
                                    <div>
                                      <strong>{block.scope === 'account' ? 'חסימת חשבון מלאה' : 'חסימת פורום'}</strong>
                                      {' · '}{block.blockType === 'permanent' ? 'לצמיתות' : `עד ${String(block.endsAt || '').slice(0, 16).replace('T', ' ')}`}
                                      {block.reasonText ? <> · סיבה: {block.reasonText}</> : null}
                                    </div>
                                    <div style={{ color: 'var(--ink-soft)' }}>
                                      {block.cancelledAt ? `בוטלה ב-${String(block.cancelledAt).slice(0, 16).replace('T', ' ')}` : 'פעילה'}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <div style={{ color: 'var(--ink-soft)' }}>אין היסטוריית חסימות למשתמש זה.</div>
                            )}
                          </td>
                        </tr>
                      ) : null}
                    </Fragment>
                  ))}
                </tbody>
              </table>
              {filteredUsers.length > 15 && <p style={{ marginTop: '0.75rem', color: 'var(--ink-soft)', fontSize: '0.9rem' }}>הצגת 15 מתוך {filteredUsers.length} משתמשים</p>}
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem', marginBottom: '3rem' }}>
            <div className="card card-body">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', marginBottom: '1rem' }}>
                <h3 className="font-display" style={{ margin: 0, fontSize: '1.25rem' }}>ניהול פורום וסינון תכנים</h3>
                <select value={postFilter} onChange={(event) => setPostFilter(event.target.value)} style={{ maxWidth: '180px' }}>
                  <option value="all">כל הפוסטים</option>
                  <option value="visible">גלויים</option>
                  <option value="flagged">מסומנים</option>
                  <option value="hidden">מוסתרים</option>
                </select>
              </div>
              <div style={{ display: 'grid', gap: '0.75rem', maxHeight: '420px', overflowY: 'auto' }}>
                {filteredPosts.map((post) => (
                  <div key={post.id} className="tile">
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', marginBottom: '0.5rem' }}>
                      <strong>{post.author}</strong>
                      <span style={{ color: 'var(--ink-soft)', fontSize: '0.8rem' }}>{post.createdAt}</span>
                    </div>
                    <p style={{ marginTop: 0 }}>{post.text}</p>
                    <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                      <button className="btn-ghost" style={{ marginTop: 0 }} onClick={() => handlePostStatus(post.id, 'visible')} type="button">אשר</button>
                      <button className="btn-ghost" style={{ marginTop: 0 }} onClick={() => handlePostStatus(post.id, 'flagged')} type="button">סמן לבדיקה</button>
                      <button className="btn-primary" style={{ marginTop: 0 }} onClick={() => handlePostStatus(post.id, 'hidden')} type="button">הסתר</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="card card-body">
              <h3 className="font-display" style={{ marginTop: 0, marginBottom: '1rem', fontSize: '1.25rem' }}>ביצועי סקרים</h3>
              <div style={{ display: 'grid', gap: '1rem' }}>
                {summary.surveys.map((survey) => (
                  <div key={survey.id} className="tile">
                    <div style={{ fontWeight: 700, marginBottom: '0.75rem' }}>{survey.title}</div>
                    <div style={{ display: 'grid', gap: '0.55rem' }}>
                      {survey.answers.map((answer) => (
                        <div key={answer.label}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.2rem' }}>
                            <span>{answer.label}</span>
                            <span className="font-num">{answer.count}</span>
                          </div>
                          <div style={{ height: '8px', background: 'var(--paper-2)', borderRadius: '999px', overflow: 'hidden' }}>
                            <div style={{ width: `${Math.min(100, Number(answer.count))}%`, height: '100%', background: 'var(--coral)' }} />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem', marginBottom: '3rem' }}>
            <div className="card card-body">
              <h3 className="font-display" style={{ marginTop: 0, marginBottom: '1rem', fontSize: '1.25rem' }}>ניהול באנרים ופרסום</h3>
              <form onSubmit={handleBannerSubmit} style={{ display: 'grid', gap: '0.75rem', marginBottom: '1rem' }}>
                <input placeholder="כותרת באנר" value={bannerForm.title} onChange={(event) => setBannerForm((current) => ({ ...current, title: event.target.value }))} />
                <select value={bannerForm.placement} onChange={(event) => setBannerForm((current) => ({ ...current, placement: event.target.value }))}>
                  <option>עמוד הבית</option>
                  <option>עמוד הטבות</option>
                  <option>עמוד קהילה</option>
                </select>
                <input type="file" accept="image/*" onChange={handleBannerFileChange} />
                <input placeholder="או נתיב תמונה קיים, למשל /uploads/banner-1.jpg" value={bannerForm.imagePath} onChange={(event) => setBannerForm((current) => ({ ...current, imagePath: event.target.value }))} />
                <button className="btn-primary" type="submit">הוסף באנר</button>
              </form>
              <div style={{ display: 'grid', gap: '0.75rem' }}>
                {summary.banners.map((banner) => (
                  <div key={banner.id} className="tile" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem' }}>
                    <div>
                      <div style={{ fontWeight: 700 }}>{banner.title}</div>
                      <div style={{ color: 'var(--ink-soft)', fontSize: '0.85rem' }}>{banner.placement}</div>
                      <div style={{ color: 'var(--ink-soft)', fontSize: '0.8rem' }}>{banner.imagePath || 'ללא תמונה'}</div>
                      {banner.imagePath ? <img src={banner.imagePath} alt={banner.title} style={{ width: '120px', height: '60px', objectFit: 'cover', borderRadius: '10px', marginTop: '0.5rem' }} /> : null}
                    </div>
                    <button className={banner.status === 'active' ? 'btn-ghost' : 'btn-teal'} style={{ marginTop: 0 }} onClick={() => handleBannerStatus(banner.id, banner.status === 'active' ? 'draft' : 'active')} type="button">
                      {banner.status === 'active' ? 'העבר לטיוטה' : 'הפעל'}
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="card card-body">
              <h3 className="font-display" style={{ marginTop: 0, marginBottom: '1rem', fontSize: '1.25rem' }}>יומן דיוור</h3>
              <div style={{ display: 'grid', gap: '0.75rem' }}>
                {summary.broadcasts.length ? summary.broadcasts.map((item) => (
                  <div key={item.id} className="tile">
                    <div style={{ fontWeight: 700 }}>{item.subject}</div>
                    <div style={{ color: 'var(--ink-soft)', fontSize: '0.85rem' }}>נשלח ל-{item.recipients} מנויים</div>
                    <div style={{ color: 'var(--ink-soft)', fontSize: '0.8rem' }}>{item.createdAt}</div>
                  </div>
                )) : <div style={{ color: 'var(--ink-soft)' }}>עדיין לא נשלחו הודעות מרוכזות.</div>}
              </div>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '1.5rem', marginBottom: '3rem' }}>
            <div className="card card-body">
              <h3 className="font-display" style={{ marginTop: 0, marginBottom: '1rem', fontSize: '1.25rem' }}>ניהול הודעות מנהל (באנר בעמוד הקהילה)</h3>
              <form onSubmit={handleAnnouncementSubmit} style={{ display: 'grid', gridTemplateColumns: '1fr 120px auto', gap: '0.75rem', marginBottom: '1rem', alignItems: 'start' }}>
                <input placeholder="טקסט ההודעה" value={announcementForm.bannerText} onChange={(event) => setAnnouncementForm((current) => ({ ...current, bannerText: event.target.value }))} />
                <input type="number" placeholder="סדר הצגה" value={announcementForm.orderNo} onChange={(event) => setAnnouncementForm((current) => ({ ...current, orderNo: event.target.value }))} />
                <button className="btn-primary" type="submit" style={{ marginTop: 0 }}>הוסף הודעה</button>
              </form>
              <div style={{ display: 'grid', gap: '0.65rem' }}>
                {announcements.length ? announcements.map((announcement) => (
                  <div key={announcement.id} className="tile" style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', alignItems: 'center' }}>
                    {editingAnnouncementId === announcement.id ? (
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 120px', gap: '0.5rem', width: '100%' }}>
                        <input value={editingAnnouncementForm.bannerText} onChange={(event) => setEditingAnnouncementForm((current) => ({ ...current, bannerText: event.target.value }))} placeholder="טקסט ההודעה" />
                        <input type="number" value={editingAnnouncementForm.orderNo} onChange={(event) => setEditingAnnouncementForm((current) => ({ ...current, orderNo: event.target.value }))} placeholder="סדר הצגה" />
                        <div style={{ display: 'flex', gap: '0.5rem', gridColumn: '1 / -1' }}>
                          <button className="btn-teal" style={{ marginTop: 0 }} type="button" onClick={() => saveAnnouncementEdit(announcement.id)}>שמור עריכה</button>
                          <button className="btn-ghost" style={{ marginTop: 0 }} type="button" onClick={() => setEditingAnnouncementId(null)}>בטל</button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div>
                          <div style={{ fontWeight: 700 }}>{announcement.bannerText}</div>
                          <div style={{ fontSize: '0.8rem', color: 'var(--ink-soft)' }}>סדר הצגה: {announcement.orderNo}</div>
                        </div>
                        <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                          <button className={announcement.isActive ? 'btn-ghost' : 'btn-teal'} style={{ marginTop: 0, fontSize: '0.8rem' }} type="button" onClick={() => handleAnnouncementToggle(announcement)}>
                            {announcement.isActive ? 'הסתר' : 'הפעל'}
                          </button>
                          <button className="btn-primary" style={{ marginTop: 0, fontSize: '0.8rem' }} type="button" onClick={() => startAnnouncementEdit(announcement)}>עריכה</button>
                          <button className="btn-ghost" style={{ marginTop: 0, fontSize: '0.8rem', color: 'var(--coral)' }} type="button" onClick={() => handleAnnouncementDelete(announcement.id)}>מחיקה</button>
                        </div>
                      </>
                    )}
                  </div>
                )) : <div style={{ color: 'var(--ink-soft)' }}>עדיין לא נוספו הודעות מנהל.</div>}
              </div>
            </div>
          </div>

          {/* Newsletter */}
          <div>
            <h3 className="font-display" style={{ marginBottom: '1rem', fontSize: '1.25rem' }}>דיוור ותקשורת</h3>
            {!showNewsletter ? (
              <button className="btn-primary" onClick={() => setShowNewsletter(true)} type="button">✉️ שלח הודעה לכל המשתמשים</button>
            ) : (
              <div className="card card-body" style={{ maxWidth: '600px' }}>
                <input
                  placeholder="כותרת ההודעה"
                  value={newsletterSubject}
                  onChange={(e) => setNewsletterSubject(e.target.value)}
                  style={{ marginBottom: '0.75rem' }}
                />
                <textarea
                  placeholder="כתוב הודעה לכל מנויי המערכת..."
                  value={newsletterText}
                  onChange={(e) => setNewsletterText(e.target.value)}
                  style={{ width: '100%', height: '120px', padding: '0.75rem', borderRadius: '8px', border: '1px solid var(--line)', fontFamily: 'inherit', resize: 'vertical', direction: 'rtl' }}
                />
                <div style={{ display: 'flex', gap: '0.6rem', marginTop: '1rem' }}>
                  <button className="btn-primary" onClick={sendNewsletter} type="button">שלח</button>
                  <button className="btn-ghost" onClick={() => setShowNewsletter(false)} type="button">בטל</button>
                </div>
              </div>
            )}
          </div>

          <div style={{ marginTop: '3rem' }}>
            <h3 className="font-display" style={{ marginBottom: '1rem', fontSize: '1.25rem' }}>יומן פעולות מנהל (Audit)</h3>
            <div className="card card-body" style={{ maxHeight: '420px', overflowY: 'auto' }}>
              <div style={{ display: 'grid', gap: '0.7rem' }}>
                {auditLogs.length ? auditLogs.map((log) => (
                  <div key={log.id} className="tile" style={{ padding: '0.8rem 0.9rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', alignItems: 'center' }}>
                      <strong style={{ fontSize: '0.9rem' }}>{log.action}</strong>
                      <span style={{ color: 'var(--ink-soft)', fontSize: '0.8rem' }}>{log.createdAt}</span>
                    </div>
                    <div style={{ marginTop: '0.3rem', color: 'var(--ink-soft)', fontSize: '0.85rem' }}>
                      {log.actorEmail} · {log.entityType} #{log.entityId || '-'}
                    </div>
                    {log.details ? (
                      <pre style={{ margin: '0.5rem 0 0', background: 'var(--paper-2)', padding: '0.5rem', borderRadius: '8px', fontSize: '0.75rem', overflowX: 'auto' }}>{JSON.stringify(log.details, null, 2)}</pre>
                    ) : null}
                  </div>
                )) : <div style={{ color: 'var(--ink-soft)' }}>עדיין לא נרשמו פעולות ניהול.</div>}
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

export default AdminPage;
