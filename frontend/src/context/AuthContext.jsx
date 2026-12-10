/**
 * Autentifikacijos busena (React Context) - pasiekiama bet kuriame komponente per useAuth().
 *
 * Kur saugoma busena:
 *  - user (profilis) - React state (useState) siame komponente
 *  - access zetonas  - api/client.js modulio kintamasis (atmintyje)
 *  - refresh zetonas - HttpOnly cookie (narsykle, JS nepasiekiamas)
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api, refreshSession, setAccessToken, setSessionExpiredHandler } from "../api/client.js";
import { useToast } from "./ToastContext.jsx";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [initializing, setInitializing] = useState(true);
  const toast = useToast();

  // Paleidus aplikacija (ir perkrovus puslapi) - bandom atkurti sesija pagal refresh cookie
  useEffect(() => {
    refreshSession()
      .then((data) => setUser(data.user))
      .catch(() => setUser(null)) // nera cookie ar jis nebegalioja - tiesiog neprisijunges
      .finally(() => setInitializing(false));
  }, []);

  // Jei viduryje darbo sesijos atnaujinti nepavyksta - atjungiam ir pranesam
  useEffect(() => {
    setSessionExpiredHandler(() => {
      setUser(null);
      toast.info("Sesija baigėsi", "Prisijunkite iš naujo.");
    });
  }, [toast]);

  const login = useCallback(async (username, password) => {
    const data = await api.post("/api/auth/login", { username, password });
    setAccessToken(data.access_token);
    setUser(data.user);
    return data.user;
  }, []);

  const register = useCallback(
    async ({ username, email, password }) => {
      await api.post("/api/auth/register", { username, email, password });
      return login(username, password); // po registracijos iskart prijungiam
    },
    [login]
  );

  const logout = useCallback(async () => {
    try {
      await api.post("/api/auth/logout");
    } finally {
      setAccessToken(null);
      setUser(null);
    }
  }, []);

  /** Atnaujina profili (pvz. pasikeitus apzvalgu skaiciui) */
  const reloadUser = useCallback(async () => {
    const me = await api.get("/api/auth/me");
    setUser(me);
    return me;
  }, []);

  const value = useMemo(
    () => ({
      user,
      initializing,
      isAuthenticated: !!user,
      isAdmin: user?.role === "admin",
      // moderatorius ir admin gali trinti svetimas apzvalgas
      canModerate: user?.role === "admin" || user?.role === "moderator",
      login,
      register,
      logout,
      reloadUser,
    }),
    [user, initializing, login, register, logout, reloadUser]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
