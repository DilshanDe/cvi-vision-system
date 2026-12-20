import { Link } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import { useLang } from '../i18n.jsx';

export default function Navbar() {
  const { user, logout } = useAuth();
  const { lang, setLang, t } = useLang();
  return (
    <nav className="navbar">
      <Link to="/" className="brand">
        <span className="brand-dot" /> {t('appName')}
      </Link>
      <div className="nav-right">
        <select value={lang} onChange={(e) => setLang(e.target.value)} aria-label="Language">
          <option value="si">සිංහල</option>
          <option value="ta">தமிழ்</option>
          <option value="en">English</option>
        </select>
        <span className="muted">
          {user?.name} · {t(user?.role)}
        </span>
        <button className="btn btn-ghost" onClick={logout}>
          {t('logout')}
        </button>
      </div>
    </nav>
  );
}
