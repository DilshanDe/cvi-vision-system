import { useState } from 'react';
import { useLang } from '../i18n.jsx';
import { COLORS } from '../activities/scenes.js';

const EMPTY = {
  name: '',
  ageYears: '',
  cviPhase: 1,
  preferredColor: 'red',
  preferredField: 'center',
  language: 'si',
  familiarImageUrl: '',
  parentEmails: '',
  notes: '',
};

// Lamayage Visual Profile form eka (add & edit dekatama)
export default function ChildForm({ initial, onSubmit, submitLabel }) {
  const { t } = useLang();
  const [form, setForm] = useState(() => ({
    ...EMPTY,
    ...(initial || {}),
    parentEmails: (initial?.parentEmails || []).join(', '),
  }));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErr('');
    try {
      await onSubmit({
        ...form,
        ageYears: form.ageYears === '' ? undefined : Number(form.ageYears),
        cviPhase: Number(form.cviPhase),
      });
      if (!initial) setForm(EMPTY);
    } catch (e2) {
      setErr(e2.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="form-grid" onSubmit={submit}>
      <label>
        {t('name')}
        <input required value={form.name} onChange={set('name')} />
      </label>
      <label>
        {t('age')}
        <input type="number" min="0" max="18" value={form.ageYears ?? ''} onChange={set('ageYears')} />
      </label>
      <label>
        {t('phase')}
        <select value={form.cviPhase} onChange={set('cviPhase')}>
          <option value={1}>Phase I – Visual attention</option>
          <option value={2}>Phase II – Visual function</option>
          <option value={3}>Phase III – Visual complexity</option>
        </select>
      </label>
      <label>
        {t('color')}
        <div className="color-row">
          {Object.entries(COLORS).map(([name, hex]) => (
            <button
              type="button"
              key={name}
              className={`swatch ${form.preferredColor === name ? 'active' : ''}`}
              style={{ background: hex }}
              title={name}
              onClick={() => setForm({ ...form, preferredColor: name })}
            />
          ))}
        </div>
      </label>
      <label>
        {t('field')}
        <select value={form.preferredField} onChange={set('preferredField')}>
          <option value="left">{t('left')}</option>
          <option value="center">{t('center')}</option>
          <option value="right">{t('right')}</option>
        </select>
      </label>
      <label>
        Voice language
        <select value={form.language} onChange={set('language')}>
          <option value="si">සිංහල</option>
          <option value="ta">தமிழ்</option>
          <option value="en">English</option>
        </select>
      </label>
      <label className="span-2">
        {t('familiarImage')}
        <input placeholder="https://..." value={form.familiarImageUrl} onChange={set('familiarImageUrl')} />
      </label>
      <label className="span-2">
        {t('parentEmails')}
        <input placeholder="amma@example.com" value={form.parentEmails} onChange={set('parentEmails')} />
      </label>
      <label className="span-2">
        Notes
        <textarea rows={2} value={form.notes} onChange={set('notes')} />
      </label>
      {err && <p className="error span-2">{err}</p>}
      <div className="span-2">
        <button className="btn" disabled={busy}>
          {busy ? '...' : submitLabel || t('save')}
        </button>
      </div>
    </form>
  );
}
