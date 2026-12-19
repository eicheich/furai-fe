'use client';

import { useEffect, useState } from 'react';
import { ArrowRight, Camera, ShieldCheck, Timer } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { initializeLanguage } from './i18n';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import AuthPage from './components/AuthPage';
import StudyPage from './components/StudyPage';
import ProfilePage from './components/ProfilePage';
import { getSessionUser, getUserPreferencesFromDb, logoutSession } from './utils/db';

import { History, Password, Terms } from './components/Journal';
const protectedViews = new Set(['study', 'profile', 'history', 'reset']);
function route(user) {
  const view = viewFromHash();
  if (!user && protectedViews.has(view)) return view === 'reset' ? 'expired' : 'login';
  if (user && ['landing', 'login', 'register', 'forgot'].includes(view)) return 'study';
  return view;
}

function viewFromHash() {
  if (typeof window === 'undefined') return 'landing';
  const hash = window.location.hash.slice(1);
  if (['login', 'register', 'forgot', 'expired', 'terms', ...protectedViews].includes(hash)) return hash;
  return 'landing';
}

function clearLocalStudyData() {
  for (const key of Object.keys(localStorage)) {
    if (key.startsWith('furai_') && key !== 'furai_language' && !key.startsWith('furai_outbox_'))
      localStorage.removeItem(key);
  }
}

async function loadPreferences() {
  const { preferences } = await getUserPreferencesFromDb();
  if (!preferences) return;
  localStorage.setItem('furai_pref_sound', String(preferences.sound_enabled));
  localStorage.setItem('furai_pref_sens', preferences.sensitivity);
  localStorage.setItem('furai_pref_potato', String(preferences.potato_mode));
}

function LandingPage({ user, onStart }) {
  const { t } = useTranslation();
  return (
    <main className="simple-home">
      <section className="simple-hero" id="top">
        <div className="simple-wrap simple-hero__grid">
          <div className="simple-hero__copy">
            <span className="simple-eyebrow">{t('home.eyebrow')}</span>
            <h1>
              {t('home.title1')}
              <br />
              <span>{t('home.title2')}</span>
            </h1>
            <p>{t('home.intro')}</p>
            <div className="simple-hero__actions">
              <button className="simple-button simple-button--primary" onClick={onStart}>
                {user ? t('home.resume') : t('home.start')} <ArrowRight size={18} />
              </button>
              <a href="#cara-kerja" className="simple-text-link">
                {t('home.howLink')}
              </a>
            </div>
            <p className="simple-hero__note">
              <ShieldCheck size={16} /> {t('home.local')}
            </p>
          </div>
          <div className="simple-preview" aria-label={t('home.preview')}>
            <div className="simple-preview__bar">
              <span>{t('home.preview')}</span>
              <span className="simple-preview__live">
                <i /> {t('home.cameraLocal')}
              </span>
            </div>
            <div className="simple-preview__image">
              <img src="/assets/shrimp-chair.svg" alt="Furai mascot sitting at a desk" />
              <span className="simple-preview__status">{t('home.gentle')}</span>
            </div>
            <div className="simple-preview__bottom">
              <span>
                <Timer size={16} /> {t('home.focus')}
              </span>
              <strong>25:00</strong>
              <span>{t('home.ready')}</span>
            </div>
          </div>
        </div>
      </section>

      <section className="simple-how" id="cara-kerja">
        <div className="simple-wrap">
          <div className="simple-section-head">
            <span className="simple-eyebrow">{t('nav.how').toUpperCase()}</span>
            <h2>{t('home.howTitle')}</h2>
          </div>
          <div className="simple-steps">
            <article>
              <span className="simple-step-no">01</span>
              <Camera size={27} />
              <h3>{t('home.step1')}</h3>
              <p>{t('home.step1body')}</p>
            </article>
            <article>
              <span className="simple-step-no">02</span>
              <ShieldCheck size={27} />
              <h3>{t('home.step2')}</h3>
              <p>{t('home.step2body')}</p>
            </article>
            <article>
              <span className="simple-step-no">03</span>
              <Timer size={27} />
              <h3>{t('home.step3')}</h3>
              <p>{t('home.step3body')}</p>
            </article>
          </div>
        </div>
      </section>

      <section className="simple-privacy" id="privasi">
        <div className="simple-wrap simple-privacy__grid">
          <div>
            <span className="simple-eyebrow">{t('nav.privacy').toUpperCase()}</span>
            <h2>{t('home.privacyTitle')}</h2>
          </div>
          <p>{t('home.privacyBody')}</p>
        </div>
      </section>
    </main>
  );
}

