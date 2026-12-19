import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Settings, X } from 'lucide-react';
import { readTimerSettings } from '../utils/timerSettings';

export default function TimerSettings({ busy, onSave }) {
  const { t } = useTranslation();
  const dialog = useRef(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (open) dialog.current.showModal();
  }, [open]);
  return (
    <>
      <button
        className="timer-trigger"
        aria-label={t('profile.timer')}
        title={t('profile.timer')}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        <Settings size={19} />
      </button>
      {open && (
        <dialog
          className="profile-dialog timer-dialog"
          aria-labelledby="timer-title"
          ref={dialog}
          onClose={() => setOpen(false)}
        >
          <div className="profile-dialog__head">
            <h2 id="timer-title">{t('profile.timer')}</h2>
            <button aria-label={t('profile.close')} onClick={() => dialog.current.close()}>
              <X size={20} />
            </button>
          </div>
          <TimerForm
            live={busy}
            onSave={(values) => {
              onSave(values);
              dialog.current.close();
            }}
          />
        </dialog>
      )}
    </>
  );
}

function TimerForm({ live, onSave }) {
  const { t } = useTranslation();
  const [values, setValues] = useState(readTimerSettings);
  const [notice, setNotice] = useState('');
  function save(event) {
    event.preventDefault();
    try {
      localStorage.setItem('furai_plan', JSON.stringify(values));
      onSave(values);
    } catch {
      setNotice('journal.failed');
    }
  }
  return (
    <form className="timer-settings profile-form" onSubmit={save}>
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
        <span role="alert">{notice && t(notice)}</span>
      </div>
    </form>
  );
}
