// ============================================================
// src/auth/AuthContext.js
// Holds the logged-in user. Persists the session in AsyncStorage
// so the user is not forced to re-login on every cold start.
//
// `user.token` is folded into the user object at login time —
// every screen that read `route.params?.token` under the old
// React Navigation tree now reads `useAuth().user.token`.
// ============================================================

import React, { createContext, useContext, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { api } from '../data/api';

const AuthContext = createContext(null);
const SESSION_KEY = 'ehss_session';

const VALID_ROLES = ['admin', 'guard', 'visitor'];

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // Cold-start session restore.
  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(SESSION_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          // Guard against a stale session with an unknown role.
          if (parsed && VALID_ROLES.includes(parsed.role)) {
            setUser(parsed);
          } else {
            await AsyncStorage.removeItem(SESSION_KEY);
          }
        }
      } catch (err) {
        console.error('[AuthContext] cold-start session restore failed:', err);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const login = async (email, password) => {
    const res = await api.login(email, password);
    if (res.error) return res;
    const merged = { ...res.user, token: res.token };
    await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(merged));
    setUser(merged);
    return { ...res, user: merged };
  };

  // Used by GuestLoginScreen / RegisterScreen: caller has already
  // produced a user object (with token) from a non-login api call.
  const setSession = async (newUser) => {
    await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(newUser));
    setUser(newUser);
  };

  const logout = async () => {
    await AsyncStorage.removeItem(SESSION_KEY);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, setSession, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
