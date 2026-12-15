import { useCallback, useEffect, useRef, useState } from "react";
import { useApi } from "@/lib/api";

export function useWeekDoc(grade, week, subject) {
  const api = useApi();
  const [doc, setDoc] = useState(undefined);
  const [work, setWork] = useState({});
  const reqId = useRef(0);

  const load = useCallback(async () => {
    const id = ++reqId.current;
    setDoc(undefined);
    try {
      const [d, w] = await Promise.all([
        api("get", `/curriculum/week?grade=${grade}&week=${week}&subject=${subject}`, null, { quiet: true }),
        api("get", `/work/mine?grade=${grade}&week=${week}`, null, { quiet: true }),
      ]);
      if (id !== reqId.current) return;
      setDoc(d);
      setWork(w);
    } catch {
      if (id !== reqId.current) return;
      setDoc(null);
      setWork({});
    }
  }, [api, grade, week, subject]);

  useEffect(() => {
    load();
  }, [load]);

  return { doc, work, setWork, reload: load };
}
