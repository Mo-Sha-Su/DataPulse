import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { Language, LanguageContext, translateWithLanguage, translations } from '../i18n/LanguageContext';
import { PricingPage } from '../pages/PricingPage';
import { LeftSidebar } from '../components/Sidebar/LeftSidebar';

const noop = () => {};

function renderWithLanguage(lang: Language, element: React.ReactElement): string {
  const isRtl = lang === 'ar';
  return renderToStaticMarkup(
    <LanguageContext.Provider
      value={{
        language: lang,
        setLanguage: noop,
        t: (key, params) => translateWithLanguage(lang, key, params),
        tPlural: (prefix, count) => `${count} ${prefix}`,
        formatNumber: (v) => String(v),
        formatDate: (v) => String(v),
        isRtl,
        dir: isRtl ? 'rtl' : 'ltr',
      }}
    >
      {element}
    </LanguageContext.Provider>
  );
}

describe('PricingPage plans & offer', () => {
  it('renders exactly the Basic ($0) and Upgrade ($25 offer instead of $30) plans', () => {
    const html = renderWithLanguage('en', <PricingPage currentUser={null} onNavigate={vi.fn()} />);

    expect(html).toContain('Basic');
    expect(html).toContain('$0');
    expect(html).toContain('Upgrade');
    expect(html).toContain('$25');
    expect(html).toContain('$30');
    expect(html).toContain('Save $5 · Instead of $30');
    expect(html).toContain('Up to 3 Uploaded Spreadsheets');
    expect(html).toContain('Up to 100,000 rows and 10 columns per spreadsheet');
    expect(html).toContain('Up to 100 MB per spreadsheet');
    expect(html).toContain('2 Dashboards &amp; 2 Reports');
    expect(html).toContain('Standard Charts &amp; Number Cards (no 3D charts)');
    expect(html).not.toContain('Enterprise');
    expect(html).not.toContain('$99');
  });

  it('localizes the two plans and offer cleanly in Arabic', () => {
    const html = renderWithLanguage('ar', <PricingPage currentUser={null} onNavigate={vi.fn()} />);

    expect(html).toContain(translations.ar.pricingPlanFreeName);
    expect(html).toContain(translations.ar.pricingPlanProName);
    expect(html).toContain(translations.ar.pricingPlanProOffer);
    expect(html).toContain('$0');
    expect(html).toContain('$25');
    expect(html).toContain('$30');
    expect(html).not.toContain(translations.ar.pricingPlanEntName);
  });

  it('hides 3D widget options for the Basic plan', () => {
    const html = renderWithLanguage('en', <LeftSidebar
      datasets={[]}
      onAddDataset={noop}
      onSelectDatasetToInspect={noop}
      onAddWidgetToCanvas={noop}
      is3dEnabled={false}
    />);

    expect(html).not.toContain(translations.en.threeDCategory);
    expect(html).not.toContain('Scatter 3D');
  });
});
