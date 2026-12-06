import { SiteTheme } from '../types';

export const STRING_LIGHTS_SVG = `<svg viewBox="0 0 1440 72" preserveAspectRatio="none" style="width:100%;height:72px;display:block;overflow:visible;"><g stroke="#fbbf24" fill="none" stroke-linecap="round" stroke-linejoin="round"><line x1="28" y1="0" x2="28" y2="38" stroke="#fde68a" stroke-width="1.2"/><polygon points="28,38 31,45 38,46 33,51 34,58 28,54 22,58 23,51 18,46 25,45" fill="#fef08a" stroke="#f59e0b" stroke-width="1.2"/><line x1="74" y1="0" x2="74" y2="30" stroke="#fde68a" stroke-width="1.2"/><path d="M74 30 L64 46 L70 46 L61 60 L87 60 L78 46 L84 46 Z" fill="#fef3c7" fill-opacity="0.3" stroke="#fbbf24" stroke-width="1.6"/><line x1="122" y1="0" x2="122" y2="42" stroke="#fde68a" stroke-width="1.2"/><path d="M122 42 C116 42 114 52 111 58 L133 58 C130 52 128 42 122 42 Z" fill="#fef3c7" fill-opacity="0.3" stroke="#fbbf24" stroke-width="1.6"/><circle cx="122" cy="60" r="2.2" fill="#fde047"/><line x1="1318" y1="0" x2="1318" y2="42" stroke="#fde68a" stroke-width="1.2"/><path d="M1318 42 C1312 42 1310 52 1307 58 L1329 58 C1326 52 1324 42 1318 42 Z" fill="#fef3c7" fill-opacity="0.3" stroke="#fbbf24" stroke-width="1.6"/><circle cx="1318" cy="60" r="2.2" fill="#fde047"/><line x1="1366" y1="0" x2="1366" y2="30" stroke="#fde68a" stroke-width="1.2"/><path d="M1366 30 L1356 46 L1362 46 L1353 60 L1379 60 L1370 46 L1376 46 Z" fill="#fef3c7" fill-opacity="0.3" stroke="#fbbf24" stroke-width="1.6"/><line x1="1412" y1="0" x2="1412" y2="38" stroke="#fde68a" stroke-width="1.2"/><polygon points="1412,38 1415,45 1422,46 1417,51 1418,58 1412,54 1406,58 1407,51 1402,46 1409,45" fill="#fef08a" stroke="#f59e0b" stroke-width="1.2"/></g></svg>`;

