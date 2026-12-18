import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { changeLanguage } from '../i18n';
import { Timer, History, Globe2, ChevronDown, Video, Menu, X } from 'lucide-react';
import styles from './Navbar.module.css';

function Brand({ signedIn }) {
  return (
    <a className={styles.brand} href={signedIn ? '#study' : '#top'}>
      <svg width="36" height="36" viewBox="0 0 40 40" fill="none" aria-hidden="true">
        <path d="M4 17C8 4 27 4 33 16C38 26 30 35 20 33L23 26C29 26 29 19 24 18L12 22Z" fill="#ff9465" />
        <path d="M20 32Q13 37 8 31L14 28L11 23Q19 22 20 32Z" fill="#ffc47c" />
        <path d="M17 21Q17 13 23 9M25 18Q28 15 33 15M27 24L34 26" stroke="#192153" strokeWidth="2" />
        <circle cx="11" cy="15" r="2" fill="#192153" />
        <path d="M7 13Q1 10 4 6M9 12Q7 6 13 3" stroke="#ff9465" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
      Furai
    </a>
  );
}

export default function Navbar({ user, currentView, live }) {
  const { t, i18n } = useTranslation();
  const [open, setOpen] = useState(false);
  const header = useRef(null);
  const toggle = useRef(null);
  const landing = !user && currentView === 'landing';
  useEffect(() => {
    if (!open) return;
    const outside = (e) => {
      if (!header.current?.contains(e.target)) setOpen(false);
    };
    const escape = (e) => {
      if (e.key === 'Escape') {
        setOpen(false);
        toggle.current?.focus();
      }
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('focusin', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('focusin', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);
  useEffect(() => setOpen(false), [currentView]);
  return (
    <header className={styles.bar} ref={header}>
      <div className={user ? 'workspace-wrap' : 'simple-wrap'}>
        <Brand signedIn={!!user} />
        {landing && (
          <button
            className={styles.toggle}
            ref={toggle}
            aria-expanded={open}
            aria-controls="public-nav"
            aria-label={t(open ? 'profile.close' : 'nav.navigation')}
            onClick={() => setOpen(!open)}
          >
            {open ? <X size={22} /> : <Menu size={22} />}
          </button>
        )}
        {(user || landing) && (
          <nav
            id={user ? 'study-nav' : 'public-nav'}
            aria-label={t('nav.navigation')}
            className={user ? styles.tabs : styles.public}
            data-open={open}
            onClick={() => setOpen(false)}
          >
            {user ? (
              [
                ['study', Timer, 'nav.study'],
                ['history', History, 'journal.history'],
              ].map(([key, Icon, label]) => (
                <a
                  key={key}
                  href={'#' + key}
                  aria-label={t(label)}
                  title={t(label)}
                  aria-current={currentView === key ? 'page' : undefined}
                >
                  <Icon size={19} />
                  <span>{t(label)}</span>
                </a>
              ))
            ) : (
              <>
                <a href="#cara-kerja">{t('nav.how')}</a>
                <a href="#privasi">{t('nav.privacy')}</a>
                <a href="#terms">{t('journal.terms')}</a>
              </>
            )}
          </nav>
        )}
        <div className={styles.tools}>
          {user && live && (
            <a href="#study" className={styles.live} aria-label={t('journal.live')} title={t('journal.live')}>
              <Video size={16} />
              <span>{t('journal.live')}</span>
            </a>
          )}
          <label className={styles.language}>
            <Globe2 size={16} />
            {i18n.language.toUpperCase()}
            <ChevronDown size={13} />
            <select
              aria-label={t('nav.language')}
              value={i18n.language}
              onChange={(e) => changeLanguage(e.target.value)}
            >
              <option value="en">English</option>
              <option value="id">Bahasa Indonesia</option>
            </select>
          </label>
          {user ? (
            <a
              href="#profile"
              className={styles.account}
              aria-label={t('nav.profile')}
              title={t('nav.profile')}
              aria-current={currentView === 'profile' ? 'page' : undefined}
            >
              <b>{user.name.trim().slice(0, 1).toUpperCase()}</b>
              <span>{user.name.trim().split(/\s+/)[0]}</span>
            </a>
          ) : (
            <>
              {currentView !== 'login' && <a href="#login">{t('nav.login')}</a>}
              {currentView !== 'register' && (
                <a className={styles.join} href="#register">
                  {t('nav.register')}
                </a>
              )}
            </>
          )}
        </div>
      </div>
    </header>
  );
}
