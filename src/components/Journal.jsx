import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { BookOpen, ArrowRight, Trophy, CalendarDays, Timer, Lock } from 'lucide-react';
import { historyPage, saveNote, passwordRequest } from '../utils/db';
import { formatClock } from '../utils/studyFlow';

export function Reflection({ session, onDone }) {
  const { t } = useTranslation();
  const [form, set] = useState({
    id: session.id,
    topic: session.topic || '',
    reflection: session.reflection || '',
    milestone: session.milestone || '',
  });
  const [state, status] = useState('');
  async function submit(e) {
    e.preventDefault();
    status('busy');
    try {
      await saveNote(form);
      window.dispatchEvent(new Event('journal-saved'));
      onDone(form);
    } catch {
      status('failed');
    }
  }
  return (
    <form className="profile-form notes" onSubmit={submit}>
      {['topic', 'reflection', 'milestone'].map((key, i) => (
        <label key={key}>
          {t('journal.' + key)}
          <textarea
            rows={i === 1 ? 3 : 1}
            maxLength={[120, 2000, 240][i]}
            value={form[key]}
            onChange={(e) => set({ ...form, [key]: e.target.value })}
          />
        </label>
      ))}
      {state === 'failed' && <p role="alert">{t('journal.failed')}</p>}
      <div>
        <button className="workspace-start" disabled={state === 'busy'}>
          {t('profile.save')}
        </button>{' '}
        <button type="button" className="workspace-secondary" onClick={() => onDone(null)}>
          {t('profile.cancel')}
        </button>
      </div>
    </form>
  );
}

export function History({ compact = false }) {
  const { t, i18n } = useTranslation();
  const [active, open] = useState(null);
  const [revision, refresh] = useState(0);
  useEffect(() => {
    const sync = () => {
      if (!active) refresh((n) => n + 1);
    };
    window.addEventListener('focus-saved', sync);
    return () => window.removeEventListener('focus-saved', sync);
  }, [active]);
  const [rows, set] = useState([]),
    [page, jump] = useState(0),
    [more, next] = useState(false),
    [state, status] = useState('loading');
  useEffect(() => {
    let live = true;
    status('loading');
    historyPage(page)
      .then((data) => {
        if (live) {
          set(data.sessions);
          next(data.more);
          status('');
        }
      })
      .catch(() => {
        if (live) status('failed');
      });
    return () => {
      live = false;
    };
  }, [page, revision]);
  return (
    <section className="journal">
      <div className="journal-head">
        <h2>{t(compact ? 'journal.recent' : 'journal.history')}</h2>
        {compact && (
          <a href="#history">
            {t('journal.all')} <ArrowRight size={16} />
          </a>
        )}
      </div>
      {state ? (
        <p role="status">{t('journal.' + state)}</p>
      ) : !rows.length ? (
        <p>{t('journal.empty')}</p>
      ) : (
        rows.slice(0, compact ? 3 : 20).map((row) => (
          <article key={row.id}>
            <button
              className="entry"
              aria-expanded={active === row.id}
              onClick={() => open(active === row.id ? null : row.id)}
            >
              <BookOpen size={20} />
              <span>
                <b>{row.topic || t('study.session', { count: row.sprint_number })}</b>
                <small>
                  {new Date(row.created_at).toLocaleString(i18n.language, {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  })}{' '}
                  · {t(row.status === 'completed' ? 'journal.complete' : 'journal.partial')}
                </small>
              </span>
              <strong>
                {formatClock(row.actual_duration_sec * 1000)} / {formatClock(row.planned_duration_sec * 1000)}
              </strong>
              <ArrowRight size={17} />
            </button>
            {row.milestone && (
              <p>
                <Trophy size={15} /> {row.milestone}
              </p>
            )}
            {active === row.id && (
              <>
                <p>
                  {t('study.score')} {row.upright_score == null ? '—' : row.upright_score + '%'} ·{' '}
                  {t('study.reminders')} {row.slouch_alert_count ?? 0}
                </p>
                <Reflection
                  session={row}
                  onDone={(form) => {
                    if (form) set(rows.map((r) => (r.id === form.id ? { ...r, ...form } : r)));
                    open(null);
                  }}
                />
              </>
            )}
          </article>
        ))
      )}
      {!compact && (
        <div>
          {page > 0 && (
            <button className="workspace-secondary" onClick={() => jump(page - 1)}>
              {t('journal.newer')}
            </button>
          )}{' '}
          {more && (
            <button className="workspace-secondary" onClick={() => jump(page + 1)}>
              {t('journal.older')}
            </button>
          )}
        </div>
      )}
    </section>
  );
}

export function Awards({ stats }) {
  const { t } = useTranslation();
  return (
    <section className="journal">
      <h2>{t('journal.awards')}</h2>
      <div className="awards">
        {[
          [BookOpen, 'first', stats.total_sprints, 1],
          [CalendarDays, 'days', stats.streak_days, 3],
          [Timer, 'ten', stats.total_sprints, 10],
        ].map(([Icon, key, value, target]) => (
          <div key={key} className={value >= target ? 'earned' : ''}>
            <Icon />
            <b>{t('journal.' + key)}</b>
            <small>
              {value >= target ? <Trophy size={15} /> : <Lock size={14} />} {Math.min(value, target)} /{' '}
              {target}
            </small>
          </div>
        ))}
      </div>
    </section>
  );
}

export function Password({ mode }) {
  const { t } = useTranslation();
  const [state, status] = useState('');
  const reset = mode === 'reset';
  async function send(e) {
    e.preventDefault();
    const values = Object.fromEntries(new FormData(e.currentTarget));
    if (reset && values.password !== values.repeat) return status('mismatch');
    status('busy');
    try {
      await passwordRequest(values);
      status(reset ? 'changed' : 'sent');
    } catch {
      status('failed');
    }
  }
  return (
    <main className="profile-dialog standalone">
      <h1>{t(reset ? 'journal.newPassword' : 'journal.forgot')}</h1>
      {mode === 'expired' && <p>{t('journal.expired')}</p>}
      {!['changed', 'sent'].includes(state) && (
        <form className="profile-form" onSubmit={send}>
          {reset ? (
            ['password', 'repeat'].map((key) => (
              <label key={key}>
                {t(key === 'password' ? 'auth.password' : 'journal.repeat')}
                <input
                  required
                  name={key}
                  autoComplete="new-password"
                  type="password"
                  placeholder={t('auth.passwordPlaceholder')}
                  minLength={12}
                  maxLength={128}
                />
              </label>
            ))
          ) : (
            <label>
              {t('auth.email')}
              <input required name="email" type="email" autoComplete="email" />
            </label>
          )}
          <button className="workspace-start" disabled={state === 'busy'}>
            {t(reset ? 'profile.save' : 'journal.send')}
          </button>
        </form>
      )}
      {state && <p role="status">{t('journal.' + state)}</p>}
      <a href={reset ? '#study' : '#login'}>{t(reset ? 'nav.study' : 'nav.login')}</a>
    </main>
  );
}

export function Terms({ user }) {
  const { t } = useTranslation();
  return (
    <main className="journal standalone">
      <h1>{t('journal.terms')}</h1>
      {['usage', 'privacy', 'account', 'delete'].map((k) => (
        <p key={k}>{t('journal.' + k)}</p>
      ))}
      <a href={user ? '#study' : '#login'}>{t(user ? 'nav.study' : 'nav.login')}</a>
    </main>
  );
}