export const SERIAL_LIGHTS_FILTERBAR_SVG = (() => {
  const palette = [
    { name: 'ruby', hex: '#e11d48', mid: '#fb7185' },
    { name: 'emerald', hex: '#10b981', mid: '#6ee7b7' },
    { name: 'amber', hex: '#f59e0b', mid: '#fcd34d' },
    { name: 'sapphire', hex: '#2563eb', mid: '#60a5fa' },
    { name: 'magenta', hex: '#db2777', mid: '#f472b6' },
    { name: 'cyan', hex: '#06b6d4', mid: '#67e8f9' },
    { name: 'tangerine', hex: '#ea580c', mid: '#fb923c' },
    { name: 'amethyst', hex: '#7c3aed', mid: '#a78bfa' },
  ];
  const defs = palette.map(c =>
    `<radialGradient id="fb-halo-${c.name}" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="${c.hex}" stop-opacity="0.62"/><stop offset="45%" stop-color="${c.hex}" stop-opacity="0.24"/><stop offset="100%" stop-color="${c.hex}" stop-opacity="0"/></radialGradient>` +
    `<linearGradient id="fb-glass-${c.name}" x1="25%" y1="15%" x2="80%" y2="90%"><stop offset="0%" stop-color="${c.mid}" stop-opacity="0.95"/><stop offset="55%" stop-color="${c.hex}" stop-opacity="0.92"/><stop offset="100%" stop-color="${c.hex}" stop-opacity="1"/></linearGradient>`
  ).join('');
  const bulbs = Array.from({ length: 24 }, (_, i) => {
    const x = +(25 + i * ((1200 - 50) / 23)).toFixed(1);
    const phase = (x % 200) / 200;
    const y = +(2 + Math.sin(phase * Math.PI) * 9).toFixed(1);
    const c = palette[i % palette.length];
    const delay = ((i % 4) * 0.22).toFixed(2);
    const bulbTop = +(y + 4).toFixed(1);
    const bulbTip = +(y + 17.5).toFixed(1);
    const bulbMidY = +(y + 11.5).toFixed(1);
    return `<g style="color:${c.hex};animation:wwBulbGlow 1.05s ${delay}s ease-in-out infinite;">` +
      `<circle cx="${x}" cy="${bulbMidY}" r="16" fill="url(#fb-halo-${c.name})"/>` +
      `<rect x="${(x - 2.3).toFixed(1)}" y="${y}" width="4.6" height="3.2" rx="0.9" fill="#1e293b"/>` +
      `<rect x="${(x - 2.8).toFixed(1)}" y="${(y + 2.8).toFixed(1)}" width="5.6" height="1.6" rx="0.6" fill="#334155"/>` +
      `<path d="M${(x - 2.2).toFixed(1)},${bulbTop} C${(x - 4.8).toFixed(1)},${(y + 7.2).toFixed(1)} ${(x - 4.6).toFixed(1)},${(y + 13.5).toFixed(1)} ${x},${bulbTip} C${(x + 4.6).toFixed(1)},${(y + 13.5).toFixed(1)} ${(x + 4.8).toFixed(1)},${(y + 7.2).toFixed(1)} ${(x + 2.2).toFixed(1)},${bulbTop} Z" fill="url(#fb-glass-${c.name})" stroke="${c.hex}" stroke-width="0.6"/>` +
      `<path d="M${(x - 0.9).toFixed(1)},${(bulbTop + 1.5).toFixed(1)} L${(x - 0.6).toFixed(1)},${(y + 9.2).toFixed(1)} Q${x},${(y + 10.6).toFixed(1)} ${(x + 0.6).toFixed(1)},${(y + 9.2).toFixed(1)} L${(x + 0.9).toFixed(1)},${(bulbTop + 1.5).toFixed(1)}" stroke="#fef3c7" stroke-width="0.85" stroke-linecap="round" fill="none" opacity="0.85"/>` +
      `<path d="M${(x - 2.1).toFixed(1)},${(y + 6.5).toFixed(1)} Q${(x - 2.5).toFixed(1)},${(y + 9.8).toFixed(1)} ${(x - 1.4).toFixed(1)},${(y + 12.6).toFixed(1)}" stroke="#ffffff" stroke-width="0.7" stroke-linecap="round" fill="none" opacity="0.45"/>` +
      `</g>`;
  }).join('');
  return `<svg viewBox="0 0 1200 44" preserveAspectRatio="xMidYMin slice" style="width:100%;height:44px;display:block;overflow:visible;"><defs>${defs}</defs><path d="M0,2 Q100,18 200,2 Q300,18 400,2 Q500,18 600,2 Q700,18 800,2 Q900,18 1000,2 Q1100,18 1200,2" stroke="#292524" stroke-width="1.6" fill="none"/>${bulbs}</svg>`;
})();

export const SNOWBANK_FOOTER_SVG = `<svg viewBox="0 0 1440 84" preserveAspectRatio="none" style="width:100%;height:100%;display:block;"><path d="M0,44 C220,24 410,56 670,34 C910,14 1140,52 1440,32 L1440,84 L0,84 Z" fill="#e0f2fe"/><path d="M0,52 C160,36 330,62 540,48 C760,34 960,62 1190,44 C1310,35 1385,44 1440,50 L1440,84 L0,84 Z" fill="#ffffff" stroke="#bae6fd" stroke-width="1.2"/></svg>`;

