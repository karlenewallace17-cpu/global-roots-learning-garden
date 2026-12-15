import { useEffect, useState } from "react";
import { useAuth } from "@clerk/react";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

export default function AuthImg({ rid, asset, className = "", alt = "", ...rest }) {
  const { getToken } = useAuth();
  const [url, setUrl] = useState(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let made = null;
    let live = true;
    setUrl(null);
    setFailed(false);
    (async () => {
      const token = await getToken();
      const res = await fetch(`${API}/resources/${rid}/asset/${asset}`, { headers: { Authorization: `Bearer ${token}` } });
      if (!live) return;
      if (!res.ok) return setFailed(true);
      made = URL.createObjectURL(await res.blob());
      if (live) setUrl(made);
    })().catch(() => live && setFailed(true));
    return () => {
      live = false;
      if (made) URL.revokeObjectURL(made);
    };
  }, [rid, asset, getToken]);
  if (failed) return <div className={`grid place-items-center bg-[#F5EEDC] text-xs text-[#4B5563] ${className}`}>Picture unavailable</div>;
  if (!url) return <div className={`bg-[#F5EEDC] animate-pulse ${className}`} />;
  return <img src={url} alt={alt} className={className} {...rest} />;
}
