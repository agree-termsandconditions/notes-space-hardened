import React, { useEffect, useRef } from 'react';
import { SiteTheme } from '../types';
import { sanitizeSvgMarkup, sanitizeCssColorValue } from '../utils/svgSanitizer';

interface SeasonalThemeOverlayProps {
  activeTheme: SiteTheme | null;
}

declare global {
  interface Window {
    __destroyWinterWonderland?: () => void;
  }
}

export const SeasonalThemeOverlay: React.FC<SeasonalThemeOverlayProps> = ({ activeTheme }) => {
  const snowCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const santaCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Santa & Snow 60FPS Animation Loops with Teardown
  useEffect(() => {
    if (!activeTheme?.ambient || activeTheme.ambient.type === 'none') {
      if (window.__destroyWinterWonderland) {
        window.__destroyWinterWonderland();
      }
      return;
    }

    let running = true;
    let snowAnimFrame: number | null = null;
    let santaAnimFrame: number | null = null;
    const cleanups: Array<() => void> = [];

    // 1. Falling Snow Canvas Loop
    if (activeTheme.ambient.fallingSnow) {
      const c = snowCanvasRef.current;
      if (c) {
        const ctx = c.getContext('2d');
        if (ctx) {
          let w = (c.width = window.innerWidth);
          let h = (c.height = window.innerHeight);

          const onResizeSnow = () => {
            if (!c) return;
            w = c.width = window.innerWidth;
            h = c.height = window.innerHeight;
          };
          window.addEventListener('resize', onResizeSnow, { passive: true });
          cleanups.push(() => window.removeEventListener('resize', onResizeSnow));

          const count = activeTheme.ambient.particleCount || 55;
          const color = activeTheme.ambient.particleColor || 'rgba(255, 255, 255, 0.82)';
          const flakes = Array.from({ length: count }, () => ({
            x: Math.random() * w,
            y: Math.random() * h,
            r: 1.5 + Math.random() * 2.2,
            s: 0.6 + Math.random() * 1.1,
          }));

          const loopSnow = () => {
            if (!running) return;
            if (!document.hidden) {
              ctx.clearRect(0, 0, w, h);
              ctx.beginPath();
              ctx.fillStyle = color;
              ctx.strokeStyle = 'rgba(125, 179, 226, 0.78)';
              ctx.lineWidth = 0.9;
              for (let i = 0; i < flakes.length; i++) {
                const f = flakes[i];
                f.y += f.s;
                f.x += Math.sin(f.y * 0.015) * 0.28;
                if (f.y > h) {
                  f.y = -6;
                  f.x = Math.random() * w;
                }
                if (f.x > w) f.x = 0;
                if (f.x < 0) f.x = w;
                ctx.moveTo(f.x + f.r, f.y);
                ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
              }
              ctx.fill();
              ctx.stroke();
            }
            snowAnimFrame = requestAnimationFrame(loopSnow);
          };

          snowAnimFrame = requestAnimationFrame(loopSnow);
          cleanups.push(() => {
            if (snowAnimFrame) cancelAnimationFrame(snowAnimFrame);
          });
        }
      }
    }

    // 2. Running Santa & Reindeer Sleigh Canvas Loop (Above Footer Snowline)
    if (activeTheme.ambient.runningSanta) {
      const sc = santaCanvasRef.current;
      if (sc) {
        const sctx = sc.getContext('2d');
        if (sctx) {
          let sw = (sc.width = window.innerWidth);
          sc.height = 70;

          const onResizeSanta = () => {
            if (!sc) return;
            sw = sc.width = window.innerWidth;
          };
          window.addEventListener('resize', onResizeSanta, { passive: true });
          cleanups.push(() => window.removeEventListener('resize', onResizeSanta));

          let sx = -180;
          const runSanta = () => {
            if (!running) return;
            if (!document.hidden) {
              sx += 1.25;
              if (sx > sw + 180) sx = -180;
              const gy = 54;
              sctx.clearRect(0, 0, sw, 70);

              // Reins
              sctx.strokeStyle = 'rgba(251,191,36,0.8)';
              sctx.lineWidth = 1.1;
              sctx.beginPath();
              sctx.moveTo(sx + 8, gy - 16);
              sctx.lineTo(sx + 92, gy - 12);
              sctx.stroke();

              // Sleigh body
              sctx.fillStyle = '#dc2626';
              sctx.beginPath();
              if (typeof sctx.roundRect === 'function') {
                sctx.roundRect(sx - 20, gy - 14, 36, 10, 4);
              } else {
                sctx.rect(sx - 20, gy - 14, 36, 10);
              }
              sctx.fill();

              // Sleigh runners (gold)
              sctx.strokeStyle = '#fbbf24';
              sctx.lineWidth = 1.6;
              sctx.beginPath();
              sctx.moveTo(sx - 22, gy - 1);
              sctx.lineTo(sx + 20, gy - 1);
              sctx.stroke();

              // Santa torso & head
              sctx.fillStyle = '#dc2626';
              sctx.beginPath();
              sctx.arc(sx - 2, gy - 18, 6, 0, Math.PI * 2);
              sctx.fill();
              sctx.fillStyle = '#fed7aa';
              sctx.beginPath();
              sctx.arc(sx, gy - 25, 3.8, 0, Math.PI * 2);
              sctx.fill();

              // Reindeer team (2 reindeer)
              [48, 86].forEach((off, idx) => {
                const rx = sx + off;
                const stride = Math.sin(sx * 0.14 + idx) * 5;
                sctx.strokeStyle = '#78350f';
                sctx.lineWidth = 2;
                sctx.beginPath();
                sctx.moveTo(rx - 5, gy - 9);
                sctx.lineTo(rx - 5 - stride, gy);
                sctx.moveTo(rx + 5, gy - 9);
                sctx.lineTo(rx + 5 + stride, gy);
                sctx.stroke();

                sctx.fillStyle = '#92400e';
                sctx.beginPath();
                sctx.ellipse(rx, gy - 12, 9, 4.5, 0, 0, Math.PI * 2);
                sctx.fill();

                sctx.beginPath();
                sctx.arc(rx + 11, gy - 18, 3.6, 0, Math.PI * 2);
                sctx.fill();

                // Rudolph's glowing red nose on the lead reindeer
                if (idx === 1) {
                  sctx.fillStyle = '#ef4444';
                  sctx.beginPath();
                  sctx.arc(rx + 15, gy - 18, 1.6, 0, Math.PI * 2);
                  sctx.fill();
                }
              });
            }
            santaAnimFrame = requestAnimationFrame(runSanta);
          };

          santaAnimFrame = requestAnimationFrame(runSanta);
          cleanups.push(() => {
            if (santaAnimFrame) cancelAnimationFrame(santaAnimFrame);
          });
        }
      }
    }

    // Expose window.__destroyWinterWonderland for global teardown
    window.__destroyWinterWonderland = () => {
      running = false;
      cleanups.forEach((c) => c());
    };

    return () => {
      running = false;
      cleanups.forEach((c) => c());
    };
  }, [activeTheme?.ambient]);

  if (!activeTheme) {
    return null;
  }

  const { navbar, footer, corners, ambient } = activeTheme;

  return (
    <>
      {/* Global Theme Animation Keyframes */}
      <style>{`
        .ww-overlay { pointer-events: none !important; contain: layout style paint; }
        @keyframes wwBulbGlow {
          0%, 100% { opacity: 1; filter: brightness(1.2) drop-shadow(0 0 3px currentColor); }
          50% { opacity: 0.35; filter: brightness(0.75); }
        }
        @keyframes themeRunnerFly {
          0% { transform: translateX(-240px) translateY(0px); }
          50% { transform: translateX(50vw) translateY(-8px); }
          100% { transform: translateX(calc(100vw + 240px)) translateY(0px); }
        }
        .theme-runner-animated {
          animation: themeRunnerFly 18s linear infinite;
          will-change: transform;
        }
      `}</style>

      {/* 1. Navbar Top Announcement / Greeting Banner */}
      {navbar?.bannerText && (
        <div
          role="region"
          aria-label="Seasonal announcement banner"
          style={{
            background: sanitizeCssColorValue(navbar.bannerBg) || 'linear-gradient(90deg, #064e3b, #991b1b, #064e3b)',
            color: sanitizeCssColorValue(navbar.bannerTextColor) || '#ffffff',
          }}
          className="w-full text-center py-1.5 px-4 font-semibold text-xs leading-tight shadow-xs select-none pointer-events-none relative z-30 transition-all duration-300"
        >
          <span>{navbar.bannerText}</span>
        </div>
      )}

      {/* 2. Top Navbar Bottom String Lights Decoration */}
      {navbar?.stringLights && navbar.stringLightsSvg && (
        <div
          aria-hidden="true"
          className="ww-overlay fixed top-[64px] sm:top-[72px] lg:top-[76px] left-0 w-full h-auto z-30 overflow-visible"
          dangerouslySetInnerHTML={{ __html: sanitizeSvgMarkup(navbar.stringLightsSvg) }}
        />
      )}

      {/* 3. Navbar Bottom Runner (Flying Santa, Reindeer, or Garland strip if specified) */}
      {navbar?.runnerSvg && (
        <div
          aria-hidden="true"
          style={{ height: `${navbar.runnerHeight || 42}px` }}
          className="ww-overlay fixed top-[52px] sm:top-[60px] left-0 w-full overflow-hidden z-30"
        >
          <div
            className="theme-runner-animated inline-block pt-1"
            dangerouslySetInnerHTML={{ __html: sanitizeSvgMarkup(navbar.runnerSvg) }}
          />
        </div>
      )}

      {/* 4. Above-Footer Blended Snowbanks Wave */}
      {footer?.blendSvg && (
        <div
          aria-hidden="true"
          style={{ height: `${footer.blendHeight || 54}px` }}
          className="ww-overlay fixed bottom-0 left-0 w-full z-[31]"
          dangerouslySetInnerHTML={{ __html: sanitizeSvgMarkup(footer.blendSvg) }}
        />
      )}

      {/* 5. Running Santa Sleigh & Reindeer Above Footer Snowline */}
      {ambient && ambient.runningSanta && (
        <div
          aria-hidden="true"
          className="ww-overlay fixed bottom-[18px] left-0 pointer-events-none z-[35] santa-ground-runner"
        >
          <svg className="w-48 h-14 sm:w-56 sm:h-16 drop-shadow-sm overflow-visible" viewBox="0 0 210 52" fill="none">
            <ellipse cx="52" cy="48" rx="40" ry="2.5" fill="#94a3b8" opacity="0.4" />
            <ellipse cx="132" cy="48" rx="16" ry="2" fill="#94a3b8" opacity="0.35" />
            <ellipse cx="172" cy="48" rx="16" ry="2" fill="#94a3b8" opacity="0.35" />
            {/* Sleigh Runners & Struts */}
            <path d="M10 47.5 H76 C85 47.5 90 42 88 35.5 C87 32.5 83 33 84 36 C85 38.5 81.5 42.5 75 42.5" stroke="#f59e0b" strokeWidth="2.6" strokeLinecap="round" fill="none" />
            <path d="M25 41 V47.5 M46 41 V47.5 M67 41 V47.5" stroke="#b45309" strokeWidth="2.2" strokeLinecap="round" />
            {/* Gift Sack & Presents */}
            <path d="M18 30 C16 21 23 15 30 17 C36 18.5 38 24.5 36 30 Z" fill="#15803d" />
            <path d="M24 17.5 Q27 20 30 17.5" stroke="#fbbf24" strokeWidth="1.4" fill="none" />
            <rect x="29" y="21" width="7" height="7" rx="1" fill="#2563eb" />
            <path d="M32.5 21 V28 M29 24.5 H36" stroke="#fde047" strokeWidth="1.2" />
            {/* Sleigh Body */}
            <path d="M13 26.5 C12 36.5 20 41.5 33 41.5 H69 C77 41.5 81.5 36 80 28 C76 28 73.5 31.5 69 31.5 H55 C50 31.5 46 26.5 39 26.5 C31 26.5 24 30.5 17 26.5 Z" fill="#b91c1c" stroke="#991b1b" strokeWidth="0.8" />
            <path d="M14 27 C23 30.5 31 26.5 39 26.5 C46 26.5 50 31.5 55 31.5 H69 C73.5 31.5 76 28 79.5 28" stroke="#fde047" strokeWidth="1.8" strokeLinecap="round" fill="none" />
            <path d="M24 36.5 H69" stroke="#fde047" strokeWidth="1" strokeLinecap="round" opacity="0.7" />
            {/* Santa */}
            <path d="M44 31 C44 23 48 19 53.5 19 C59 19 62 23 62 31 Z" fill="#dc2626" />
            <path d="M53.5 19 V31" stroke="#ffffff" strokeWidth="2.4" strokeLinecap="round" />
            <rect x="44.5" y="26.5" width="17" height="2" rx="0.8" fill="#1e293b" />
            <rect x="51.5" y="26.2" width="3.5" height="2.6" rx="0.5" fill="#fbbf24" />
            <circle cx="53.5" cy="14" r="3.8" fill="#fed7aa" />
            <path d="M49.5 14.5 C49 19.5 52.5 22.5 55.5 21.5 C58 20.5 58.5 16.5 57.2 14.5 C55.5 15.8 52 15.8 49.5 14.5 Z" fill="#ffffff" />
            <path d="M49.5 11.5 C50 6.5 55.5 5.5 58 9.5 C59.5 11.5 61 12 62 11.5 C60.5 13.5 57.5 13.2 56.5 11.5 Z" fill="#dc2626" />
            <rect x="49" y="10.2" width="8.8" height="2.6" rx="1.3" fill="#ffffff" />
            <circle cx="62.4" cy="11.5" r="1.7" fill="#ffffff" />
            {/* Reins */}
            <path d="M61 24 Q92 31 124 27.5" stroke="#b45309" strokeWidth="1.2" fill="none" />
            <path d="M137 27.5 Q152 30 165 27" stroke="#b45309" strokeWidth="1.2" fill="none" />
            <g className="reindeer-stride-1">
              <g className="leg-back-b" style={{ transformOrigin: '123px 33px' }}>
                <path d="M121.2 33 L124.8 33 L122.6 40.5 L120.4 40.5 Z" fill="#5c2808" />
                <g className="knee-bend-b" style={{ transformOrigin: '121.5px 40.5px' }}>
                  <path d="M120.6 40.2 L122.4 40.2 L121.4 46 L119.8 46 Z" fill="#5c2808" />
                  <path d="M119.2 46.3 H122" stroke="#1e293b" strokeWidth="1.8" strokeLinecap="round" />
                </g>
              </g>
              <g className="leg-back-a" style={{ transformOrigin: '125.5px 33px' }}>
                <path d="M123.6 33 L127.4 33 L125.1 40.5 L122.9 40.5 Z" fill="#78350f" />
                <g className="knee-bend-a" style={{ transformOrigin: '124px 40.5px' }}>
                  <path d="M123.1 40.2 L124.9 40.2 L123.9 46 L122.2 46 Z" fill="#78350f" />
                  <path d="M121.6 46.3 H124.5" stroke="#1e293b" strokeWidth="1.8" strokeLinecap="round" />
                </g>
              </g>
              <g className="leg-front-b" style={{ transformOrigin: '136.5px 33px' }}>
                <path d="M135 33 L138.2 33 L138.5 40.5 L136.5 40.5 Z" fill="#5c2808" />
                <g className="knee-bend-b" style={{ transformOrigin: '137.5px 40.5px' }}>
                  <path d="M136.6 40.2 L138.4 40.2 L139.2 46 L137.6 46 Z" fill="#5c2808" />
                  <path d="M137.2 46.3 H140" stroke="#1e293b" strokeWidth="1.8" strokeLinecap="round" />
                </g>
              </g>
              <g className="leg-front-a" style={{ transformOrigin: '139px 33px' }}>
                <path d="M137.4 33 L140.8 33 L141 40.5 L139 40.5 Z" fill="#78350f" />
                <g className="knee-bend-a" style={{ transformOrigin: '140px 40.5px' }}>
                  <path d="M139.1 40.2 L140.9 40.2 L141.7 46 L140.1 46 Z" fill="#78350f" />
                  <path d="M139.7 46.3 H142.5" stroke="#1e293b" strokeWidth="1.8" strokeLinecap="round" />
                </g>
              </g>
              <path d="M120 29.5 Q116.5 27.5 117.5 25.5 Q120 26.5 121 29 Z" fill="#fef3c7" />
              <path d="M120 31 C120 27 125 26 131 26.5 C136 27 141 26 142 30.5 C142.5 34.5 137 36 131 35.8 C124.5 35.6 120 34.5 120 31 Z" fill="#78350f" />
              <path d="M137.5 28.5 C139 24.5 141 21.5 143 20.5 L145.5 23.5 C143.5 26 142 29.5 140.5 31.5 Z" fill="#78350f" />
              <path d="M142 19.5 C144 18.5 148.5 19.5 149.5 21.2 C150 22.4 148.5 23.5 146 23.3 L142.5 22.8 Z" fill="#92400e" />
              <path d="M142.5 18.8 L140.5 12.5 M144 18.8 L146 12.2" stroke="#d97706" strokeWidth="1.3" strokeLinecap="round" />
            </g>
            <g className="reindeer-stride-2">
              <g className="leg-back-b" style={{ transformOrigin: '163px 32.5px' }}>
                <path d="M161.2 32.5 L164.8 32.5 L162.6 40.2 L160.4 40.2 Z" fill="#78350f" />
                <g className="knee-bend-b" style={{ transformOrigin: '161.5px 40.2px' }}>
                  <path d="M160.6 40 L162.4 40 L161.4 46 L159.8 46 Z" fill="#78350f" />
                  <path d="M159.2 46.3 H162" stroke="#1e293b" strokeWidth="1.8" strokeLinecap="round" />
                </g>
              </g>
              <g className="leg-back-a" style={{ transformOrigin: '165.5px 32.5px' }}>
                <path d="M163.6 32.5 L167.4 32.5 L165.1 40.2 L162.9 40.2 Z" fill="#92400e" />
                <g className="knee-bend-a" style={{ transformOrigin: '164px 40.2px' }}>
                  <path d="M163.1 40 L164.9 40 L163.9 46 L162.2 46 Z" fill="#92400e" />
                  <path d="M161.6 46.3 H164.5" stroke="#1e293b" strokeWidth="1.8" strokeLinecap="round" />
                </g>
              </g>
              <g className="leg-front-b" style={{ transformOrigin: '176.5px 32.5px' }}>
                <path d="M175 32.5 L178.2 32.5 L178.5 40.2 L176.5 40.2 Z" fill="#78350f" />
                <g className="knee-bend-b" style={{ transformOrigin: '177.5px 40.2px' }}>
                  <path d="M176.6 40 L178.4 40 L179.2 46 L177.6 46 Z" fill="#78350f" />
                  <path d="M177.2 46.3 H180" stroke="#1e293b" strokeWidth="1.8" strokeLinecap="round" />
                </g>
              </g>
              <g className="leg-front-a" style={{ transformOrigin: '179px 32.5px' }}>
                <path d="M177.4 32.5 L180.8 32.5 L181 40.2 L179 40.2 Z" fill="#92400e" />
                <g className="knee-bend-a" style={{ transformOrigin: '180px 40.2px' }}>
                  <path d="M179.1 40 L180.9 40 L181.7 46 L180.1 46 Z" fill="#92400e" />
                  <path d="M179.7 46.3 H182.5" stroke="#1e293b" strokeWidth="1.8" strokeLinecap="round" />
                </g>
              </g>
              <path d="M160 29 Q156.5 27 157.5 25 Q160 26 161 28.5 Z" fill="#fef3c7" />
              <path d="M160 30.5 C160 26.5 165 25.5 171 26 C176 26.5 181 25.5 182 30 C182.5 34 177 35.5 171 35.3 C164.5 35.1 160 34 160 30.5 Z" fill="#92400e" />
              <path d="M177.5 28 C179 24 181 21 183 20 L185.5 23 C183.5 25.5 182 29 180.5 31 Z" fill="#92400e" />
              <path d="M182 19 C184 18 188.5 19 189.5 20.7 C190 21.9 188.5 23 186 22.8 L182.5 22.3 Z" fill="#b45309" />
              <circle cx="190" cy="20.6" r="1.8" fill="#ef4444" />
              <path d="M182.5 18.3 L180.5 12 M184 18.3 L186 11.7" stroke="#d97706" strokeWidth="1.3" strokeLinecap="round" />
            </g>
          </svg>
        </div>
      )}

      {/* 6. Bottom-Left Corner Scene (Christmas tree + snowman + gifts) */}
      {corners?.bottomLeftSvg && (
        <div
          aria-hidden="true"
          className={`ww-overlay fixed bottom-[12px] left-[22px] w-[180px] sm:w-[194px] z-[36] transition-all duration-300 ${
            corners.scaleOnMobile ? 'hidden sm:block' : ''
          }`}
          dangerouslySetInnerHTML={{ __html: sanitizeSvgMarkup(corners.bottomLeftSvg) }}
        />
      )}

      {/* 7. Bottom-Right Corner Scene (placed cleanly beside Foxxy launcher) */}
      {corners?.bottomRightSvg && (
        <div
          aria-hidden="true"
          className={`ww-overlay fixed bottom-[12px] right-[76px] sm:right-[88px] w-[140px] sm:w-[160px] z-[32] transition-all duration-300 ${
            corners.scaleOnMobile ? 'hidden sm:block' : ''
          }`}
          dangerouslySetInnerHTML={{ __html: sanitizeSvgMarkup(corners.bottomRightSvg) }}
        />
      )}

      {/* 8. Ambient Falling Snow Canvas (strictly non-interactive & below modal layer) */}
      {ambient && ambient.fallingSnow && (
        <canvas
          ref={snowCanvasRef}
          aria-hidden="true"
          className="ww-overlay fixed inset-0 w-full h-full z-[34]"
        />
      )}
    </>
  );
};
