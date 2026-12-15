import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "@clerk/react";
import { ChevronLeft, ChevronRight, Maximize, PlayCircle } from "lucide-react";
import { useApi } from "@/lib/api";
import { Btn, Loading } from "@/components/ui-kit";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

function useAssets(rid, deck) {
  const { getToken } = useAuth();
  const [urls, setUrls] = useState({});
  useEffect(() => {
    if (!deck) return undefined;
    let live = true;
    const made = [];
    const keys = [...new Set(deck.slides.flatMap((s) => s.items.filter((i) => i.type === "pic").map((i) => i.asset)))];
    (async () => {
      const token = await getToken();
      for (const k of keys) {
        const res = await fetch(`${API}/resources/${rid}/asset/${k}`, { headers: { Authorization: `Bearer ${token}` } });
        if (!res.ok || !live) continue;
        const url = URL.createObjectURL(await res.blob());
        made.push(url);
        setUrls((u) => ({ ...u, [k]: url }));
      }
    })();
    return () => {
      live = false;
      made.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [rid, deck, getToken]);
  return urls;
}

const fontSize = (pt, hpt) => `calc(${((pt || 18) / hpt) * 100}cqh)`;

function Item({ it, urls, hpt }) {
  const style = { left: `${it.x}%`, top: `${it.y}%`, width: `${it.w}%`, height: `${it.h}%`, transform: it.rot ? `rotate(${it.rot}deg)` : undefined };
  if (it.type === "pic") {
    return urls[it.asset] ? <img alt="" src={urls[it.asset]} className="absolute object-cover" style={style} /> : <div className="absolute bg-[#F5EEDC] animate-pulse" style={style} />;
  }
  if (it.type === "media") {
    return <div className="absolute grid place-items-center bg-black/70 text-white rounded" style={style}><PlayCircle size={36} /><span className="text-xs">Video — play it in PowerPoint</span></div>;
  }
  return (
    <div className="absolute flex flex-col justify-center overflow-hidden leading-tight" style={{ ...style, background: it.fill || undefined, padding: "0.4cqh 0.8cqw" }}>
      {it.paras.map((p, i) => (
        <p key={i} style={{ fontSize: fontSize(p.size, hpt), fontWeight: p.bold ? 700 : 400, color: p.color || "#1F2937", textAlign: p.align || "left", margin: 0 }}>{p.text}</p>
      ))}
    </div>
  );
}

const Slide = ({ slide, deck, urls }) => (
  <div className="relative w-full bg-white overflow-hidden" style={{ aspectRatio: deck.ratio, containerType: "size" }}>
    {slide.items.map((it, i) => <Item key={i} it={it} urls={urls} hpt={deck.height_pt} />)}
  </div>
);

export default function SlideDeck({ rid, showNotes }) {
  const api = useApi();
  const [deck, setDeck] = useState(null);
  const [n, setN] = useState(0);
  const wrap = useRef(null);
  const urls = useAssets(rid, deck);
  useEffect(() => {
    api("get", `/resources/${rid}/slides`).then(setDeck).catch(() => setDeck(false));
  }, [api, rid]);
  const go = useCallback((d) => setN((x) => Math.min(Math.max(x + d, 0), (deck?.slides.length || 1) - 1)), [deck]);
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "ArrowRight" || e.key === " ") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go]);

  if (deck === null) return <Loading />;
  if (!deck) return <p className="text-sm text-[#4B5563]">No slide preview yet.</p>;
  const slide = deck.slides[n];
  return (
    <div className="space-y-3" data-testid="slide-deck">
      <div ref={wrap} className="bg-[#1F2937] rounded-xl p-2 sm:p-3 flex items-center justify-center [&:fullscreen]:p-0">
        <div className="w-full max-w-[1100px] [:fullscreen_&]:max-w-[177vh]"><Slide slide={slide} deck={deck} urls={urls} /></div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Btn variant="ghost" onClick={() => go(-1)} disabled={n === 0} data-testid="slide-prev-btn"><ChevronLeft size={16} className="inline -mt-0.5" /> Back</Btn>
        <span className="tnum text-sm font-semibold" data-testid="slide-counter">Slide {n + 1} / {deck.slides.length}</span>
        <Btn onClick={() => go(1)} disabled={n === deck.slides.length - 1} data-testid="slide-next-btn">Next <ChevronRight size={16} className="inline -mt-0.5" /></Btn>
        <Btn variant="ocean" className="ml-auto" onClick={() => wrap.current?.requestFullscreen?.()} data-testid="slide-present-btn"><Maximize size={15} className="inline -mt-0.5" /> Present</Btn>
      </div>
      <div className="flex gap-2 overflow-x-auto pb-1">
        {deck.slides.map((s, i) => (
          <button key={i} onClick={() => setN(i)} data-testid={`slide-thumb-${i}`} className={`shrink-0 w-32 rounded-md overflow-hidden border-2 ${i === n ? "border-[#007F4E]" : "border-transparent opacity-70 hover:opacity-100"}`}>
            <Slide slide={s} deck={deck} urls={urls} />
          </button>
        ))}
      </div>
      {showNotes && slide.notes?.trim() && <p className="text-sm bg-[#FEF7DF] rounded-lg p-3" data-testid="slide-notes"><b>Speaker notes:</b> {slide.notes}</p>}
    </div>
  );
}
