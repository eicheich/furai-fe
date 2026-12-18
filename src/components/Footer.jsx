import React from 'react';

export default function Footer({ onNavigate }) {
  return <footer className="simple-footer">
    <div className="simple-wrap simple-footer__inner">
      <span className="simple-logo">Furai<span>.</span></span>
      <span>Belajar lebih nyaman, satu sesi setiap kali.</span>
      <button onClick={() => onNavigate('landing', 'top')}>Kembali ke atas ↑</button>
    </div>
  </footer>;
}
