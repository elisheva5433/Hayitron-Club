import { createContext, useContext, useMemo, useState, useEffect, useRef } from 'react';
import { getProfile, getTransactions, loginUser, registerUser, topupBalance } from '../services/api';

const AuthContext = createContext(null);
const INACTIVITY_TIMEOUT_MS = 20 * 60 * 1000;

export function AuthProvider({ children }) {
  const [member, setMember] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isInitializing, setIsInitializing] = useState(true);
  const [statusMessage, setStatusMessage] = useState('');
  const [transactions, setTransactions] = useState([]);
  const inactivityTimerRef = useRef(null);

  useEffect(() => {
    let active = true;
    const savedUser = sessionStorage.getItem('auth_user');
    localStorage.removeItem('auth_user');

    async function restoreSession() {
      if (!savedUser) {
        if (active) setIsInitializing(false);
        return;
      }

      try {
        const savedMember = JSON.parse(savedUser);
        if (!savedMember?.email) throw new Error('Invalid saved member');

        const data = await getProfile(savedMember.email);
        if (!data.user || data.user.status !== 'active') throw new Error('Member is unavailable');

        if (active) {
          setMember(data.user);
          setIsAuthenticated(true);
        }
      } catch {
        sessionStorage.removeItem('auth_user');
      } finally {
        if (active) setIsInitializing(false);
      }
    }

    restoreSession();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (member && isAuthenticated) {
      sessionStorage.setItem('auth_user', JSON.stringify(member));
    } else if (!isInitializing) {
      sessionStorage.removeItem('auth_user');
    }
  }, [member, isAuthenticated, isInitializing]);

  useEffect(() => {
    if (!member?.email) return;

    getTransactions(member.email)
      .then((data) => setTransactions(data.transactions || []))
      .catch((error) => console.error('Failed to load transactions:', error));
  }, [member?.email]);

  useEffect(() => {
    if (!isAuthenticated) return undefined;

    const clearInactivityTimer = () => {
      if (inactivityTimerRef.current) {
        window.clearTimeout(inactivityTimerRef.current);
      }
    };

    const logoutForInactivity = () => {
      sessionStorage.removeItem('auth_user');
      setMember(null);
      setIsAuthenticated(false);
      setTransactions([]);
      setStatusMessage('נותקת אוטומטית לאחר 20 דקות ללא פעילות. יש להתחבר מחדש.');
    };

    const resetInactivityTimer = () => {
      clearInactivityTimer();
      inactivityTimerRef.current = window.setTimeout(logoutForInactivity, INACTIVITY_TIMEOUT_MS);
    };

    const activityEvents = ['mousemove', 'mousedown', 'keydown', 'touchstart', 'scroll'];
    activityEvents.forEach((eventName) => window.addEventListener(eventName, resetInactivityTimer, { passive: true }));
    resetInactivityTimer();

    return () => {
      clearInactivityTimer();
      activityEvents.forEach((eventName) => window.removeEventListener(eventName, resetInactivityTimer));
    };
  }, [isAuthenticated]);

  const login = async (cardNumber) => {
    const data = await loginUser(cardNumber);
    setMember(data.user);
    setIsAuthenticated(true);
    setStatusMessage('התחברת בהצלחה');
    return data;
  };

  const register = async ({ name, email, password, cardNumber, cardId, idNumber, address, phone, cardName }) => {
    const data = await registerUser({ name, email, password, cardNumber, cardId, idNumber, address, phone, cardName });
    setMember(data.user);
    setIsAuthenticated(true);
    setTransactions([]);
    setStatusMessage('ההרשמה הצליחה');
    return data;
  };

  const topup = async (amount) => {
    if (!member) {
      throw new Error('אין משתמש מחובר');
    }

    const data = await topupBalance(member.email, amount);
    setMember((current) => (current ? { ...current, balance: data.balance } : current));
    setStatusMessage(`טען/ה ${amount} ₪ בהצלחה`);
    return data;
  };

  // Pulls the latest balance/status from the server, e.g. after an admin credit
  const refreshMember = async () => {
    if (!member?.email) return;
    try {
      const data = await getProfile(member.email);
      if (data.user) {
        setMember((current) => (current ? { ...current, ...data.user } : current));
      }
    } catch (error) {
      console.error('Failed to refresh profile:', error);
    }
  };

  const logout = () => {
    sessionStorage.removeItem('auth_user');
    setMember(null);
    setIsAuthenticated(false);
    setTransactions([]);
    setStatusMessage('התנתקת בהצלחה');
  };

  const value = useMemo(() => ({
    member,
    transactions,
    isAuthenticated,
    isInitializing,
    statusMessage,
    setStatusMessage,
    login,
    register,
    topup,
    logout,
    refreshMember,
  }), [member, transactions, isAuthenticated, isInitializing, statusMessage]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
}
