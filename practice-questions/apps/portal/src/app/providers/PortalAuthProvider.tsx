import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { portalApi } from '@/infrastructure/api/client';

interface PortalUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  client: { id: string; name: string };
  firm: { id: string; name: string };
}

interface PortalAuthContextType {
  user: PortalUser | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const PortalAuthContext = createContext<PortalAuthContextType | undefined>(undefined);

export const usePortalAuth = () => {
  const context = useContext(PortalAuthContext);
  if (!context) {
    throw new Error('usePortalAuth must be used within PortalAuthProvider');
  }
  return context;
};

export const PortalAuthProvider = ({ children }: { children: ReactNode }) => {
  const navigate = useNavigate();
  const [user, setUser] = useState<PortalUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const initAuth = async () => {
      const token = localStorage.getItem('portal_access_token');
      if (!token) {
        setIsLoading(false);
        return;
      }

      try {
        const { data } = await portalApi.get('/portal/auth/me');
        setUser(data);
      } catch {
        localStorage.removeItem('portal_access_token');
        localStorage.removeItem('portal_refresh_token');
      } finally {
        setIsLoading(false);
      }
    };

    initAuth();
  }, []);

  const login = async (email: string, password: string) => {
    const { data } = await portalApi.post('/portal/auth/login', { email, password });
    localStorage.setItem('portal_access_token', data.tokens.accessToken);
    localStorage.setItem('portal_refresh_token', data.tokens.refreshToken);
    setUser(data.user);
    navigate('/');
  };

  const logout = async () => {
    const refreshToken = localStorage.getItem('portal_refresh_token');
    if (refreshToken) {
      try {
        await portalApi.post('/portal/auth/logout', { refreshToken });
      } catch {
        // Ignore errors
      }
    }
    localStorage.removeItem('portal_access_token');
    localStorage.removeItem('portal_refresh_token');
    setUser(null);
    navigate('/login');
  };

  return (
    <PortalAuthContext.Provider
      value={{
        user,
        isLoading,
        isAuthenticated: !!user,
        login,
        logout,
      }}
    >
      {children}
    </PortalAuthContext.Provider>
  );
};
