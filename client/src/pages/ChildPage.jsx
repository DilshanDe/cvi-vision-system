import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { useLang } from '../i18n.jsx';
import ChildForm from '../components/ChildForm.jsx';
import Heatmap from '../components/Heatmap.jsx';
import { downloadReport } from '../components/report.js';

export default function ChildPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const { t } = useLang();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');
  const [editing, setEditing] = useState(false);

  const load = () => api(`/children/${id}/progress`).then(setData).catch((e) => setErr(e.message));
  useEffect(() => {
    load();
  }, [id]);

  if (err) return <main className="container"><p className="error">{err}</p></main>;
  if (!data) return <main className="container"><p className="muted">{t('loading')}</p></main>;

  const { child, sessions, heatmap } = data;
  const isTherapist = user.role === 'therapist';

  const save = async (form) => {
    await api(`/children/${id}`, { method: 'PUT', body: form });
    setEditing(false);
    await load();
  };

  const remove = async () => {
    if (!window.confirm('Delete this child and all sessions? This cannot be undone.')) return;
    await api(`/children/${id}`, { method: 'DELETE' });
    navigate('/');
  };

  return (
    <main className="container">
      <div className="page-head">
        <div>
          <Link to="/" className="muted">← {t('children')}</Link>
          <h2>{child.name}</h2>
          <p className="muted">
            Phase {child.cviPhase} · {child.preferredColor} · {t(child.preferredField)}
          </p>
        </div>
        <div className="actions">
          <Link to={`/session/${id}`} className="btn btn-big">
            ▶ {t('startSession')}
          </Link>
          {sessions.length > 0 && (
            <button className="btn btn-ghost" onClick={() => downloadReport(child, sessions, heatmap)}>
              ⬇ {t('downloadReport')}
            </button>
          )}
          {isTherapist && (
            <button className="btn btn-ghost" onClick={() => setEditing(!editing)}>
              ✎
            </button>
          )}
        </div>
      </div>

      {editing && (
        <section className="card">
          <ChildForm initial={child} onSubmit={save} />
          <button className="btn btn-danger" onClick={remove}>
            {t('delete')}
          </button>
        </section>
      )}

      <h3>{t('progress')}</h3>
      {sessions.length === 0 ? (
        <p className="muted">{t('noSessions')}</p>
      ) : (
        <div className="charts">
          <section className="card">
            <h4>{t('latency')} ↓ / {t('fixation')} ↑</h4>
            <ResponsiveContainer width="100%" height={260}>
              <LineChart data={sessions}>
                <CartesianGrid strokeDasharray="3 3" stroke="#2a2f3a" />
                <XAxis dataKey="session" stroke="#9aa3b2" />
                <YAxis stroke="#9aa3b2" />
                <Tooltip contentStyle={{ background: '#161a22', border: '1px solid #2a2f3a' }} />
                <Legend />
                <Line type="monotone" dataKey="avgLatencyS" name={t('latency')} stroke="#ff6b4a" strokeWidth={2} />
                <Line type="monotone" dataKey="avgFixationS" name={t('fixation')} stroke="#4ad6ff" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </section>

          <section className="card">
            <h4>{t('reward')} (0–1)</h4>
            <ResponsiveContainer width="100%" height={260}>
              <LineChart data={sessions}>
                <CartesianGrid strokeDasharray="3 3" stroke="#2a2f3a" />
                <XAxis dataKey="session" stroke="#9aa3b2" />
                <YAxis domain={[0, 1]} stroke="#9aa3b2" />
                <Tooltip contentStyle={{ background: '#161a22', border: '1px solid #2a2f3a' }} />
                <Legend />
                <Line type="monotone" dataKey="avgReward" name={t('reward')} stroke="#ffd400" strokeWidth={2} />
                <Line type="monotone" dataKey="lookedRatio" name="Looked ratio" stroke="#22dd55" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </section>

          <section className="card">
            <h4>{t('heatmap')}</h4>
            <Heatmap values={heatmap} />
          </section>

          <section className="card">
            <h4>Sessions</h4>
            <table className="table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Date</th>
                  <th>{t('trials')}</th>
                  <th>Latency</th>
                  <th>Fixation</th>
                  <th>Score</th>
                </tr>
              </thead>
              <tbody>
                {sessions.map((s) => (
                  <tr key={s.sessionId}>
                    <td>{s.session}</td>
                    <td>{new Date(s.date).toLocaleDateString()}</td>
                    <td>{s.trials}</td>
                    <td>{s.avgLatencyS ?? '—'}s</td>
                    <td>{s.avgFixationS}s</td>
                    <td>{s.avgReward}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </div>
      )}
    </main>
  );
}