export const TREE_SNOWMAN_GIFTS_SVG = `<svg viewBox="0 0 200 98" style="width:100%;height:auto;overflow:visible;"><ellipse cx="100" cy="91" rx="92" ry="5.5" fill="#94a3b8" opacity="0.32"/><rect x="36" y="77" width="10" height="13" rx="2" fill="#78350f"/><path d="M41 46 L8 79 L74 79 Z" fill="#15803d"/><path d="M41 29 L13 59 L69 59 Z" fill="#16a34a"/><path d="M41 14 L20 39 L62 39 Z" fill="#22c55e"/><circle cx="33" cy="33" r="2.5" fill="#ef4444"/><circle cx="49" cy="35" r="2.3" fill="#fbbf24"/><circle cx="27" cy="51" r="2.7" fill="#38bdf8"/><circle cx="55" cy="52" r="2.5" fill="#fbbf24"/><circle cx="22" cy="70" r="2.8" fill="#fbbf24"/><circle cx="41" cy="69" r="2.8" fill="#38bdf8"/><circle cx="59" cy="71" r="2.8" fill="#ef4444"/><polygon points="41,3 43.4,8.3 49.2,8.9 44.8,12.7 46.1,18.3 41,15.3 35.9,18.3 37.2,12.7 32.8,8.9 38.6,8.3" fill="#fbbf24"/><g transform="translate(76,33) scale(0.58)"><line x1="24" y1="54" x2="8" y2="47" stroke="#78350f" stroke-width="2.8" stroke-linecap="round"/><line x1="64" y1="53" x2="81" y2="42" stroke="#78350f" stroke-width="2.8" stroke-linecap="round"/><ellipse cx="44" cy="68" rx="25" ry="23" fill="#ffffff" stroke="#94a3b8" stroke-width="1.2"/><circle cx="43" cy="61" r="2.3" fill="#1e293b"/><circle cx="43" cy="70" r="2.3" fill="#1e293b"/><circle cx="43" cy="79" r="2.2" fill="#1e293b"/><circle cx="44" cy="34" r="17.5" fill="#ffffff" stroke="#94a3b8" stroke-width="1.2"/><ellipse cx="33.5" cy="37.5" rx="3.4" ry="2.2" fill="#fb7185" opacity="0.65"/><ellipse cx="53.5" cy="37.5" rx="3.4" ry="2.2" fill="#fb7185" opacity="0.65"/><path d="M35.5 31.5 Q37.8 28.5 40 31.5" fill="none" stroke="#1e293b" stroke-width="2.2" stroke-linecap="round"/><path d="M47 31.5 Q49.2 28.5 51.5 31.5" fill="none" stroke="#1e293b" stroke-width="2.2" stroke-linecap="round"/><polygon points="43,33.5 55,36 43,38.2" fill="#f97316"/><rect x="28" y="45.5" width="32" height="7.5" rx="3.7" fill="#dc2626"/><path d="M51 47 L58 63 L50 65 L45 49 Z" fill="#dc2626"/><g transform="translate(43,17) rotate(-8)"><ellipse cx="0" cy="2" rx="18" ry="3.6" fill="#0f172a"/><rect x="-11.5" y="-14" width="23" height="16" rx="2" fill="#1e293b"/><rect x="-11.5" y="-4.5" width="23" height="4" fill="#dc2626"/><circle cx="7.5" cy="-3" r="1.8" fill="#ef4444"/></g></g><rect x="131" y="67" width="31" height="23" rx="3" fill="#dc2626"/><rect x="144" y="65" width="5" height="25" fill="#fbbf24"/><rect x="131" y="76" width="31" height="4.5" fill="#fbbf24"/><rect x="166" y="72" width="26" height="18" rx="2.5" fill="#10b981"/><rect x="176.8" y="70" width="4.4" height="20" fill="#fbbf24"/><rect x="166" y="79.5" width="26" height="3.8" fill="#fbbf24"/></svg>`;

