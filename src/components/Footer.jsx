import React from 'react';
import { useTranslation } from 'react-i18next';

export default function Footer({ onNavigate }) {
  const { t } = useTranslation();
  return <footer className="simple-footer">
    <div className="simple-wrap simple-footer__inner">
      <span className="simple-logo">Furai<span>.</span></span>
      <span>{t('home.footer')}</span>
      <a href="#terms">{t("journal.terms")}</a><button onClick={() => onNavigate('landing', 'top')}>{t('home.top')}</button>
    </div>
  </footer>;
}
