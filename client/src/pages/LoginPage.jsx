import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import { useLang } from '../i18n.jsx';

export default function LoginPage() {
  const { user, login, register } = useAuth();
  const { t, lang, setLang } = useLang();
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'therapist' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/" replace />;
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setErr('');
    setBusy(true);
    try {
      if (mode === 'login') await login(form.email, form.password);
      else await register({ ...form, language: lang });
    } catch (e2) {
      setErr(e2.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="card auth-card">
        <div className="auth-head">
          <h1>
            <span className="brand-dot" /> {t('appName')}
          </h1>
          <select value={lang} onChange={(e) => setLang(e.target.value)}>
            <option value="si">සිංහල</option>
            <option value="ta">தமிழ்</option>
            <option value="en">English</option>
          </select>
        </div>
        <p className="muted">Adaptive visual activities for children with Cerebral Visual Impairment</p>

        <div className="tabs">
          <button className={mode === 'login' ? 'active' : ''} onClick={() => setMode('login')}>
            {t('login')}
          </button>
          <button className={mode === 'register' ? 'active' : ''} onClick={() => setMode('register')}>
            {t('register')}
          </button>
        </div>

        <form onSubmit={submit} className="stack">
          {mode === 'register' && (
            <>
              <label>
                {t('name')}
                <input required value={form.name} onChange={set('name')} />
              </label>
              <label>
                {t('role')}
                <select value={form.role} onChange={set('role')}>
                  <option value="therapist">{t('therapist')}</option>
                  <option value="parent">{t('parent')}</option>
                </select>
              </label>
            </>
          )}
          <label>
            {t('email')}
            <input type="email" required value={form.email} onChange={set('email')} />
          </label>
          <label>
            {t('password')}
            <input type="password" required minLength={6} value={form.password} onChange={set('password')} />
          </label>
          {err && <p className="error">{err}</p>}
          <button className="btn" disabled={busy}>
            {busy ? '...' : mode === 'login' ? t('login') : t('register')}
          </button>
        </form>
      </div>
    </div>
  );
}
