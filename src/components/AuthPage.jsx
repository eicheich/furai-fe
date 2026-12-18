import React, { useEffect, useState } from 'react';
import { ArrowRight, Eye, EyeOff } from 'lucide-react';
import { authenticate } from '../utils/db';

export default function AuthPage({ initialMode = 'login', onBack, onSuccess }) {
  const [mode, setMode] = useState(initialMode);
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => { setMode(initialMode); setError(''); setMessage(''); }, [initialMode]);

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    setMessage('');
    if (form.password.length < 12) { setError('Kata sandi minimal 12 karakter.'); return; }
    if (mode === 'register' && !form.name.trim()) { setError('Isi namamu dulu.'); return; }
    setPending(true);
    try {
      const result = await authenticate(mode, {
        name: form.name.trim(), email: form.email.trim(), password: form.password,
        archetypeId: 'coder', archetypeJp: '自習',
      });
      if (result.pendingVerification) {
        setMessage('Cek email untuk konfirmasi akun, lalu masuk ke Furai.');
      } else if (result.user) {
        await onSuccess?.(result.user);
      }
    } catch (failure) { setError(failure.message || 'Coba lagi sebentar.'); }
    finally { setPending(false); }
  };

  return <main className="simple-auth">
    <div className="simple-auth__card">
      <button className="simple-back" onClick={onBack}>← Kembali</button>
      <span className="simple-eyebrow">RUANG BELAJAR FURAI</span>
      <h1>{mode === 'login' ? 'Selamat datang kembali.' : 'Mulai belajar bersama Furai.'}</h1>
      <p className="simple-auth__intro">{mode === 'login' ? 'Masuk untuk melanjutkan sesi belajarmu.' : 'Buat akun untuk menyimpan pengaturan dan ringkasan sesi.'}</p>

      <div className="simple-auth__tabs" role="tablist" aria-label="Pilih jenis akun">
        <button role="tab" aria-selected={mode === 'login'} className={mode === 'login' ? 'is-active' : ''} onClick={() => { setMode('login'); setError(''); setMessage(''); }}>Masuk</button>
        <button role="tab" aria-selected={mode === 'register'} className={mode === 'register' ? 'is-active' : ''} onClick={() => { setMode('register'); setError(''); setMessage(''); }}>Daftar</button>
      </div>

      {error && <p className="simple-auth__error" role="alert">{error}</p>}
      {message && <p className="simple-auth__success" role="status">{message}</p>}
      <form onSubmit={submit} className="simple-auth__form">
        {mode === 'register' && <label>Nama<input autoComplete="name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Nama panggilanmu" required /></label>}
        <label>Email<input type="email" autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="nama@email.com" required /></label>
        <label>Kata sandi<span className="simple-auth__password"><input type={showPassword ? 'text' : 'password'} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="Minimal 12 karakter" required /><button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}>{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button></span></label>
        <button type="submit" disabled={pending} className="simple-button simple-button--primary simple-auth__submit">{pending ? 'Memproses…' : mode === 'login' ? 'Masuk ke ruang belajar' : 'Buat akun'} <ArrowRight size={18} /></button>
      </form>
      <p className="simple-auth__foot">Video kamera diproses di browser. Akun hanya menyimpan profil dan ringkasan belajar.</p>
    </div>
    <div className="simple-auth__art" aria-hidden="true"><img src="/assets/shrimp-chair.svg" alt="" /><span>Duduk nyaman.<br />Belajar fokus.</span></div>
  </main>;
}
