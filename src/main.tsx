import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Position dynamic .icon-tooltip badges inside viewport and suppress native [title] popups
if (typeof window !== 'undefined') {
  document.addEventListener(
    'mouseover',
    (e) => {
      const targetEl = e.target as HTMLElement | null;
      const titled = targetEl?.closest?.('[title]') as HTMLElement | null;
      if (titled) {
        const t = titled.getAttribute('title');
        if (t) {
          titled.setAttribute('data-title', t);
          titled.removeAttribute('title');
        }
      }

      const el = targetEl?.closest?.('.icon-tooltip[data-tip]') as HTMLElement | null;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const tip = el.getAttribute('data-tip') || '';
      const estW = Math.min(260, Math.max(80, tip.length * 6.8 + 20));
      const pad = 10;
      const minCenter = pad + estW / 2;
      const maxCenter = window.innerWidth - pad - estW / 2;
      const rawCenter = rect.left + rect.width / 2;
      const clampedCenter = Math.max(minCenter, Math.min(maxCenter, rawCenter));
      el.style.setProperty('--tip-x', `${Math.round(clampedCenter)}px`);

      if (rect.top < 54) {
        el.style.setProperty('--tip-y', `${Math.round(rect.bottom + 8)}px`);
        el.setAttribute('data-tip-pos', 'bottom');
      } else {
        el.style.setProperty('--tip-y', `${Math.round(rect.top - 8)}px`);
        el.removeAttribute('data-tip-pos');
      }
    },
    true
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