export const WINTER_WONDERLAND_THEME: SiteTheme = {
  id: 'winter-wonderland',
  name: 'Winter Wonderland (Holiday 2026)',
  description: 'Festive holiday theme with navbar string lights, running Santa sleigh, snowbanks, tree & snowman corner scene, Christmas Fox mascot, and 4 rotating card skins.',
  author: 'Campus Study Vault Team',
  version: '1.3.0',
  createdAt: '2026-11-20T00:00:00.000Z',
  isBuiltIn: true,
  mascotOverride: '/assets/themes/fox-idle.png',
  navbar: {
    bannerText: "❄️ Season's Greetings & Happy Holidays from Notes Space! 🎄",
    bannerBg: 'linear-gradient(90deg, #5c121b 0%, #8e1b29 30%, #1b4d32 70%, #5c121b 100%)',
    bannerTextColor: '#ffffff',
    stringLights: false,
  },
  filterBar: {
    bottomDecorationHeight: 44,
    bottomDecorationSvg: SERIAL_LIGHTS_FILTERBAR_SVG,
  },
  footer: {
    blendHeight: 54,
    blendSvg: SNOWBANK_FOOTER_SVG,
  },
  corners: {
    scaleOnMobile: true,
    bottomLeftSvg: TREE_SNOWMAN_GIFTS_SVG,
  },
  ambient: {
    type: 'snow',
    fallingSnow: true,
    runningSanta: true,
    festiveCursor: true,
    particleColor: 'rgba(255, 255, 255, 0.82)',
    particleCount: 55,
    speed: 1,
  },
  cardSkins: [
    // Variant 1: Holly Left + Snowman Sled
    {
      id: 'variant-1-holly-snowman',
      name: 'Holly & Snowman Sled',
      bgColor: '#f4f7f2',
      borderColor: 'rgba(120, 53, 15, 0.1)',
      decorations: {
        topLeftSvg: `<svg viewBox="0 0 32 32" style="width:24px;height:24px;overflow:visible;pointer-events:none;display:block;"><path d="M14 14 C8 8 3 11 5 17 C8 16 11 16 14 14 Z" fill="#15803d"/><path d="M14 14 C19 7 25 10 23 16 C20 15 17 15 14 14 Z" fill="#166534"/><circle cx="14" cy="15" r="2.5" fill="#dc2626"/><circle cx="17.5" cy="17" r="2.2" fill="#ef4444"/><circle cx="12.5" cy="18.5" r="2.2" fill="#b91c1c"/></svg>`,
        bottomRightSvg: `<svg viewBox="0 0 70 42" style="width:56px;height:36px;overflow:visible;pointer-events:none;display:block;"><path d="M6 37 H58 C62 37 64 34 62 32" stroke="#b45309" stroke-width="2" stroke-linecap="round" fill="none"/><circle cx="26" cy="28" r="8" fill="#ffffff" stroke="#cbd5e1" stroke-width="1"/><circle cx="26" cy="17" r="5.5" fill="#ffffff" stroke="#cbd5e1" stroke-width="1"/><rect x="21" y="21" width="10" height="2.5" rx="1" fill="#dc2626"/><polygon points="26,16 32,17.5 26,19" fill="#f97316"/><rect x="21" y="9" width="10" height="2.5" fill="#1e293b"/><rect x="23" y="4" width="6" height="6" fill="#1e293b"/></svg>`,
      },
    },
    // Variant 2: Top String Lights + Reindeer in Snow
    {
      id: 'variant-2-lights-reindeer',
      name: 'Lights & Reindeer',
      bgColor: '#f1f6fb',
      borderColor: 'rgba(120, 53, 15, 0.1)',
      decorations: {
        topSvg: `<svg viewBox="0 0 220 22" preserveAspectRatio="none" style="width:100%;height:20px;overflow:visible;pointer-events:none;display:block;"><path d="M0,2 Q55,14 110,2 Q165,14 220,2" stroke="#475569" stroke-width="1" fill="none"/><circle cx="28" cy="8" r="2.6" fill="#ef4444"/><circle cx="55" cy="11" r="2.6" fill="#3b82f6"/><circle cx="82" cy="8" r="2.6" fill="#22c55e"/><circle cx="138" cy="8" r="2.6" fill="#eab308"/><circle cx="165" cy="11" r="2.6" fill="#ec4899"/><circle cx="192" cy="8" r="2.6" fill="#06b6d4"/></svg>`,
        bottomRightSvg: `<svg viewBox="0 0 80 48" style="width:64px;height:44px;overflow:visible;pointer-events:none;display:block;"><path d="M0 43 Q40 35 80 43 L80 48 L0 48 Z" fill="#e0f2fe"/><path d="M41 33 L40 41 M44.5 33.5 L44 41.5 M51.5 33.5 L52 41.5 M55 33 L56 41" stroke="#78350f" stroke-width="1.7" stroke-linecap="round"/><path d="M39 41.5 H41.2 M43 42 H45.2 M51 42 H53.2 M55 41.5 H57.2" stroke="#1e293b" stroke-width="1.6" stroke-linecap="round"/><path d="M38 28 Q35 26 36.5 24.5 Q38.5 25.5 39 28 Z" fill="#fef3c7"/><path d="M38 29.5 C38 25.5 43 24.5 48.5 25 C53.5 25.5 57.5 25 58 29 C58.5 33 53.5 34.5 48 34.3 C42.5 34.1 38 33 38 29.5 Z" fill="#92400e"/><path d="M53.5 25.5 L56.5 30.5" stroke="#dc2626" stroke-width="2.2" stroke-linecap="round"/><circle cx="55.5" cy="29" r="1" fill="#fbbf24"/><path d="M54 27 C55.5 23 57 20 59 19 L61 22 C59.5 24.5 58 27.5 56.8 29.5 Z" fill="#92400e"/><path d="M58 18 C60 17 64 18 65 19.7 C65.5 20.8 64 21.8 61.5 21.6 L58.5 21.2 Z" fill="#b45309"/><circle cx="65.6" cy="19.6" r="1.5" fill="#ef4444"/><path d="M58.5 17.5 L56.8 11.5 M57.8 14.8 L55.5 13.8 M60.2 17.5 L62 11.5 M60.8 14.8 L63.2 13.8" stroke="#d97706" stroke-width="1.25" stroke-linecap="round"/></svg>`,
      },
    },
    // Variant 3: Santa Hat + Christmas Tree & Gifts
    {
      id: 'variant-3-hat-tree',
      name: 'Santa Hat & Tree',
      bgColor: '#eef8f4',
      borderColor: 'rgba(120, 53, 15, 0.1)',
      decorations: {
        topLeftSvg: `<svg viewBox="0 0 32 28" style="width:24px;height:24px;transform:rotate(-12deg);overflow:visible;pointer-events:none;display:block;"><path d="M5 20 C7 10 16 4 26 7 C23 11 22 15 22 20 Z" fill="#dc2626"/><circle cx="27.5" cy="8.5" r="2.8" fill="#ffffff"/><rect x="4" y="18" width="20" height="4.5" rx="2.25" fill="#ffffff"/></svg>`,
        bottomRightSvg: `<svg viewBox="0 0 80 70" style="width:64px;height:56px;overflow:visible;pointer-events:none;display:block;"><rect x="25" y="54" width="8" height="11" fill="#78350f"/><polygon points="29,8 12,30 46,30" fill="#15803d"/><polygon points="29,20 9,43 49,43" fill="#166534"/><polygon points="29,33 6,56 52,56" fill="#14532d"/><circle cx="24" cy="24" r="2" fill="#ef4444"/><circle cx="34" cy="36" r="2" fill="#facc15"/><circle cx="20" cy="46" r="2" fill="#38bdf8"/><polygon points="29,2 31,7 36,7 32,10 33,15 29,12 25,15 26,10 22,7 27,7" fill="#fbbf24"/><rect x="52" y="50" width="14" height="14" rx="2" fill="#dc2626"/><rect x="57" y="50" width="3.5" height="14" fill="#fbbf24"/><rect x="52" y="55" width="14" height="3.5" fill="#fbbf24"/></svg>`,
      },
    },
    // Variant 4: Top Lights + Penguin & Gift
    {
      id: 'variant-4-lights-penguin',
      name: 'Lights & Penguin',
      bgColor: '#fbf1f6',
      borderColor: 'rgba(120, 53, 15, 0.1)',
      decorations: {
        topSvg: `<svg viewBox="0 0 220 22" preserveAspectRatio="none" style="width:100%;height:20px;overflow:visible;pointer-events:none;display:block;"><path d="M0,2 Q55,14 110,2 Q165,14 220,2" stroke="#475569" stroke-width="1" fill="none"/><circle cx="28" cy="8" r="2.6" fill="#ef4444"/><circle cx="55" cy="11" r="2.6" fill="#3b82f6"/><circle cx="82" cy="8" r="2.6" fill="#22c55e"/><circle cx="138" cy="8" r="2.6" fill="#eab308"/><circle cx="165" cy="11" r="2.6" fill="#ec4899"/><circle cx="192" cy="8" r="2.6" fill="#06b6d4"/></svg>`,
        bottomRightSvg: `<svg viewBox="0 0 76 48" style="width:64px;height:44px;overflow:visible;pointer-events:none;display:block;"><ellipse cx="34" cy="43" rx="28" ry="3.5" fill="#e0f2fe"/><ellipse cx="21" cy="41.5" rx="3.8" ry="1.6" fill="#f97316"/><ellipse cx="29" cy="41.5" rx="3.8" ry="1.6" fill="#f97316"/><path d="M16.5 32 C16.5 24 18.5 16 25 16 C31.5 16 33.5 24 33.5 32 C33.5 38.5 30 41.5 25 41.5 C20 41.5 16.5 38.5 16.5 32 Z" fill="#1e293b"/><path d="M19.5 32.5 C19.5 27.5 21.5 24.5 25 24.5 C28.5 24.5 30.5 27.5 30.5 32.5 C30.5 37.5 28.5 40 25 40 C21.5 40 19.5 37.5 19.5 32.5 Z" fill="#ffffff"/><circle cx="22.7" cy="20.4" r="1.1" fill="#0f172a"/><circle cx="27.3" cy="20.4" r="1.1" fill="#0f172a"/><path d="M23 21.8 Q25 20.8 27 21.8 L25 24.5 Z" fill="#f59e0b"/><rect x="19" y="24.2" width="12" height="3.2" rx="1.6" fill="#dc2626"/><path d="M19.5 17.5 C20.5 11.5 26.5 10.5 29.5 14 C31 15.8 32.5 16 33.5 15.5 C32 17.5 29 17.5 28 16 Z" fill="#dc2626"/><rect x="19" y="16.5" width="12" height="2.4" rx="1.2" fill="#ffffff"/><circle cx="33.8" cy="15.6" r="1.6" fill="#ffffff"/><rect x="40" y="29" width="14" height="12.5" rx="2" fill="#16a34a"/><rect x="45.5" y="29" width="3" height="12.5" fill="#fbbf24"/><rect x="40" y="34" width="14" height="2.8" fill="#fbbf24"/></svg>`,
      },
    },
  ],
};

