import React from 'react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import CommunityPage from '../src/pages/CommunityPage.jsx';
import ForumThreadPage from '../src/pages/ForumThreadPage.jsx';

vi.mock('../src/context/AuthContext', () => ({
  useAuth: () => ({
    isAuthenticated: true,
    member: {
      email: 'ui-test@example.com',
      name: 'בודק UI',
      phone: '0500000000',
    },
  }),
}));

vi.mock('../src/services/api', () => ({
  getCommunityAnnouncements: vi.fn().mockResolvedValue({ announcements: [{ id: 1, bannerText: 'הודעת מערכת' }] }),
  getCommunityPurchaseProducts: vi.fn().mockResolvedValue({ products: [] }),
  getForumCategories: vi.fn().mockResolvedValue({ categories: [{ id: 1, name: 'צרכנות' }] }),
  getForumThreads: vi.fn().mockResolvedValue({
    threads: [
      {
        id: 101,
        title: 'אשכול ניווט UI',
        category: 'צרכנות',
        authorName: 'דנה כ\'',
        createdAt: '2026-08-25T12:00:00Z',
        replyCount: 2,
      },
    ],
  }),
  getVotes: vi.fn().mockResolvedValue({ votes: [], selectedOptionId: null, round: null, candidates: [] }),
  getCommunityContent: vi.fn().mockResolvedValue({ content: [], archive: [] }),
  getForumBlockStatus: vi.fn().mockResolvedValue({ blocked: false }),
  createForumThread: vi.fn().mockResolvedValue({ thread: { id: 202 } }),
  castVote: vi.fn().mockResolvedValue({ votes: [], selectedOptionId: null, round: null, candidates: [] }),
  checkoutCommunityPurchaseProduct: vi.fn().mockResolvedValue({}),
  getForumThread: vi.fn().mockResolvedValue({
    thread: {
      id: 101,
      title: 'אשכול ניווט UI',
      category: 'צרכנות',
      authorName: 'דנה כ\'',
      createdAt: '2026-08-25T12:00:00Z',
      text: 'תוכן אשכול לבדיקה',
      keywords: ['בדיקה'],
    },
    replies: [
      { id: 1, authorName: 'רות ל\'', createdAt: '2026-08-25T13:00:00Z', text: 'תגובה ראשונה' },
    ],
  }),
  createForumReply: vi.fn().mockResolvedValue({ reply: { id: 99 } }),
}));

describe('Forum navigation UI', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('navigates from community forum list to dedicated thread page', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/community']}>
        <Routes>
          <Route path="/community" element={<CommunityPage />} />
          <Route path="/community/forum/:threadId" element={<ForumThreadPage />} />
        </Routes>
      </MemoryRouter>
    );

    const forumTab = await screen.findByRole('button', { name: 'פורומים' });
    await user.click(forumTab);

    const threadLink = await screen.findByRole('link', { name: /אשכול ניווט UI/i });
    await user.click(threadLink);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'אשכול ניווט UI', level: 1 })).toBeInTheDocument();
      expect(screen.getByText('תוכן אשכול לבדיקה')).toBeInTheDocument();
      expect(screen.getByText('תגובה ראשונה')).toBeInTheDocument();
    });
  });
});
