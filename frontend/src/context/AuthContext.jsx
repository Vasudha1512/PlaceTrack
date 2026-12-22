import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import authService from '../services/auth.service';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    try {
      const savedUser = localStorage.getItem('placetrack_user');
      return savedUser ? JSON.parse(savedUser) : null;
    } catch {
      return null;
    }
  });

  const [token, setToken] = useState(() => localStorage.getItem('placetrack_token'));
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Hydrate user profile on application start if token exists
  useEffect(() => {
    const hydrateUser = async () => {
      const storedToken = localStorage.getItem('placetrack_token');
      if (!storedToken) {
        setLoading(false);
        return;
      }

      try {
        const response = await authService.getMe();
        if (response.success && response.data) {
          setUser(response.data);
          localStorage.setItem('placetrack_user', JSON.stringify(response.data));
        } else {
          // Invalidation
          logout();
        }
      } catch {
        // Token expired or invalid
        logout();
      } finally {
        setLoading(false);
      }
    };

    hydrateUser();
  }, []);

  const login = useCallback(async (email, password) => {
    setError(null);
    try {
      const response = await authService.login(email, password);
      if (response.success && response.token) {
        setToken(response.token);
        setUser(response.user);
        localStorage.setItem('placetrack_token', response.token);
        localStorage.setItem('placetrack_user', JSON.stringify(response.user));
        return response.user;
      } else {
        throw new Error(response.message || 'Login failed.');
      }
    } catch (err) {
      const message = err.response?.data?.message || err.message || 'Invalid email or password.';
      setError(message);
      const authError = new Error(message);
      authError.requiresEmailVerification = Boolean(err.response?.data?.requiresEmailVerification);
      throw authError;
    }
  }, []);

  const demoLogin = useCallback(async (role) => {
    setError(null);
    try {
      const response = await authService.demoLogin(role);
      if (response.success && response.token && response.user) {
        setToken(response.token);
        setUser(response.user);
        localStorage.setItem('placetrack_token', response.token);
        localStorage.setItem('placetrack_user', JSON.stringify(response.user));
        return response.user;
      } else {
        throw new Error(response.message || 'Demo login failed.');
      }
    } catch (err) {
      const message = err.response?.data?.message || err.message || 'Demo login failed.';
      setError(message);
      throw new Error(message);
    }
  }, []);

  const register = useCallback(async (userData) => {
    setError(null);
    try {
      const response = await authService.register(userData);
      if (response.success && response.requiresEmailVerification) {
        return {
          requiresEmailVerification: true,
          devPreview: Boolean(response.devPreview),
          devVerificationUrl: response.devVerificationUrl || '',
          user: response.user,
          message: response.message
        };
      }
      if (response.success && response.token) {
        setToken(response.token);
        setUser(response.user);
        localStorage.setItem('placetrack_token', response.token);
        localStorage.setItem('placetrack_user', JSON.stringify(response.user));
        return response.user;
      } else {
        throw new Error(response.message || 'Registration failed.');
      }
    } catch (err) {
      const message = err.response?.data?.message || err.message || 'Registration failed.';
      setError(message);
      throw new Error(message);
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      await authService.logout();
    } finally {
      setToken(null);
      setUser(null);
      localStorage.removeItem('placetrack_token');
      localStorage.removeItem('placetrack_user');
    }
  }, []);

  const updateUser = useCallback((updatedUserData) => {
    setUser(prev => {
      const updated = { ...prev, ...updatedUserData };
      localStorage.setItem('placetrack_user', JSON.stringify(updated));
      return updated;
    });
  }, []);

  const value = {
    user,
    token,
    loading,
    error,
    isAuthenticated: !!token && !!user,
    login,
    demoLogin,
    register,
    logout,
    updateUser,
    clearError: () => setError(null)
  };

  return (
    <AuthContext.Provider value={value}>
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

export default AuthContext;
