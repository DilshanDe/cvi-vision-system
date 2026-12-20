import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { useLang } from '../i18n.jsx';
import ChildForm from '../components/ChildForm.jsx';
import { COLORS } from '../activities/scenes.js';

export default function DashboardPage() {
  const { user } = useAuth();
  const { t } = useLang();
  const [children, setChildren] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');

  const load = () =>
    api('/children')
      .then(setChildren)
      .catch((e) => setErr(e.message))
      .finally(() => setLoading(false));

  useEffect(() => {
    load();
  }, []);

  const addChild = async (data) => {
    await api('/children', { method: 'POST', body: data });
    await load();
  };

  return (
    <main className="container">
      <h2>{t('children')}</h2>
      {err && <p className="error">{err}</p>}
      {loading ? (
        <p className="muted">{t('loading')}</p>
      ) : (
        <div className="child-grid">
          {children.length === 0 && <p className="muted">—</p>}
          {children.map((c) => (
            <Link key={c._id} to={`/children/${c._id}`} className="card child-card">
              <span className="child-dot" style={{ background: COLORS[c.preferredColor] }} />
              <div>
                <h3>{c.name}</h3>
                <p className="muted">
                  Phase {c.cviPhase} · {t(c.preferredField)}
                  {c.ageYears !== undefined ? ` · ${c.ageYears}y` : ''}
                </p>
              </div>
            </Link>
          ))}
        </div>
      )}

      {user.role === 'therapist' && (
        <section className="card">
          <h3>{t('addChild')}</h3>
          <ChildForm onSubmit={addChild} submitLabel={t('addChild')} />
        </section>
      )}
    </main>
  );
}
