import { Navigate } from 'react-router-dom';
import { useAdminAuth } from '../context/AdminAuthContext';

// Gates the /admin portal: only rendered once a valid admin JWT session is confirmed.
function RequireAdminAuth({ children }) {
  const { isAdminAuthenticated, isCheckingSession } = useAdminAuth();

  if (isCheckingSession) {
    return (
      <section className="section-pad">
        <div className="container">טוען...</div>
      </section>
    );
  }

  if (!isAdminAuthenticated) {
    return <Navigate to="/admin/login" replace />;
  }

  return children;
}

export default RequireAdminAuth;
