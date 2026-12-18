import React from 'react';
import { useTranslation } from 'react-i18next';
import { changeLanguage } from '../i18n';

export default function Navbar({ user, currentView, onNavigate }) {
  const { t, i18n } = useTranslation();
  return <header className="simple-nav">
    <div className="simple-wrap simple-nav__inner">
      <button className="simple-logo" onClick={() => onNavigate('landing', 'top')} aria-label="Furai, ke beranda">Furai<span>.</span></button>
      <nav aria-label={t('nav.navigation')}>
        {currentView === 'landing' && <>
          <a href="#cara-kerja">{t('nav.how')}</a>
          <a href="#privasi">{t('nav.privacy')}</a>
        </>}
      </nav>
      <div className="simple-nav__actions">
        <select className="simple-language" aria-label={t('nav.language')} value={i18n.language} onChange={(event) => changeLanguage(event.target.value)}><option value="en">EN</option><option value="id">ID</option></select>
        {user ? <>
          <button className="simple-nav__secondary" onClick={() => onNavigate('profile')}>{t('nav.profile')}</button>
          <button className="simple-button simple-button--small" onClick={() => onNavigate('study')}>{t('nav.study')}</button>
        </> : <>
          <button className="simple-nav__secondary" onClick={() => onNavigate('login')}>{t('nav.login')}</button>
          <button className="simple-button simple-button--small" onClick={() => onNavigate('register')}>{t('nav.register')}</button>
        </>}
      </div>
    </div>
  </header>;
}
