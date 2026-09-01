import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import BenefitsPage from '../src/pages/BenefitsPage.jsx';
import BenefitPartnerPage from '../src/pages/BenefitPartnerPage.jsx';

vi.mock('../src/services/api.js', () => ({
  getBenefits: vi.fn().mockResolvedValue({
    benefits: [{
      id: 'test-benefit',
      name: 'עסק בדיקה',
      cat: 'כללי',
      perk: '10% הנחה',
      benefitText: 'הטבה לחברים',
      logo: '',
      branches: [],
    }],
  }),
}));

describe('Benefit navigation UI', () => {
  it('renders the selected benefit after opening its card', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/benefits']}>
        <Routes>
          <Route path="/benefits" element={<BenefitsPage />} />
          <Route path="/benefits/:businessId" element={<BenefitPartnerPage />} />
        </Routes>
      </MemoryRouter>
    );

    await user.click(await screen.findByRole('link', { name: 'מעבר לעסק עסק בדיקה' }));

    expect(await screen.findByRole('heading', { name: 'עסק בדיקה', level: 1 })).toBeInTheDocument();
    expect(screen.getByText('10% הנחה')).toBeInTheDocument();
  });
});