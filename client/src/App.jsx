import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth.jsx';
import Navbar from './components/Navbar.jsx';
import LoginPage from './pages/LoginPage.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import ChildPage from './pages/ChildPage.jsx';
import SessionPlayer from './pages/SessionPlayer.jsx';

function Protected({ children }) {
  const { user } = useAuth();
  return user ? children : <Navigate to="/login" replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        path="/"
        element={
          <Protected>
            <Navbar />
            <DashboardPage />
          </Protected>
        }
      />
      <Route
        path="/children/:id"
        element={
          <Protected>
            <Navbar />
            <ChildPage />
          </Protected>
        }
      />
      {/* Session screen eka full-screen — Navbar na (visual clutter adu karanna) */}
      <Route
        path="/session/:childId"
        element={
          <Protected>
            <SessionPlayer />
          </Protected>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
