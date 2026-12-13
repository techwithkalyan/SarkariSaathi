// @vitest-environment jsdom
import React from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it } from 'vitest';
import { I18nextProvider } from 'react-i18next';
import i18n from '../../i18n';
import AlmostEligibleSection from './AlmostEligibleSection';

afterEach(async () => {
  cleanup();
  await i18n.changeLanguage('en');
});

const renderSection = (schemes) =>
  render(
    <I18nextProvider i18n={i18n}>
      <AlmostEligibleSection schemes={schemes} />
    </I18nextProvider>,
  );

describe('AlmostEligibleSection', () => {
  it('explains a single recorded blocker without promising eligibility', async () => {
    await i18n.changeLanguage('en');
    renderSection([{
      scheme_id: 'sample-1',
      name: 'Sample Scheme',
      reason: { rule: 'income', cap: 25000 },
    }]);

    expect(screen.getByRole('heading', { name: 'Schemes with one unmet listed rule' })).toBeInTheDocument();
    expect(screen.getByText('Sample Scheme')).toBeInTheDocument();
    expect(screen.getByText('Listed monthly household income cap: ₹25,000.')).toBeInTheDocument();
    expect(screen.getByText(/not a guarantee of eligibility/i)).toBeInTheDocument();
  });

  it('does not render when there are no near-miss schemes', () => {
    const { container } = renderSection([]);

    expect(container).toBeEmptyDOMElement();
  });

  it('has localized copy in each supported language', async () => {
    for (const language of ['hi', 'te', 'ta', 'kn']) {
      await i18n.changeLanguage(language);
      const { unmount } = renderSection([{
        scheme_id: 'sample-1',
        name: 'Sample Scheme',
        reason: { rule: 'land' },
      }]);

      expect(screen.getAllByRole('heading')[0].textContent).not.toBe('almostEligible.title');
      expect(screen.getByText('Sample Scheme')).toBeInTheDocument();
      unmount();
    }
  });
});
