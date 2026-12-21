"use client";

import * as React from "react";

export interface SignaturePadHandle {
  /** PNG data URL of the drawing, or null when nothing has been drawn. */
  toDataURL: () => string | null;
  clear: () => void;
}

interface Props {
  onChange?: (hasInk: boolean) => void;
  className?: string;
  clearLabel?: string;
}

/** A hand-drawn signature field (finger, stylus or mouse). */
export const SignaturePad = React.forwardRef<SignaturePadHandle, Props>(function SignaturePad({ onChange, className, clearLabel = "Clear / Hapus" }, ref) {
  const canvas = React.useRef<HTMLCanvasElement>(null);
  const drawing = React.useRef(false);
  const inked = React.useRef(false);

  const paintBackground = React.useCallback(() => {
    const c = canvas.current;
    const ctx = c?.getContext("2d");
    if (!c || !ctx) return;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
  }, []);

  React.useEffect(() => {
    paintBackground();
  }, [paintBackground]);

  const clear = React.useCallback(() => {
    paintBackground();
    inked.current = false;
    onChange?.(false);
  }, [paintBackground, onChange]);

  React.useImperativeHandle(ref, () => ({ toDataURL: () => (inked.current ? canvas.current?.toDataURL("image/png") ?? null : null), clear }), [clear]);

  const point = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = canvas.current!;
    const r = c.getBoundingClientRect();
    return { x: ((e.clientX - r.left) * c.width) / r.width, y: ((e.clientY - r.top) * c.height) / r.height };
  };

  const down = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx) return;
    canvas.current!.setPointerCapture(e.pointerId);
    drawing.current = true;
    const p = point(e);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + 0.1, p.y + 0.1); // a tap leaves a dot
    ctx.stroke();
    if (!inked.current) {
      inked.current = true;
      onChange?.(true);
    }
  };

  const move = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current) return;
    const ctx = canvas.current?.getContext("2d");
    if (!ctx) return;
    const p = point(e);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
  };

  const up = () => {
    drawing.current = false;
  };

  return (
    <div className={className}>
      <canvas
        ref={canvas}
        width={600}
        height={220}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onPointerLeave={up}
        aria-label="Signature / Tanda tangan"
        className="w-full rounded-md border border-slate-300 bg-white"
        style={{ touchAction: "none", aspectRatio: "600 / 220" }}
      />
      <button type="button" onClick={clear} className="mt-1 text-xs text-slate-600 underline">{clearLabel}</button>
    </div>
  );
});
