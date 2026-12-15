import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useApi } from "@/lib/api";

const MeContext = createContext(null);

export function MeProvider({ children }) {
  const api = useApi();
  const [me, setMe] = useState(null);
  const [error, setError] = useState(false);

  const refresh = useCallback(async () => {
    try {
      setMe(await api("get", "/me", null, { quiet: true }));
      setError(false);
    } catch {
      setError(true);
    }
  }, [api]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return <MeContext.Provider value={{ me, refresh, error }}>{children}</MeContext.Provider>;
}

export const useMe = () => useContext(MeContext);
