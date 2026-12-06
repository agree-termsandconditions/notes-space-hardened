import React, { useEffect, useRef } from 'react';
import { FilePlus, FileText, FolderPlus, Sparkles } from 'lucide-react';

interface EmptyBoardHeroProps {
  onOpenUpload?: () => void;
}

interface DropCardSpec {
  id: string;
  leftPx: number;
  sizePx: number;
  bgClass: string;
  phaseOffset: number;
  speed: number;
  baseRotate: number;
  spin: number;
}

const DROP_CARDS: DropCardSpec[] = [
  { id: 'doc', leftPx: 14, sizePx: 46, bgClass: 'bg-white border border-slate-200/90', phaseOffset: 0.0, speed: 0.34, baseRotate: -16, spin: -28 },
  { id: 'folder', leftPx: 66, sizePx: 42, bgClass: 'bg-[#FFE180] border border-amber-300/80', phaseOffset: 0.25, speed: 0.38, baseRotate: 12, spin: 22 },
  { id: 'note', leftPx: 4, sizePx: 42, bgClass: 'bg-[#D8ECD9] border border-emerald-300/80', phaseOffset: 0.5, speed: 0.32, baseRotate: -10, spin: -18 },
  { id: 'sparkle', leftPx: 52, sizePx: 42, bgClass: 'bg-white border border-slate-200/90', phaseOffset: 0.75, speed: 0.36, baseRotate: 14, spin: 26 },
];

export const EmptyBoardHero: React.FC<EmptyBoardHeroProps> = ({ onOpenUpload }) => {
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      DROP_CARDS.forEach((spec, idx) => {
        const el = cardRefs.current[idx];
        if (!el) return;
        el.style.transform = `translateY(${14 + idx * 14}px) rotate(${spec.baseRotate}deg)`;
        el.style.opacity = '1';
      });
      return;
    }

    let rafId = 0;
    const startTime = performance.now();

    const tick = (now: number) => {
      const elapsedSec = (now - startTime) / 1000;
      DROP_CARDS.forEach((spec, idx) => {
        const el = cardRefs.current[idx];
        if (!el) return;
        const progress = (elapsedSec * spec.speed + spec.phaseOffset) % 1;
        const y = -8 + progress * 142;
        const deg = spec.baseRotate + progress * spec.spin;
        const opacity = progress < 0.12 ? progress / 0.12 : progress > 0.72 ? Math.max(0, (1 - progress) / 0.28) : 1;
        el.style.transform = `translate3d(0, ${y.toFixed(1)}px, 0) rotate(${deg.toFixed(1)}deg)`;
        el.style.opacity = opacity.toFixed(2);
      });
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  return (
    <div className="relative py-12 sm:py-16 px-4 flex flex-col items-center text-center select-none">
      {/* Top Pill Badge */}
      <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#FCEFD2] border border-amber-200/80 text-[#111212] text-[11px] font-extrabold tracking-wider uppercase shadow-2xs mb-5">
        <span className="w-1.5 h-1.5 rounded-full bg-[#F07A64]" />
        <span>Campus Study Vault • Empty Board</span>
      </div>

      {/* Editorial Headline + Mint Pill with Dropping Cards */}
      <h2 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-[#111212] leading-[1.15] max-w-2xl">
        <span>Pin everything,</span>
        <br />
        <span className="inline-flex flex-wrap items-center justify-center gap-3 mt-1.5">
          <span
            className="relative inline-block w-[124px] sm:w-[138px] h-[54px] sm:h-[64px] rounded-xl bg-[#9FDFC4] shadow-inner align-middle overflow-visible"
            aria-hidden="true"
          >
            <span className="absolute inset-0 pointer-events-none z-10 overflow-visible">
              {DROP_CARDS.map((spec, idx) => (
                <div
                  key={spec.id}
                  ref={(el) => {
                    cardRefs.current[idx] = el;
                  }}
                  style={{
                    left: `${spec.leftPx}px`,
                    width: `${spec.sizePx}px`,
                    height: `${spec.sizePx}px`,
                  }}
                  className={`absolute top-0 rounded-[9px] shadow-md flex flex-col items-center justify-center p-1.5 will-change-transform ${spec.bgClass}`}
                >
                  {spec.id === 'doc' && (
                    <>
                      <FileText className="w-4 h-4 text-[#F07A64]" />
                      <span className="mt-1 w-6 h-1 rounded-full bg-slate-200" />
                    </>
                  )}
                  {spec.id === 'folder' && (
                    <>
                      <FolderPlus className="w-4 h-4 text-amber-800" />
                      <span className="mt-1 w-5 h-1 rounded-full bg-amber-300" />
                    </>
                  )}
                  {spec.id === 'note' && (
                    <span className="w-full h-full rounded-[6px] bg-[#BCE0BF] flex items-center justify-center text-[8px] font-extrabold text-[#2C5E3B] tracking-tight">
                      Notes
                    </span>
                  )}
                  {spec.id === 'sparkle' && <Sparkles className="w-4 h-4 text-[#F07A64]" />}
                </div>
              ))}
            </span>
          </span>
          <span>Organize nothing.</span>
        </span>
      </h2>

      {/* Subtitle */}
      <p className="mt-10 sm:mt-12 text-xs sm:text-sm text-slate-600 font-medium max-w-md leading-relaxed">
        No study notes are pinned yet. Write a quick note, upload class docs, or share a web link to get started.
      </p>

      {/* Primary Action */}
      {onOpenUpload && (
        <button
          type="button"
          onClick={onOpenUpload}
          className="mt-6 inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#F07A64] hover:bg-[#e06852] text-white font-extrabold text-xs sm:text-sm shadow-md hover:shadow-lg transition-all cursor-pointer active:scale-95"
        >
          <FilePlus className="w-4 h-4" />
          <span>Pin New Note</span>
        </button>
      )}
    </div>
  );
};