export default function App() {
  const [sessionInfo, setSessionInfo] = useState({ elapsed: 0, busy: false });
  const [repeatTopic, setRepeatTopic] = useState('');
  const [live, setLive] = useState(false);
  const [view, setView] = useState(viewFromHash);
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const adoptUser = (nextUser) => {
    if (localStorage.getItem('furai_last_user_id') !== nextUser?.id) clearLocalStudyData();
    if (nextUser) localStorage.setItem('furai_last_user_id', nextUser.id);
    setUser(nextUser);
  };

  useEffect(() => {
    initializeLanguage();
    let active = true;
    getSessionUser()
      .then(async ({ user: sessionUser }) => {
        if (!active) return;
        adoptUser(sessionUser);
        if (sessionUser) {
          try {
            await loadPreferences();
          } catch (error) {
            console.warn('Preferences load failed:', error);
          }
        }
      })
      .catch((error) => {
        console.warn('Session load failed:', error);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (loading) return;
    const syncHash = () => {
      const next = route(user);
      if (next !== viewFromHash()) history.replaceState(null, '', '#' + next);
      setView(next);
      if (next !== 'landing') window.scrollTo(0, 0);
    };
    syncHash();
    window.addEventListener('hashchange', syncHash);
    return () => window.removeEventListener('hashchange', syncHash);
  }, [user, loading]);

  const navigate = (next, section) => {
    if (protectedViews.has(next) && !user) next = 'login';
    setView(next);
    window.location.hash = next === 'landing' ? section || 'top' : next;
    if (section)
      setTimeout(() => document.getElementById(section)?.scrollIntoView({ behavior: 'smooth' }), 30);
    else window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const logout = async () => {
    try {
      await logoutSession();
    } catch (error) {
      window.alert(error.message);
      return;
    }
    sessionStorage.removeItem('furai_interrupted_' + user.id);
    clearLocalStudyData();
    setUser(null);
    navigate('landing');
  };

  const onAuthSuccess = async (account) => {
    setLoading(true);
    adoptUser(account);
    try {
      await loadPreferences();
    } catch (error) {
      console.warn('Preferences load failed:', error);
    }
    setLoading(false);
    setView('study');
    window.location.hash = 'study';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (loading || (user && view === 'landing') || (!user && protectedViews.has(view)))
    return <div className="simple-loading">Furai</div>;

  return (
    <div className="simple-app">
      <Navbar live={live} user={user} currentView={view} />
      {view === 'terms' && <Terms user={user} />}
      {['reset', 'forgot', 'expired'].includes(view) && <Password key={view} mode={view} />}
      {view === 'history' && (
        <main className="workspace-wrap profile-main">
          <History />
        </main>
      )}
      {view === 'landing' && (
        <>
          <LandingPage user={user} onStart={() => navigate(user ? 'study' : 'register')} />
          <Footer onNavigate={navigate} />
        </>
      )}
      {['login', 'register'].includes(view) && (
        <AuthPage
          initialMode={view}
          onMode={navigate}
          onBack={() => navigate('landing')}
          onSuccess={onAuthSuccess}
        />
      )}
      {user && (
        <div hidden={view !== 'study'}>
          <StudyPage
            onSessionInfo={setSessionInfo}
            repeatTopic={repeatTopic}
            onRepeatHandled={setRepeatTopic}
            onLive={setLive}
            key={user.id}
            user={user}
            visible={view === 'study'}
          />
        </div>
      )}
      {view === 'profile' && user && (
        <ProfilePage
          live={live}
          sessionInfo={sessionInfo}
          user={user}
          onUpdateUser={setUser}
          onLogout={logout}
          onRepeat={(topic) => {
            setRepeatTopic(topic);
            navigate('study');
          }}
          onBackToHome={() => navigate('landing')}
        />
      )}
    </div>
  );
}
