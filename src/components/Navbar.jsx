import React from 'react';

export default function Navbar({ user, currentView, onNavigate }) {
  return <header className="simple-nav">
    <div className="simple-wrap simple-nav__inner">
      <button className="simple-logo" onClick={() => onNavigate('landing', 'top')} aria-label="Furai, ke beranda">Furai<span>.</span></button>
      <nav aria-label="Navigasi utama">
        {currentView === 'landing' && <>
          <a href="#cara-kerja">Cara kerja</a>
          <a href="#privasi">Privasi</a>
        </>}
      </nav>
      <div className="simple-nav__actions">
        {user ? <>
          <button className="simple-nav__secondary" onClick={() => onNavigate('profile')}>Profil</button>
          <button className="simple-button simple-button--small" onClick={() => onNavigate('study')}>Ruang belajar</button>
        </> : <>
          <button className="simple-nav__secondary" onClick={() => onNavigate('login')}>Masuk</button>
          <button className="simple-button simple-button--small" onClick={() => onNavigate('register')}>Daftar</button>
        </>}
      </div>
    </div>
  </header>;
}
