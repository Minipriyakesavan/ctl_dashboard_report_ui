import { createContext, useContext, useState, useEffect, useCallback } from 'react';

const AuthContext = createContext(null);

const CTL_LOGIN_URL = import.meta.env.VITE_CTL_LOGIN_URL || 'https://uat.ctleng.com/smartapps/logout.do';
const API_BASE_URL  = import.meta.env.VITE_API_BASE_URL  || '/api';

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    fetch(`${API_BASE_URL}/auth/ctl-check`, { credentials: 'include' })
      .then((res) => {
        if (res.ok) return res.json();
        throw new Error('unauthorized');
      })
      .then((data) => {
        setUser({
          authenticated: true,
          role:       data.user?.role_code  || 'admin',
          role_label: data.user?.role_label || null,
          ...data.user,
        });
        setChecking(false);
      })
      .catch(() => {
        window.location.href = CTL_LOGIN_URL;
      });
  }, []);

  const logout = useCallback(() => {
    setUser(null);
    // Redirection removed per user request
  }, []);

  if (checking) {
    return (
      <div style={{
        height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center',
        flexDirection: 'column', gap: 14, fontFamily: 'monospace', fontSize: 13,
        color: '#9baabb', background: '#f5f7fb',
      }}>
        <div style={{
          width: 28, height: 28, border: '3px solid #e8edf5',
          borderTopColor: '#f0a020', borderRadius: '50%',
          animation: 'spin 0.8s linear infinite',
        }} />
        <span>Verifying session…</span>
        <style>{`@keyframes spin { to { transform: rotate(360deg) } }`}</style>
      </div>
    );
  }

  return (
    <AuthContext.Provider value={{ user, logout, isAdmin: user?.role === 'admin' }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
