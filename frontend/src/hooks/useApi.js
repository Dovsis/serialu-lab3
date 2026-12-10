import { useCallback, useEffect, useState } from "react";
import { api } from "../api/client.js";

/**
 * Duomenu gavimas is API komponente:
 *   const { data, loading, error, reload } = useApi("/api/series?page=1");
 * Pasikeitus adresui - uzkraunama is naujo. Kol kraunasi, rodomi seni duomenys
 * (nemirga), o naujam puslapiui - skeleton.
 */
export function useApi(path) {
  const [state, setState] = useState({ data: null, loading: !!path, error: null });
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!path) return;
    let alive = true; // jei komponentas pasikeite anksciau nei atejo atsakymas - ignoruojam
    setState((s) => ({ ...s, loading: true, error: null }));
    api
      .get(path)
      .then((data) => alive && setState({ data, loading: false, error: null }))
      .catch((error) => alive && setState({ data: null, loading: false, error }));
    return () => {
      alive = false;
    };
  }, [path, version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return { ...state, reload };
}
