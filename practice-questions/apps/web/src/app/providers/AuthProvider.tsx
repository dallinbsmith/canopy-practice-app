import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { User, Firm, FirmUser, AuthTokens } from '@canopy/types';
import { api, setAuthToken } from '@/infrastructure/api/client';

interface AuthState {
  user: User | null;
  firm: Firm | null;
  firmUser: FirmUser | null;
  firms: Array<{ id: string; name: string; slug: string; role: string }>;
  isAuthenticated: boolean;
  isLoading: boolean;
}

interface AuthContextValue extends AuthState {
  login: (email: string, password: string) => Promise<void>;
  register: (data: { email: string; password: string; firstName: string; lastName: string; firmName: string }) => Promise<void>;
  logout: () => Promise<void>;
  switchFirm: (firmId: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const TOKEN_KEY = 'canopy_tokens';

const getStoredTokens = (): AuthTokens | null => {
  const stored = localStorage.getItem(TOKEN_KEY);
  if (!stored) return null;
  try {
    return JSON.parse(stored);
  } catch {
    return null;
  }
};

const storeTokens = (tokens: AuthTokens) => {
  localStorage.setItem(TOKEN_KEY, JSON.stringify(tokens));
};

const clearTokens = () => {
  localStorage.removeItem(TOKEN_KEY);
};

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [state, setState] = useState<AuthState>({
    user: null,
    firm: null,
    firmUser: null,
    firms: [],
    isAuthenticated: false,
    isLoading: true,
  });

  useEffect(() => {
    const initAuth = async () => {
      const tokens = getStoredTokens();
      if (!tokens) {
        setState((s) => ({ ...s, isLoading: false }));
        return;
      }

      setAuthToken(tokens.accessToken);

      try {
        const { data } = await api.get('/api/auth/me');
        setState({
          user: data.user,
          firm: data.currentFirm,
          firmUser: data.currentFirmUser,
          firms: data.firms,
          isAuthenticated: true,
          isLoading: false,
        });
      } catch {
        clearTokens();
        setAuthToken(null);
        setState((s) => ({ ...s, isLoading: false }));
      }
    };

    initAuth();
  }, []);

  const login = async (email: string, password: string) => {
    const { data } = await api.post('/api/auth/login', { email, password });

    storeTokens(data.tokens);
    setAuthToken(data.tokens.accessToken);

    setState({
      user: data.user,
      firm: data.firm,
      firmUser: null,
      firms: data.firms,
      isAuthenticated: true,
      isLoading: false,
    });
  };

  const register = async (registerData: {
    email: string;
    password: string;
    firstName: string;
    lastName: string;
    firmName: string;
  }) => {
    const { data } = await api.post('/api/auth/register', registerData);

    storeTokens(data.tokens);
    setAuthToken(data.tokens.accessToken);

    setState({
      user: data.user,
      firm: data.firm,
      firmUser: null,
      firms: [{ ...data.firm, role: 'owner' }],
      isAuthenticated: true,
      isLoading: false,
    });
  };

  const logout = async () => {
    const tokens = getStoredTokens();
    try {
      await api.post('/api/auth/logout', { refreshToken: tokens?.refreshToken });
    } catch {
    }

    clearTokens();
    setAuthToken(null);

    setState({
      user: null,
      firm: null,
      firmUser: null,
      firms: [],
      isAuthenticated: false,
      isLoading: false,
    });
  };

  const switchFirm = async (firmId: string) => {
    const { data } = await api.post('/api/auth/switch-firm', { firmId });

    storeTokens(data.tokens);
    setAuthToken(data.tokens.accessToken);

    setState((s) => ({
      ...s,
      firm: data.firm,
    }));
  };

  return (
    <AuthContext.Provider
      value={{
        ...state,
        login,
        register,
        logout,
        switchFirm,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
