import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../services/api';

const AuthContext = createContext(null);
const emptySaved = [];

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [authReady, setAuthReady] = useState(() => !api.hasSession());
  const [studentData, setStudentData] = useState(null);
  const studentId = user?.role === 'student' ? user.id : null;
  const current = studentData?.id === studentId ? studentData : null;
  const profile = current?.profile ?? null;
  const saved = current?.saved ?? emptySaved;
  const profileReady = Boolean(current);
  const profileError = current?.profileError ?? null;

  useEffect(() => {
    let active = true;
    const onExpired = () => {
      setUser(null);
      setStudentData(null);
    };
    window.addEventListener('gradbridge:session-ended', onExpired);
    if (api.hasSession()) {
      api.me().then((account) => {
        if (active && api.hasSession()) setUser((existing) => existing ?? account);
      }).catch(() => {}).finally(() => {
        if (active) setAuthReady(true);
      });
    }
    return () => {
      active = false;
      window.removeEventListener('gradbridge:session-ended', onExpired);
    };
  }, []);

  useEffect(() => {
    if (!studentId) return;
    let active = true;
    Promise.allSettled([api.getProfile(), api.getSaved()]).then(([p, s]) => {
      if (active) setStudentData((existing) => existing?.id === studentId ? {
        id: studentId, profile: p.value ?? null, profileError: p.reason ?? null, saved: s.value ?? [], ...existing,
      } : { id: studentId, profile: p.value ?? null, profileError: p.reason ?? null, saved: s.value ?? [] });
    });
    return () => { active = false; };
  }, [studentId]);

  const login = useCallback(async (credentials) => {
    const account = await api.login(credentials);
    setStudentData(null);
    setUser(account);
    return account;
  }, []);

  const register = useCallback(async (data) => {
    const account = await api.register(data);
    setStudentData(null);
    setUser(account);
    return account;
  }, []);

  const logout = useCallback(() => {
    void api.logout().catch(() => {});
    setUser(null);
    setStudentData(null);
  }, []);

  const updateStudentData = useCallback((changes) => {
    setStudentData((existing) => ({ ...(existing?.id === studentId ? existing : {}), id: studentId, ...changes }));
  }, [studentId]);

  const saveProfile = useCallback(async (data) => {
    const result = await api.updateProfile(data);
    updateStudentData({ profile: result, profileError: null });
    return result;
  }, [updateStudentData]);

  const toggleSaved = useCallback(async (programId) => {
    const isCurrentlySaved = saved.some((item) => item.programId === programId);
    await api.setSaved(programId, !isCurrentlySaved);
    const item = isCurrentlySaved ? null : await api.getSavedItem(programId);
    setStudentData((existing) => {
      if (existing?.id !== studentId) return existing;
      const remaining = (existing.saved ?? emptySaved).filter((entry) => entry.programId !== programId);
      return { ...existing, saved: item ? [item, ...remaining] : remaining };
    });
  }, [saved, studentId]);

  const isSaved = useCallback((programId) => saved.some((item) => item.programId === programId), [saved]);
  const value = useMemo(
    () => ({ user, authReady, profile, profileReady, profileError, saved, login, register, logout, saveProfile, toggleSaved, isSaved }),
    [user, authReady, profile, profileReady, profileError, saved, login, register, logout, saveProfile, toggleSaved, isSaved],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// oxlint-disable-next-line react/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
