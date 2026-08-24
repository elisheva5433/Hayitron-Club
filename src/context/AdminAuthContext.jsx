import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { adminLogin, getAdminSession } from '../services/adminAuthApi';

const AdminAuthContext = createContext(null);
const STORAGE_KEY = 'admin_token';

export function AdminAuthProvider({ children }) {
  const [adminToken, setAdminToken] = useState(() => localStorage.getItem(STORAGE_KEY) || '');
  const [adminUser, setAdminUser] = useState(null);
  const [isCheckingSession, setIsCheckingSession] = useState(true);

  useEffect(() => {
    if (!adminToken) {
      setIsCheckingSession(false);
      return;
    }

    getAdminSession()
      .then((data) => setAdminUser(data.admin))
      .catch(() => {
        setAdminToken('');
        setAdminUser(null);
        localStorage.removeItem(STORAGE_KEY);
      })
      .finally(() => setIsCheckingSession(false));
  }, [adminToken]);

  const login = async (email, password, totpCode) => {
    const data = await adminLogin({ email, password, totpCode });
    if (data.requiresTwoFactor) {
      return { requiresTwoFactor: true };
    }
    localStorage.setItem(STORAGE_KEY, data.token);
    setAdminToken(data.token);
    setAdminUser(data.admin);
    return { requiresTwoFactor: false };
  };

  const logout = () => {
    localStorage.removeItem(STORAGE_KEY);
    setAdminToken('');
    setAdminUser(null);
  };

  const value = useMemo(() => ({
    adminToken,
    adminUser,
    isAdminAuthenticated: Boolean(adminToken && adminUser),
    isCheckingSession,
    login,
    logout,
  }), [adminToken, adminUser, isCheckingSession]);

  return <AdminAuthContext.Provider value={value}>{children}</AdminAuthContext.Provider>;
}

export function useAdminAuth() {
  const context = useContext(AdminAuthContext);
  if (!context) {
    throw new Error('useAdminAuth must be used within AdminAuthProvider');
  }
  return context;
}
