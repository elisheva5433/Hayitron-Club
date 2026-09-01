import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { render, screen } from '@testing-library/react';
import CardBenefitsPage from '../src/pages/CardBenefitsPage.jsx';

vi.mock('../src/services/api.js', () => ({
  getCardBenefits: vi.fn().mockResolvedValue({
    card: { title: 'כרטיס בדיקה' },
    benefits: [
      { id: 'brand-jerusalem', name: 'מותג בדיקה - ירושלים', perk: '10% הנחה', logo: '' },
      { id: 'brand-bnei-brak', name: 'מותג בדיקה - בני ברק', perk: '10% הנחה', logo: '' },
    ],
  }),
}));

describe('Card benefits UI', () => {
  it('shows one card for multiple branches of the same business', async () => {
    render(
      <MemoryRouter initialEntries={['/cards/test/benefits']}>
        <Routes>
          <Route path="/cards/:cardId/benefits" element={<CardBenefitsPage />} />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByText('1 הטבות זמינות במסלול זה')).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: /מעבר לעסק מותג בדיקה/i })).toHaveLength(1);
  });
});