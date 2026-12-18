import { useTranslation } from 'react-i18next';
import { changeLanguage } from '../i18n';
import { Timer, History, UserRound } from 'lucide-react';

export default function Navbar({ user, currentView, live }) {
  const { t, i18n } = useTranslation();
  return (
    <header className="mainbar">
      <div className="workspace-wrap">
        <a className="simple-logo" href={user ? '#study' : '#top'}>
          Furai<span>.</span>
        </a>
        <nav aria-label={t('nav.navigation')}>
          {user
            ? [
                ['study', Timer, 'nav.study'],
                ['history', History, 'journal.history'],
                ['profile', UserRound, 'nav.profile'],
              ].map(([key, Icon, label]) => (
                <a key={key} href={'#' + key} aria-current={key === currentView ? 'page' : undefined}>
                  <Icon size={18} />
                  {t(label)}
                </a>
              ))
            : currentView === 'landing' && (
                <>
                  <a href="#cara-kerja">{t('nav.how')}</a>
                  <a href="#privasi">{t('nav.privacy')}</a>
                </>
              )}
        </nav>
        {live && user && (
          <a className="live-link" href="#study">
            {t('journal.live')}
          </a>
        )}
        <select
          className="simple-language"
          aria-label={t('nav.language')}
          value={i18n.language}
          onChange={(e) => changeLanguage(e.target.value)}
        >
          <option value="en">EN</option>
          <option value="id">ID</option>
        </select>
        {user ? (
          <a className="workspace-profile" href="#profile" aria-label={t('nav.profile')}>
            {user.name.slice(0, 1).toUpperCase()}
          </a>
        ) : (
          <>
            <a href="#login">{t('nav.login')}</a>
            <a className="simple-button simple-button--small simple-button--primary" href="#register">
              {t('nav.register')}
            </a>
          </>
        )}
      </div>
    </header>
  );
}
