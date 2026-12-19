import { useEffect, useState } from 'react';
import { ArrowLeft, Check, LogOut, RotateCcw, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { changeLanguage } from '../i18n';
import { getUserSummaryStatsFromDb, resetUserData, saveUserPreferencesToDb, syncUserToDb } from '../utils/db';

import { readTimerSettings } from '../utils/timerSettings';
import { Progress } from './Progress';
import { Awards, History } from './Journal';
const read = (key, fallback) => localStorage.getItem(key) ?? fallback;

function TimerSettings({ live, onGoal }) {
  const { t } = useTranslation();
  const [values, setValues] = useState(readTimerSettings);
  const [notice, setNotice] = useState('');
  function save(event) {
    event.preventDefault();
    try {
      localStorage.setItem('furai_plan', JSON.stringify(values));
      onGoal(values.goal);
      setNotice('profile.saved');
    } catch {
      setNotice('journal.failed');
    }
  }
  return (
    <form className="timer-settings profile-form" onSubmit={save}>
      <h3>{t('profile.timer')}</h3>
      {['focus', 'rest', 'goal'].map((key) => (
        <label key={key}>
          {t('journal.' + key)}
          <input
            type="number"
            min={key === 'goal' ? 0.1 : 1}
            max={key === 'goal' ? 24 : 240}
            required={key !== 'goal'}
            step={key === 'goal' ? 'any' : 1}
            placeholder={key === 'goal' ? t('profile.optional') : undefined}
            value={values[key]}
            onChange={(event) => {
              setValues({ ...values, [key]: event.target.value });
              setNotice('');
            }}
          />
        </label>
      ))}
      {live && <small>{t('profile.nextSession')}</small>}
      <div>
        <button className="workspace-start">{t('profile.saveTimer')}</button>{' '}
        <span role="status">{notice && t(notice)}</span>
      </div>
    </form>
  );
}

export default function ProfilePage({ live, user, onUpdateUser, onLogout, sessionInfo, onRepeat }) {
  const { t, i18n } = useTranslation();
  const [goal, setGoal] = useState(() => readTimerSettings().goal);
  const [form, setForm] = useState({ name: user?.name || '', major: user?.major || '' });
  const [stats, setStats] = useState({ streak_days: 0, avg_score: 0, total_sprints: 0 });
  const [panel, setPanel] = useState(null);
  const [sound, setSound] = useState(read('furai_pref_sound', 'true') === 'true');
  const [sensitivity, setSensitivity] = useState(read('furai_pref_sens', 'medium'));
  const [message, setMessage] = useState('');
  const [confirmLogout, setConfirmLogout] = useState(false);

  useEffect(() => {
    const sync = () =>
      getUserSummaryStatsFromDb()
        .then((value) => {
          if (value) setStats(value);
        })
        .catch((error) => console.warn('Stats failed:', error));
    sync();
    window.addEventListener('focus-saved', sync);
    return () => window.removeEventListener('focus-saved', sync);
  }, []);
  useEffect(() => {
    setForm({ name: user?.name || '', major: user?.major || '' });
  }, [user]);
  useEffect(() => {
    if (!panel) return;
    const onKey = (event) => {
      if (event.key === 'Escape') setPanel(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [panel]);

  const saveProfile = async (event) => {
    event.preventDefault();
    try {
      const result = await syncUserToDb({
        email: user.email,
        name: form.name.trim(),
        major: form.major.trim(),
        archetype: user.archetypeId || 'coder',
        archetypeJp: user.archetypeJp || '',
      });
      onUpdateUser?.(result.user);
      setMessage('saved');
    } catch (error) {
      setMessage(error.message);
    }
  };
  const savePreference = (kind, value) => {
    const nextSound = kind === 'sound' ? value : sound;
    const nextSensitivity = kind === 'sensitivity' ? value : sensitivity;
    setSound(nextSound);
    setSensitivity(nextSensitivity);
    localStorage.setItem('furai_pref_sound', String(nextSound));
    localStorage.setItem('furai_pref_sens', nextSensitivity);
    saveUserPreferencesToDb(user.id, {
      soundEnabled: nextSound,
      sensitivity: nextSensitivity,
      potatoMode: read('furai_pref_potato', 'false') === 'true',
    }).catch((error) => setMessage(error.message));
  };
  const clearData = async () => {
    try {
      if (!window.confirm(t('journal.confirmReset'))) return;
      await resetUserData();
      localStorage.removeItem('furai_plan');
      sessionStorage.removeItem('furai_interrupted_' + user.id);
      for (const key of Object.keys(localStorage))
        if (key.startsWith('furai_outbox_' + user.id + '_')) localStorage.removeItem(key);
      ['furai_posture_baseline', 'furai_baseline_calibrated'].forEach((key) => localStorage.removeItem(key));
      setStats({ streak_days: 0, avg_score: 0, total_sprints: 0 });
      for (const key of Object.keys(localStorage))
        if (key.startsWith('furai_pref_')) localStorage.removeItem(key);
      window.location.reload();
    } catch (error) {
      setMessage(error.message);
    }
  };

  return (
    <div className="profile-page">
      <main className="workspace-wrap profile-main">
        <span className="simple-eyebrow">{t('profile.heading').toUpperCase()}</span>
        <div className="profile-card">
          <div className="profile-identity">
            <span className="profile-avatar">{(user?.name || 'U').trim().charAt(0).toUpperCase()}</span>
            <div>
              <h1>{user?.name || t('profile.heading')}</h1>
              <p>{user?.email}</p>
              {user?.major && <p>{user.major}</p>}
            </div>
          </div>
          <div className="profile-actions">
            <button
              className="workspace-start"
              onClick={() => {
                setPanel('edit');
                setMessage('');
              }}
            >
              {t('profile.edit')}
            </button>
            <button
              className="workspace-secondary"
              onClick={() => {
                setPanel('settings');
                setMessage('');
              }}
            >
              {t('profile.settings')}
            </button>
          </div>
        </div>
        <Progress
          goal={goal}
          elapsed={sessionInfo.elapsed}
          onRepeat={live || sessionInfo.busy ? null : onRepeat}
        />
        <div className="profile-stats">
          <div>
            <span>{t('profile.days')}</span>
            <strong>{Number(stats.streak_days) || 0}</strong>
          </div>
          <div>
            <span>{t('profile.average')}</span>
            <strong>{Math.round(Number(stats.avg_score) || 0)}%</strong>
          </div>
          <div>
            <span>{t('profile.sessions')}</span>
            <strong>{Number(stats.total_sprints) || 0}</strong>
          </div>
        </div>
        <Awards stats={stats} />
        <History compact />
        {live && <a href="#study">{t('journal.endFirst')}</a>}
        <div className="account-links">
          <a href="#reset">{t('journal.newPassword')}</a>
          <a href="#terms">{t('journal.terms')}</a>
          <button className="workspace-secondary" disabled={live} onClick={onLogout}>
            {t('profile.logout')}
          </button>
        </div>
      </main>
      {panel && (
        <div
          className="profile-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setPanel(null);
          }}
        >
          <div
            className="profile-dialog"
            role="dialog"
            aria-modal="true"
            aria-label={t(panel === 'edit' ? 'profile.edit' : 'profile.settings')}
          >
            <div className="profile-dialog__head">
              <h2>{t(panel === 'edit' ? 'profile.edit' : 'profile.settings')}</h2>
              <button autoFocus onClick={() => setPanel(null)} aria-label={t('profile.close')}>
                <X size={20} />
              </button>
            </div>
            {panel === 'edit' ? (
              <form onSubmit={saveProfile} className="profile-form">
                <label>
                  {t('profile.name')}
                  <input
                    value={form.name}
                    onChange={(event) => setForm({ ...form, name: event.target.value })}
                    required
                  />
                </label>
                <label>
                  {t('profile.email')}
                  <input value={user.email} readOnly />
                </label>
                <label>
                  {t('profile.studying')}
                  <input
                    value={form.major}
                    onChange={(event) => setForm({ ...form, major: event.target.value })}
                  />
                </label>
                <button className="workspace-start" type="submit">
                  {t('profile.save')}
                </button>
              </form>
            ) : (
              <div className="profile-settings">
                <TimerSettings live={live} onGoal={setGoal} />
                <label>
                  {t('profile.language')}
                  <select value={i18n.language} onChange={(event) => changeLanguage(event.target.value)}>
                    <option value="en">English</option>
                    <option value="id">Indonesia</option>
                  </select>
                </label>
                <label>
                  {t('profile.sound')}
                  <select
                    value={String(sound)}
                    onChange={(event) => savePreference('sound', event.target.value === 'true')}
                  >
                    <option value="true">{t('profile.on')}</option>
                    <option value="false">{t('profile.off')}</option>
                  </select>
                </label>
                <label>
                  {t('profile.sensitivity')}
                  <select
                    value={sensitivity}
                    onChange={(event) => savePreference('sensitivity', event.target.value)}
                  >
                    <option value="low">{t('profile.low')}</option>
                    <option value="medium">{t('profile.medium')}</option>
                    <option value="high">{t('profile.high')}</option>
                  </select>
                </label>
                <div className="profile-danger">
                  <div>
                    <strong>{t('profile.reset')}</strong>
                    <p>{t('profile.resetHelp')}</p>
                  </div>
                  <button disabled={live} onClick={clearData}>
                    <RotateCcw size={16} /> {t('profile.reset')}
                  </button>
                </div>
                <div className="profile-danger">
                  <strong>{t('profile.logout')}</strong>
                  {confirmLogout ? (
                    <div>
                      <button onClick={onLogout}>
                        <LogOut size={16} /> {t('profile.confirm')}
                      </button>
                      <button onClick={() => setConfirmLogout(false)}>{t('profile.cancel')}</button>
                    </div>
                  ) : (
                    <button disabled={live} onClick={() => setConfirmLogout(true)}>
                      {t('profile.logout')}
                    </button>
                  )}
                </div>
              </div>
            )}
            {message && (
              <p className="profile-message" role="status">
                {message === 'saved' || message === 'resetDone' ? <Check size={16} /> : null}
                {message === 'saved' || message === 'resetDone' ? t(`profile.${message}`) : message}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