export const STARTER_THEME_TEMPLATE = {
  $schema: 'https://vault.campus/schemas/theme.v1.json',
  id: 'custom-seasonal-theme',
  name: 'Custom Seasonal Holiday Theme',
  description: 'Documented starter starter template demonstrating all supported theme layout zones in Campus Study Vault.',
  author: 'Campus Administrator',
  version: '1.0.0',
  createdAt: '2026-11-20T00:00:00.000Z',
  mascotOverride: '/assets/themes/fox-idle.png',
  navbar: {
    bannerText: '✨ Special Campus Seasonal Announcement or Holiday Greetings! ✨',
    bannerBg: 'linear-gradient(90deg, #1e3a8a, #4338ca, #1e3a8a)',
    bannerTextColor: '#ffffff',
    stringLights: true,
    stringLightsSvg: STRING_LIGHTS_SVG,
    runnerHeight: 40,
    runnerAnimation: 'slide',
  },
  footer: {
    blendHeight: 54,
    blendSvg: SNOWBANK_FOOTER_SVG,
  },
  corners: {
    scaleOnMobile: true,
    bottomLeftSvg: TREE_SNOWMAN_GIFTS_SVG,
    bottomRightSvg: '',
  },
  ambient: {
    type: 'snow',
    fallingSnow: true,
    runningSanta: true,
    festiveCursor: true,
    particleColor: 'rgba(255, 255, 255, 0.85)',
    particleCount: 55,
    speed: 1,
  },
  cardSkins: [
    {
      id: 'skin-1',
      name: 'Variant 1: Warm Gold Glow',
      bgColor: '#fffbeb',
      borderColor: '#fde68a',
      decorations: {
        topLeftSvg: '<svg viewBox="0 0 60 40" style="width:50px;"><text x="5" y="25" font-size="22">🌿</text></svg>',
        bottomLeftSvg: '<svg viewBox="0 0 60 40" style="width:50px;"><text x="5" y="25" font-size="22">🐦</text></svg>',
      },
    },
    {
      id: 'skin-2',
      name: 'Variant 2: Soft Blue Frost',
      bgColor: '#f0f9ff',
      borderColor: '#bae6fd',
      decorations: {
        topSvg: '<svg viewBox="0 0 200 24" preserveAspectRatio="none" style="width:100%;height:18px;"><text x="10" y="18" font-size="14">★  ★  ★  ★  ★</text></svg>',
        bottomSvg: '<svg viewBox="0 0 200 24" preserveAspectRatio="none" style="width:100%;height:18px;"><text x="10" y="18" font-size="14">🌲 🌲 🏠 🌲 🦌</text></svg>',
      },
    },
    {
      id: 'skin-3',
      name: 'Variant 3: Mint Holly',
      bgColor: '#f0fdf4',
      borderColor: '#bbf7d0',
      decorations: {
        topLeftSvg: '<svg viewBox="0 0 60 40" style="width:50px;"><text x="5" y="25" font-size="22">🎀</text></svg>',
        bottomRightSvg: '<svg viewBox="0 0 60 40" style="width:50px;"><text x="15" y="25" font-size="22">🎄</text></svg>',
      },
    },
    {
      id: 'skin-4',
      name: 'Variant 4: Blush Festive',
      bgColor: '#fdf2f8',
      borderColor: '#fbcfe8',
      decorations: {
        topSvg: '<svg viewBox="0 0 200 24" preserveAspectRatio="none" style="width:100%;height:18px;"><text x="10" y="18" font-size="14">💡 💡 💡 💡 💡</text></svg>',
        bottomLeftSvg: '<svg viewBox="0 0 60 40" style="width:50px;"><text x="5" y="25" font-size="22">🐧</text></svg>',
      },
    },
  ],
};
