import { createContext, useContext, useEffect, useState } from "react";
import { api, getToken, setToken } from "./api.js";
import { setRevragUser } from "./revrag.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!getToken()) { setReady(true); return; }
    api("/me")
      .then(setUser)
      .catch((e) => { if (e.status === 401) setToken(null); }) // a sleeping server isn't a bad token
      .finally(() => setReady(true));
  }, []);

  const signIn = ({ token, user }) => { setToken(token); setUser(user); };
  const signOut = () => { setToken(null); setUser(null); };
  // The in-app agent follows whoever is signed in (no-op unless it's switched on).
  useEffect(() => { if (ready) setRevragUser(user?.id ?? null); }, [ready, user?.id]);

  return <AuthContext.Provider value={{ user, ready, signIn, signOut }}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
