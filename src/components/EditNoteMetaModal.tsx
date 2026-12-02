import React, { useState, useEffect } from 'react';
import { Palette, Tag, X, Clock, Pin, Check, Loader2, AlertCircle } from 'lucide-react';
import { VaultFile, shortenTag } from '../types';
import { apiFetch } from '../utils/apiFetch';

interface EditNoteMetaModalProps {
  file: VaultFile | null;
  isSuperuser: boolean;
  isAdmin: boolean;
  onClose: () => void;
  onSaved: () => void;
}

const COLOR_SWATCHES = [
  { label: 'Canary', value: '#FFF066' },
  { label: 'Coral', value: '#FF9A8D' },
  { label: 'Apricot', value: '#FFB366' },
  { label: 'Mint', value: '#8EE2A1' },
  { label: 'Sky', value: '#66B2FF' },
  { label: 'Lilac', value: '#CBB2FE' },
  { label: 'Pink', value: '#FFAFCC' },
  { label: 'Aqua', value: '#5CE1E6' },
];

export const EditNoteMetaModal: React.FC<EditNoteMetaModalProps> = ({
  file,
  isSuperuser,
  isAdmin,
  onClose,
  onSaved,
}) => {
  const [tagsInput, setTagsInput] = useState('');
  const [customColor, setCustomColor] = useState('#FFF066');
  const [ttlHours, setTtlHours] = useState<number>(48);
  const [isPinned, setIsPinned] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!file) return;
    setTagsInput((file.tags || []).join(', '));
    setCustomColor(file.custom_color || '#FFF066');
    setIsPinned(Boolean(file.is_pinned || file.ttl_hours === 0));
    setTtlHours(file.ttl_hours !== undefined ? file.ttl_hours : 48);
    setError('');

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [file, onClose]);

  if (!file) return null;

  const canPinTerm = Boolean(isSuperuser || isAdmin);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const parsedTags = tagsInput
      .split(/[\s,]+/)
      .map((t) => shortenTag(t.replace(/^#/, '').trim()))
      .filter(Boolean)
      .slice(0, 5);

    setSaving(true);
    try {
      const res = await apiFetch('/api/files/update-tags', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          file_id: file.id,
          tags: parsedTags,
          custom_color: customColor,
          ttl_hours: isPinned ? 0 : ttlHours,
          is_pinned: isPinned,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data.error || 'Unable to update note metadata.');
      } else {
        onSaved();
        onClose();
      }
    } catch {
      setError('Network error while saving note settings.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-3 sm:p-4 animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="bg-white border border-slate-200 rounded-3xl max-w-md w-full shadow-2xl overflow-hidden max-h-[92vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 bg-gradient-to-r from-slate-900 to-indigo-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-2 min-w-0">
            <Tag className="w-4 h-4 text-sky-300 shrink-0" />
            <div className="min-w-0">
              <h3 className="text-sm font-extrabold truncate">Edit Tags, Color &amp; Retention</h3>
              <p className="text-[11px] text-blue-200 truncate">{file.original_name}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-5 space-y-4">
          {error && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs font-semibold text-rose-800 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1.5">
              Tags (Up to 5, comma or space separated)
            </label>
            <input
              type="text"
              value={tagsInput}
              onChange={(e) => setTagsInput(e.target.value)}
              placeholder="e.g. Sci, 6, A"
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-2">
              <Palette className="w-3.5 h-3.5 text-slate-500" />
              <span>Sticky Card Color</span>
            </label>
            <div className="flex flex-wrap gap-2">
              {COLOR_SWATCHES.map((swatch) => (
                <button
                  key={swatch.value}
                  type="button"
                  onClick={() => setCustomColor(swatch.value)}
                  style={{ backgroundColor: swatch.value }}
                  aria-label={`Color ${swatch.label}`}
                  className={`w-8 h-8 rounded-full border-2 flex items-center justify-center transition-transform cursor-pointer ${
                    customColor.toUpperCase() === swatch.value.toUpperCase()
                      ? 'border-slate-900 scale-110 shadow-md'
                      : 'border-white shadow-xs hover:scale-105'
                  }`}
                >
                  {customColor.toUpperCase() === swatch.value.toUpperCase() && (
                    <Check className="w-4 h-4 text-slate-900 stroke-[3]" />
                  )}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-2">
              <Clock className="w-3.5 h-3.5 text-slate-500" />
              <span>Board Retention Window</span>
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {[
                { label: '48 Hours', hours: 48, pinned: false },
                { label: '7 Days', hours: 168, pinned: false },
                { label: '30 Days', hours: 720, pinned: false },
                ...(canPinTerm ? [{ label: 'Term Pin', hours: 0, pinned: true }] : []),
              ].map((opt) => {
                const active = opt.pinned ? isPinned : !isPinned && ttlHours === opt.hours;
                return (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => {
                      setIsPinned(opt.pinned);
                      setTtlHours(opt.hours);
                    }}
                    className={`py-2 px-2.5 rounded-xl text-xs font-bold border transition cursor-pointer flex items-center justify-center gap-1 ${
                      active
                        ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {opt.pinned && <Pin className="w-3 h-3" />}
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 text-xs font-bold hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>Save Changes</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
