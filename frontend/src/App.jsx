import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import Login from './pages/Login';
import DashboardMahasiswa from './pages/DashboardMahasiswa';
import DashboardBAAK from './pages/DashboardBAAK';
import DashboardKaprodi from './pages/DashboardKaprodi';
import NotFound from './pages/NotFound';
import CreateApplication from './pages/CreateApplication';
import ApplicationList from './pages/ApplicationList';
import ApplicationDetail from './pages/ApplicationDetail';
import PublicVerify from './pages/PublicVerify';

const ROLE_HOME = {
  mahasiswa: '/mahasiswa/dashboard',
  baak: '/baak/dashboard',
  kaprodi: '/kaprodi/dashboard',
};

function HomeRedirect() {
  const { user, accessToken } = useAuth();
  if (!accessToken || !user) return <Navigate to="/login" replace />;
  return <Navigate to={ROLE_HOME[user.role] || '/login'} replace />;
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/verify/:id?" element={<PublicVerify />} />
        <Route path="/" element={<HomeRedirect />} />
        <Route element={<ProtectedRoute allowedRoles={['mahasiswa']} />}>
          <Route path="/mahasiswa/dashboard" element={<DashboardMahasiswa />} />
          <Route path="/mahasiswa/applications" element={<ApplicationList />} />
          <Route path="/mahasiswa/applications/new" element={<CreateApplication />} />
          <Route path="/mahasiswa/applications/:id" element={<ApplicationDetail />} />
        </Route>
        <Route element={<ProtectedRoute allowedRoles={['baak']} />}>
          <Route path="/baak/dashboard" element={<DashboardBAAK />} />
        </Route>
        <Route element={<ProtectedRoute allowedRoles={['kaprodi']} />}>
          <Route path="/kaprodi/dashboard" element={<DashboardKaprodi />} />
        </Route>
        <Route path="*" element={<NotFound />} />
      </Routes>
    </BrowserRouter>
  );
}
