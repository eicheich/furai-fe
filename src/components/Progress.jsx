import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowUpRight, CheckCircle2, RotateCcw } from 'lucide-react';
import { recentFocus, saveStudySessionToDb } from '../utils/db';
import { dayKey, weekSummary } from '../utils/progress';

export function useSessionSync(userId, setReview) {
  const [pending, setPending] = useState(false);
  const [missing, setMissing] = useState(false);
  const [revision, refresh] = useState(0);
  const prefix = 'furai_outbox_' + userId + '_';
  const buffer = useRef(new Map());
  const sending = useRef(new Set());
  const flush = useCallback(async () => {
    for (const key of Object.keys(localStorage).filter((key) => key.startsWith(prefix))) {
      try {
        buffer.current.set(key, JSON.parse(localStorage.getItem(key)));
      } catch {}
    }
    for (const [key, row] of buffer.current) {
      if (sending.current.has(key)) continue;
      sending.current.add(key);
      try {
        const result = await saveStudySessionToDb(row);
        localStorage.removeItem(key);
        buffer.current.delete(key);
        setMissing(Boolean(result.missingJournal));
        setReview({ ...result, topic: row.topic, seconds: row.actualDurationSec });
        refresh((n) => n + 1);
        window.dispatchEvent(new Event('focus-saved'));
      } catch {
        /* Retry on reconnect or by explicit request. */
      } finally {
        sending.current.delete(key);
      }
    }
    setPending(buffer.current.size > 0);
  }, [prefix, setReview]);
  useEffect(() => {
    flush();
    window.addEventListener('online', flush);
    return () => window.removeEventListener('online', flush);
  }, [flush]);
  function queue(values) {
    const row = { ...values, owner: userId, id: crypto.randomUUID(), finishedAt: Date.now() };
    const key = prefix + row.id;
    buffer.current.set(key, row);
    try {
      localStorage.setItem(key, JSON.stringify(row));
    } catch {}
    flush();
  }
  return { queue, pending, missing, flush, revision };
}

export function Progress({ goal, elapsed, revision, active, visible, onRepeat }) {
  const { t, i18n } = useTranslation();
  const [expanded, toggle] = useState(false);
  const [rows, setRows] = useState(null);
  const [error, setError] = useState(false);
  const [today, setToday] = useState(() => dayKey(new Date()));
  const [reload, retry] = useState(0);
  useEffect(() => {
    const tick = setInterval(() => setToday(dayKey(new Date())), 30000);
    const update = () => retry((n) => n + 1);
    window.addEventListener('journal-saved', update);
    return () => {
      clearInterval(tick);
      window.removeEventListener('journal-saved', update);
    };
  }, []);
  useEffect(() => {
    if (!visible) return;
    let live = true;
    recentFocus(weekSummary([])[0].date)
      .then((data) => {
        if (live) {
          setRows(data);
          setError(false);
        }
      })
      .catch(() => {
        if (live) setError(true);
      });
    return () => {
      live = false;
    };
  }, [today, revision, reload, visible]);
  if (error)
    return (
      <button className="workspace-secondary" onClick={() => retry((n) => n + 1)}>
        {t('daily.retry')}
      </button>
    );
  if (!rows) return <p>{t('journal.loading')}</p>;
  const days = weekSummary(rows);
  const last = days.at(-1);
  last.seconds += elapsed;
  const total = days.reduce((sum, d) => sum + d.seconds, 0);
  const max = Math.max(60, ...days.map((d) => d.seconds));
  const topic = rows.find((r) => r.topic?.trim());
  const target = goal > 0 && goal <= 24 ? goal * 3600 : 0;
  const reached = target > 0 && last.seconds >= target;
  const duration = (s) => t('daily.min', { count: Math.floor(s / 60) });
  return (
    <section className="daily">
      <div className="daily-total">
        <span>{t('daily.today')}</span>
        <strong>{duration(last.seconds)}</strong>
        {target > 0 ? (
          <>
            <progress aria-label={t('journal.goal')} max={target} value={last.seconds} />
            <span role="status">
              {reached ? (
                <>
                  <CheckCircle2 size={15} /> {t('daily.done')}
                </>
              ) : (
                t('daily.left', { count: Math.ceil((target - last.seconds) / 60) })
              )}
            </span>
          </>
        ) : (
          <span>{t('daily.rounds', { count: last.count })}</span>
        )}
      </div>
      {!active && (
        <>
          <button className="toggle-week" aria-expanded={expanded} onClick={() => toggle(!expanded)}>
            {t('daily.week')} · {duration(total)} {expanded ? '−' : '+'}
          </button>
          <div className="week">
            <div>
              {t('daily.week')} <strong>{duration(total)}</strong>
            </div>
            <div className="bars">
              {days.map((d) => (
                <div key={d.date.getTime()} title={duration(d.seconds)}>
                  <small>{Math.floor(d.seconds / 60)}</small>
                  <i style={{ height: Math.max(3, (32 * d.seconds) / max) }} />
                  <span>{d.date.toLocaleDateString(i18n.language, { weekday: 'short' })}</span>
                </div>
              ))}
            </div>
          </div>
          {topic && (
            <button className="repeat" onClick={() => onRepeat(topic)}>
              <span>
                {t('daily.repeat')} <ArrowUpRight size={17} />
              </span>
              <b>{topic.topic}</b>
              <small>{duration(topic.planned_duration_sec)}</small>
            </button>
          )}
        </>
      )}
    </section>
  );
}
