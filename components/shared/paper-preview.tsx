"use client";

import * as React from "react";

/** Lebar A4 (210mm) dalam px CSS. */
const A4_WIDTH = 794;

/**
 * Menampilkan kertas preview selalu selebar A4, lalu diperkecil utuh bila
 * wadahnya lebih sempit (HP), sehingga tata letaknya sama dengan di PC.
 * Skala hanya di tampilan: cetak menyalin isi kertas, bukan pembungkus ini.
 */
export function PaperPreview({ children }: { children: React.ReactNode }) {
  const outerRef = React.useRef<HTMLDivElement>(null);
  const innerRef = React.useRef<HTMLDivElement>(null);
  const [box, setBox] = React.useState({ scale: 1, width: A4_WIDTH, height: 0 });

  React.useLayoutEffect(() => {
    const outer = outerRef.current;
    const inner = innerRef.current;
    if (!outer || !inner) return;

    const measure = () => {
      const scale = Math.min(1, outer.clientWidth / A4_WIDTH) || 1;
      setBox({ scale, width: A4_WIDTH * scale, height: inner.offsetHeight * scale });
    };
    measure();

    const observer = new ResizeObserver(measure);
    observer.observe(outer);
    observer.observe(inner);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={outerRef} className="w-full min-w-0">
      <div
        className="mx-auto overflow-hidden"
        style={{ width: box.width, height: box.height || undefined }}
      >
        <div
          ref={innerRef}
          className="origin-top-left"
          style={{ width: A4_WIDTH, transform: `scale(${box.scale})` }}
        >
          {children}
        </div>
      </div>
    </div>
  );
}
