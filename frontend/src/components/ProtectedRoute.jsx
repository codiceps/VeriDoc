import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const ROLE_HOME = {
  mahasiswa: '/mahasiswa/dashboard',
  baak: '/baak/dashboard',
  kaprodi: '/kaprodi/dashboard',
};

export default function ProtectedRoute({ allowedRoles }) {
  const { user, accessToken } = useAuth();

  if (!accessToken || !user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    const home = ROLE_HOME[user.role] || '/login';
    return <Navigate to={home} replace />;
  }

  return <Outlet />;
}
