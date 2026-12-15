import { useEffect, useRef } from "react";
import { Eraser } from "lucide-react";

export default function SketchPad({ value, onChange }) {
  const ref = useRef(null);
  const drawing = useRef(false);

  useEffect(() => {
    const c = ref.current;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, c.width, c.height);
    if (value) {
      const img = new Image();
      img.onload = () => ctx.drawImage(img, 0, 0);
      img.src = value;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pos = (e) => {
    const r = ref.current.getBoundingClientRect();
    const p = e.touches ? e.touches[0] : e;
    return [((p.clientX - r.left) * ref.current.width) / r.width, ((p.clientY - r.top) * ref.current.height) / r.height];
  };
  const start = (e) => {
    drawing.current = true;
    const ctx = ref.current.getContext("2d");
    ctx.beginPath();
    ctx.moveTo(...pos(e));
  };
  const move = (e) => {
    if (!drawing.current) return;
    e.preventDefault();
    const ctx = ref.current.getContext("2d");
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.strokeStyle = "#1F2937";
    ctx.lineTo(...pos(e));
    ctx.stroke();
  };
  const end = () => {
    if (!drawing.current) return;
    drawing.current = false;
    onChange(ref.current.toDataURL("image/jpeg", 0.6));
  };
  const clear = () => {
    const ctx = ref.current.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, ref.current.width, ref.current.height);
    onChange("");
  };

  return (
    <div>
      <canvas ref={ref} width={800} height={300} data-testid="rdw-sketchpad"
        className="w-full rounded-lg border-2 border-dashed border-[#E5E1D5] touch-none cursor-crosshair bg-white"
        onMouseDown={start} onMouseMove={move} onMouseUp={end} onMouseLeave={end}
        onTouchStart={start} onTouchMove={move} onTouchEnd={end} />
      <button onClick={clear} className="mt-2 text-xs font-semibold text-[#4B5563] flex items-center gap-1" data-testid="rdw-sketch-clear">
        <Eraser size={13} /> Clear sketch
      </button>
    </div>
  );
}
