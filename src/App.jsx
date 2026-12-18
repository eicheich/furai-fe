'use client';

import { useEffect, useState } from 'react';
import { ArrowRight, Camera, ShieldCheck, Timer } from 'lucide-react';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import AuthPage from './components/AuthPage';
import StudyPage from './components/StudyPage';
import ProfilePage from './components/ProfilePage';
import { getSessionUser, getUserPreferencesFromDb, logoutSession } from './utils/db';

const protectedViews = new Set(['study', 'profile']);

function viewFromHash() {
  if (typeof window === 'undefined') return 'landing';
  const hash = window.location.hash.slice(1);
  if (['login', 'register', 'study', 'profile'].includes(hash)) return hash;
  return 'landing';
}

function clearLocalStudyData() {
  for (const key of Object.keys(localStorage)) {
    if (key.startsWith('furai_')) localStorage.removeItem(key);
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
  return <main className="simple-home">
    <section className="simple-hero" id="top">
      <div className="simple-wrap simple-hero__grid">
        <div className="simple-hero__copy">
          <span className="simple-eyebrow">FURAI · TEMAN BELAJAR</span>
          <h1>Belajar fokus.<br /><span>Duduk lebih nyaman.</span></h1>
          <p>Furai mengingatkan saat kamu mulai bungkuk. Nyalakan kamera, kalibrasi postur, lalu mulai sesi belajar 25 menit.</p>
          <div className="simple-hero__actions">
            <button className="simple-button simple-button--primary" onClick={onStart}>
              {user ? 'Mulai sesi belajar' : 'Mulai dengan Furai'} <ArrowRight size={18} />
            </button>
            <a href="#cara-kerja" className="simple-text-link">Lihat cara kerja</a>
          </div>
          <p className="simple-hero__note"><ShieldCheck size={16} /> Video diproses di browser, tanpa unggah rekaman.</p>
        </div>
        <div className="simple-preview" aria-label="Ilustrasi sesi belajar Furai">
          <div className="simple-preview__bar"><span>Furai / ruang belajar</span><span className="simple-preview__live"><i /> KAMERA LOKAL</span></div>
          <div className="simple-preview__image">
            <img src="/assets/shrimp-chair.svg" alt="Maskot Furai duduk di depan meja belajar" />
            <span className="simple-preview__status">Pengingat postur yang lembut</span>
          </div>
          <div className="simple-preview__bottom"><span><Timer size={16} /> Fokus</span><strong>25:00</strong><span>Siap mulai</span></div>
        </div>
      </div>
    </section>

    <section className="simple-how" id="cara-kerja">
      <div className="simple-wrap">
        <div className="simple-section-head"><span className="simple-eyebrow">CARA KERJA</span><h2>Tiga langkah, lalu belajar.</h2></div>
        <div className="simple-steps">
          <article><span className="simple-step-no">01</span><Camera size={27} /><h3>Izinkan kamera</h3><p>Furai membaca titik postur langsung di perangkatmu.</p></article>
          <article><span className="simple-step-no">02</span><span className="simple-step-symbol">姿</span><h3>Duduk tegak 5 detik</h3><p>Posisi ini menjadi acuan untuk mengingatkanmu.</p></article>
          <article><span className="simple-step-no">03</span><Timer size={27} /><h3>Mulai fokus</h3><p>Timer berjalan. Jika terlalu lama bungkuk, Furai memberi tanda.</p></article>
        </div>
      </div>
    </section>

    <section className="simple-privacy" id="privasi">
      <div className="simple-wrap simple-privacy__grid">
        <div><span className="simple-eyebrow">PRIVASI</span><h2>Kamera tetap di perangkatmu.</h2></div>
        <p>Video tidak direkam atau dikirim ke server. Akun menyimpan profil, pengaturan, dan ringkasan sesi belajar agar progresmu tersedia saat masuk kembali.</p>
      </div>
    </section>
  </main>;
}

export default function App() {
  const [view, setView] = useState(viewFromHash);
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const adoptUser = (nextUser) => {
    if (localStorage.getItem('furai_last_user_id') !== nextUser?.id) clearLocalStudyData();
    if (nextUser) localStorage.setItem('furai_last_user_id', nextUser.id);
    setUser(nextUser);
  };

  useEffect(() => {
    let active = true;
    getSessionUser().then(async ({ user: sessionUser }) => {
      if (!active) return;
      adoptUser(sessionUser);
      if (sessionUser) {
        try { await loadPreferences(); } catch (error) { console.warn('Preferences load failed:', error); }
      }
      if (!sessionUser && protectedViews.has(viewFromHash())) window.location.hash = 'login';
    }).catch((error) => {
      console.warn('Session load failed:', error);
      if (protectedViews.has(viewFromHash())) window.location.hash = 'login';
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const syncHash = () => {
      const next = viewFromHash();
      if (protectedViews.has(next) && !user) {
        window.location.hash = 'login';
        setView('login');
      } else setView(next);
    };
    window.addEventListener('hashchange', syncHash);
    return () => window.removeEventListener('hashchange', syncHash);
  }, [user]);

  const navigate = (next, section) => {
    if (protectedViews.has(next) && !user) next = 'login';
    setView(next);
    window.location.hash = next === 'landing' ? (section || 'top') : next;
    if (section) setTimeout(() => document.getElementById(section)?.scrollIntoView({ behavior: 'smooth' }), 30);
    else window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const logout = async () => {
    try { await logoutSession(); } catch (error) { window.alert(error.message); return; }
    clearLocalStudyData();
    setUser(null);
    navigate('landing');
  };

  const onAuthSuccess = async (account) => {
    adoptUser(account);
    try { await loadPreferences(); } catch (error) { console.warn('Preferences load failed:', error); }
    setView('study');
    window.location.hash = 'study';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (loading) return <div className="simple-loading">Furai</div>;

  return <div className="simple-app">
    {['landing', 'login', 'register'].includes(view) && <Navbar user={user} currentView={view} onNavigate={navigate} />}
    {view === 'landing' && <><LandingPage user={user} onStart={() => navigate(user ? 'study' : 'register')} /><Footer onNavigate={navigate} /></>}
    {['login', 'register'].includes(view) && <AuthPage initialMode={view} onBack={() => navigate('landing')} onSuccess={onAuthSuccess} />}
    {view === 'study' && user && <StudyPage user={user} onBackToHome={() => navigate('landing')} onOpenProfile={() => navigate('profile')} />}
    {view === 'profile' && user && <ProfilePage user={user} onUpdateUser={setUser} onLogout={logout} onBackToStudy={() => navigate('study')} onBackToHome={() => navigate('landing')} />}
  </div>;
}
