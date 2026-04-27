'use client';

import axios from 'axios';
import { createContext, ReactNode, useContext, useEffect, useState } from 'react';

const API_BASE_URL = 'http://localhost:8000/api/v1';

export interface Role {
  id: string;
  code: string;
  name: string;
  description?: string | null;
}

interface User {
  id: string;
  user_id: string;
  full_name: string;
  email?: string | null;
  must_change_password: boolean;
  roles: Role[];
  permissions: string[];
}

type StoredUser = Partial<User> & Pick<User, 'id' | 'user_id' | 'full_name' | 'must_change_password'>;

export interface PasswordExpiryResult {
  expired: boolean;
  warning: boolean;
  expires_at: string | null;
  days_remaining: number | null;
  message: string;
}

interface AuthContextType {
  user: User | null;
  login: (userId: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  changePassword: (oldPassword: string, newPassword: string) => Promise<void>;
  checkPasswordExpiry: () => Promise<PasswordExpiryResult>;
  refreshCurrentUser: () => Promise<User | null>;
  hasPermission: (permission: string) => boolean;
  isAuthenticated: boolean;
  isAuthReady: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

interface AuthProviderProps {
  children: ReactNode;
}

export const AuthProvider = ({ children }: AuthProviderProps) => {
  const [user, setUser] = useState<User | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isAuthReady, setIsAuthReady] = useState(false);

  const normalizeUser = (nextUser: StoredUser): User => ({
    ...nextUser,
    email: nextUser.email ?? null,
    roles: Array.isArray(nextUser.roles) ? nextUser.roles : [],
    permissions: Array.isArray(nextUser.permissions) ? nextUser.permissions : [],
  });

  const syncUser = (nextUser: User | null) => {
    setUser(nextUser);
    if (nextUser) {
      localStorage.setItem('user', JSON.stringify(nextUser));
      setIsAuthenticated(true);
    } else {
      localStorage.removeItem('user');
      setIsAuthenticated(false);
    }
  };

  const refreshCurrentUser = async () => {
    const token = localStorage.getItem('token');
    if (!token) {
      syncUser(null);
      return null;
    }

    try {
      const response = await axios.get(`${API_BASE_URL}/auth/me`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const nextUser = normalizeUser(response.data as StoredUser);
      syncUser(nextUser);
      return nextUser;
    } catch {
      localStorage.removeItem('token');
      syncUser(null);
      return null;
    }
  };

  useEffect(() => {
    const token = localStorage.getItem('token');
    const storedUser = localStorage.getItem('user');

    if (!token) {
      setIsAuthReady(true);
      return;
    }

    if (storedUser) {
      try {
        syncUser(normalizeUser(JSON.parse(storedUser) as StoredUser));
      } catch {
        localStorage.removeItem('user');
      }
    }

    refreshCurrentUser().finally(() => setIsAuthReady(true));
  }, []);

  const login = async (userId: string, password: string) => {
    try {
      const response = await axios.post(`${API_BASE_URL}/auth/login`, {
        user_id: userId,
        password,
      });
      const { access_token, user: nextUser } = response.data;
      localStorage.setItem('token', access_token);
      syncUser(normalizeUser(nextUser as StoredUser));
    } catch (error: any) {
      throw new Error(error.response?.data?.detail || 'Login failed');
    }
  };

  const logout = async () => {
    localStorage.removeItem('token');
    syncUser(null);
    // Small delay to ensure state updates complete
    await new Promise((resolve) => setTimeout(resolve, 50));
  };

  const changePassword = async (oldPassword: string, newPassword: string) => {
    try {
      const token = localStorage.getItem('token');
      await axios.post(
        `${API_BASE_URL}/auth/change-password`,
        { old_password: oldPassword, new_password: newPassword },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setUser((prev) => {
        if (!prev) {
          return null;
        }
        const nextUser = { ...prev, must_change_password: false };
        localStorage.setItem('user', JSON.stringify(nextUser));
        return nextUser;
      });
    } catch (error: any) {
      throw new Error(error.response?.data?.detail || 'Password change failed');
    }
  };

  const checkPasswordExpiry = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get(`${API_BASE_URL}/auth/password-expiry`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      return response.data;
    } catch (error: any) {
      throw new Error(error.response?.data?.detail || 'Check failed');
    }
  };

  const hasPermission = (permission: string) => {
    return Boolean(user?.permissions?.includes(permission));
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        login,
        logout,
        changePassword,
        checkPasswordExpiry,
        refreshCurrentUser,
        hasPermission,
        isAuthenticated,
        isAuthReady,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
