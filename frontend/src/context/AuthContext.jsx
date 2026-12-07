import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api } from "../api/client.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [state, setState] = useState({ user: null, session: null, loading: true });

  useEffect(() => {
    let cancelled = false;
    api
      .get("/auth/me")
      .then((payload) => {
        if (!cancelled) {
          setState({ user: payload.user, session: payload.session, loading: false });
        }
      })
      .catch((error) => {
        if (cancelled) return;
        if (error.status !== 401) console.error(error);
        setState({ user: null, session: null, loading: false });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(async (username, password) => {
    const payload = await api.post("/auth/login", { username, password });
    const me = await api.get("/auth/me");
    const user = me.user || payload.user;
    setState({ user, session: me.session || null, loading: false });
    return user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.post("/auth/logout");
    } catch (error) {
      if (error.status !== 401) console.error(error);
    }
    setState({ user: null, session: null, loading: false });
  }, []);

  const value = useMemo(
    () => ({
      ...state,
      isAdmin: state.user?.role === "admin",
      login,
      logout,
    }),
    [state, login, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}
