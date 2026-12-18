import React, { useEffect, useState } from 'react';
import { ArrowRight, Eye, EyeOff } from 'lucide-react';
import { authenticate } from '../utils/db';
import { useTranslation } from 'react-i18next';

export default function AuthPage({ initialMode = 'login', onBack, onSuccess, onMode }) {
  const { t } = useTranslation();
  const [mode, setMode] = useState(initialMode);
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    setMode(initialMode);
    setError('');
    setMessage('');
  }, [initialMode]);

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    setMessage('');
    if (mode === 'register' && form.password.length < 12) {
      setError(t('auth.shortPassword'));
      return;
    }
    if (mode === 'register' && !form.name.trim()) {
      setError(t('auth.nameRequired'));
      return;
    }
    setPending(true);
    try {
      const result = await authenticate(mode, {
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
        archetypeId: 'coder',
        archetypeJp: '自習',
      });
      if (result.pendingVerification) {
        setMessage(t('auth.verify'));
      } else if (result.user) {
        await onSuccess?.(result.user);
      }
    } catch (failure) {
      setError(failure.message || t('auth.error'));
    } finally {
      setPending(false);
    }
  };

  return (
    <main className="simple-auth">
      <div className="simple-auth__card">
        <button className="simple-back" onClick={onBack}>
          ← {t('auth.back')}
        </button>
        <span className="simple-eyebrow">{t('auth.eyebrow')}</span>
        <h1>{mode === 'login' ? t('auth.welcome') : t('auth.join')}</h1>
        <p className="simple-auth__intro">{mode === 'login' ? t('auth.loginIntro') : t('auth.joinIntro')}</p>

        <div className="simple-auth__tabs" role="tablist" aria-label={t('auth.eyebrow')}>
          <button
            role="tab"
            aria-selected={mode === 'login'}
            className={mode === 'login' ? 'is-active' : ''}
            onClick={() => {
              onMode('login');
              setError('');
              setMessage('');
            }}
          >
            {t('auth.login')}
          </button>
          <button
            role="tab"
            aria-selected={mode === 'register'}
            className={mode === 'register' ? 'is-active' : ''}
            onClick={() => {
              onMode('register');
              setError('');
              setMessage('');
            }}
          >
            {t('auth.register')}
          </button>
        </div>

        {error && (
          <p className="simple-auth__error" role="alert">
            {error}
          </p>
        )}
        {message && (
          <p className="simple-auth__success" role="status">
            {message}
          </p>
        )}
        <form onSubmit={submit} className="simple-auth__form">
          {mode === 'register' && (
            <label>
              {t('auth.name')}
              <input
                autoComplete="name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder={t('auth.namePlaceholder')}
                required
              />
            </label>
          )}
          <label>
            {t('auth.email')}
            <input
              type="email"
              autoComplete="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="you@example.com"
              required
            />
          </label>
          <label>
            {t('auth.password')}
            <span className="simple-auth__password">
              <input
                type={showPassword ? 'text' : 'password'}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder={mode === 'login' ? '' : t('auth.passwordPlaceholder')}
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? t('auth.hide') : t('auth.show')}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </span>
          </label>
          <button
            type="submit"
            disabled={pending}
            className="simple-button simple-button--primary simple-auth__submit"
          >
            {pending
              ? t('auth.pending')
              : mode === 'login'
                ? t('auth.submitLogin')
                : t('auth.submitRegister')}{' '}
            <ArrowRight size={18} />
          </button>
        </form>
        <a className="simple-text-link" href={mode === 'login' ? '#forgot' : '#terms'}>
          {t(mode === 'login' ? 'journal.forgot' : 'journal.terms')}
        </a>
        <p className="simple-auth__foot">{t('auth.foot')}</p>
      </div>
      <div className="simple-auth__art" aria-hidden="true">
        <img src="/assets/shrimp-chair.svg" alt="" />
        <span>
          {t('home.title2')}
          <br />
          {t('home.title1')}
        </span>
      </div>
    </main>
  );
}
