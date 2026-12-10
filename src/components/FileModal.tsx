import React, { useState, useEffect } from 'react';
import { VaultFile, shortenTag, fixMojibake } from '../types';
import { getDisplayNoteTitle, formatRetentionBadge } from '../utils/noteUtils';
import { isSafeHttpUrl } from '../utils/pinValidation';
import {
  ProtectedShieldLockIcon,
  PublicGlobeCheckIcon,
  triggerMaskedFileDownload,
  openFileDirectly,
} from './RepositoryCard';
import { apiFetch } from '../utils/apiFetch';
import {
  X,
  Download,
  Trash2,
  Key,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Globe,
  ExternalLink,
  FileText,
  ShieldCheck,
  Flag,
} from 'lucide-react';

interface FileModalProps {
  file: VaultFile | null;
  initialAction: 'decrypt' | 'download' | 'details' | 'delete';
  isAdmin?: boolean;
  isLoggedIn?: boolean;
  currentEmpId?: string;
  onClose: () => void;
  onRefreshRepository: () => void;
  onReportNote?: (file: VaultFile) => void;
}

const LEGACY_TOPIC_TAGS = new Set(['revision', 'homework', 'anatomy', 'formula', 'lab', 'exam']);

export const FileModal: React.FC<FileModalProps> = ({
  file,
  initialAction,
  isAdmin = false,
  isLoggedIn = false,
  currentEmpId = '',
  onClose,
  onRefreshRepository,
  onReportNote,
}) => {
  const effectiveInitialAction =
    !isAdmin && initialAction === 'details' ? 'decrypt' : initialAction;

  const [actionTab, setActionTab] = useState<'decrypt' | 'download' | 'details' | 'delete'>(
    effectiveInitialAction
  );
  const [inputPin, setInputPin] = useState('');
  const [unlockedPin, setUnlockedPin] = useState<string | null>(
    file?.is_passwordless ? 'PWDLESS_PUBLIC' : null
  );
  const [unlockedLinkUrl, setUnlockedLinkUrl] = useState<string | null>(
    file?.is_link && file?.link_url ? file.link_url : null
  );
  const [previewData, setPreviewData] = useState<{
    is_image?: boolean;
    is_pdf?: boolean;
    is_text?: boolean;
    is_audio?: boolean;
    is_video?: boolean;
    image_url?: string;
    pdf_url?: string | null;
    media_url?: string | null;
    mime_type?: string;
    preview_text?: string | null;
  } | null>(null);

  useEffect(() => {
    const url = previewData?.media_url;
    return () => {
      if (url) {
        window.URL.revokeObjectURL(url);
      }
    };
  }, [previewData?.media_url]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const isLink = !!file?.is_link;
  const isUploaderOwner = Boolean(
    isLoggedIn &&
      file?.uploaded_by_emp_id &&
      currentEmpId &&
      file.uploaded_by_emp_id.toLowerCase() === currentEmpId.toLowerCase()
  );

  // Close modal cleanly with Escape key
  useEffect(() => {
    if (!file) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isProcessing) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [file, isProcessing, onClose]);

  // Verify PIN and load safe in-app preview
  const handleUnlockAndOpenDirectly = async (pinToUse: string, openExternalImmediately = false) => {
    if (!file) return;
    setIsProcessing(true);
    setErrorMessage(null);

    try {
      const res = await apiFetch('/api/decrypt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          file_id: file.id,
          pin: pinToUse,
          action: 'view',
        }),
      });

      const data = await res.json();

      if (res.ok && data.success) {
        setUnlockedPin(pinToUse);
        const resolvedUrl = data.link_url || file.link_url || null;
        setUnlockedLinkUrl(resolvedUrl);
        let mediaUrl: string | null = null;
        if (data.is_audio || data.is_video) {
          const mediaRes = await apiFetch('/api/decrypt', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              file_id: file.id,
              pin: pinToUse,
              action: 'download',
            }),
          });
          if (mediaRes.ok) {
            const rawBlob = await mediaRes.blob();
            const typedBlob =
              data.mime_type && (!rawBlob.type || rawBlob.type === 'application/octet-stream')
                ? new Blob([rawBlob], { type: data.mime_type })
                : rawBlob;
            mediaUrl = window.URL.createObjectURL(typedBlob);
          } else {
            setErrorMessage('Failed to load media stream for playback.');
          }
        }

        setPreviewData({
          is_image: data.is_image,
          is_pdf: data.is_pdf,
          is_text: data.is_text,
          is_audio: data.is_audio,
          is_video: data.is_video,
          image_url: data.image_url,
          pdf_url: data.pdf_url,
          media_url: mediaUrl,
          mime_type: data.mime_type,
          preview_text: data.preview_text,
        });
        setSuccessMessage('Unlocked cleanly.');

        if (openExternalImmediately && (data.is_link || file.is_link) && resolvedUrl && isSafeHttpUrl(resolvedUrl)) {
          openFileDirectly({ ...file, link_url: resolvedUrl }, pinToUse);
        }
      } else {
        setErrorMessage(data.error || 'Incorrect password / PIN.');
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Server error while unlocking note.');
    } finally {
      setIsProcessing(false);
    }
  };

  // Download file with PIN
  const handleDownload = async (customPin?: string, autoCloseAfterDownload = false) => {
    if (!file) return;
    setIsProcessing(true);
    setErrorMessage(null);

    const pinToUse =
      customPin !== undefined
        ? customPin
        : unlockedPin
        ? unlockedPin
        : file.is_passwordless
        ? 'PWDLESS_PUBLIC'
        : inputPin.trim();

    try {
      const res = await apiFetch('/api/decrypt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          file_id: file.id,
          pin: pinToUse,
          action: 'download',
        }),
      });

      if (res.ok) {
        const blob = await res.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = file.original_name;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        a.remove();
        setUnlockedPin(pinToUse);
        setSuccessMessage('File decrypted and download started.');
        if (autoCloseAfterDownload) {
          setTimeout(() => onClose(), 350);
        }
      } else {
        const data = await res.json();
        setErrorMessage(data.error || 'Incorrect password / PIN.');
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Download connection error.');
    } finally {
      setIsProcessing(false);
    }
  };

  useEffect(() => {
    setErrorMessage(null);
    setSuccessMessage(null);
    setPreviewData(null);
    setInputPin('');
    setActionTab(effectiveInitialAction);

    if (!file) return;

    setUnlockedLinkUrl(file.is_link && file.link_url ? file.link_url : null);

    if (file.is_passwordless) {
      setUnlockedPin('PWDLESS_PUBLIC');
      if (effectiveInitialAction === 'decrypt') {
        void handleUnlockAndOpenDirectly('PWDLESS_PUBLIC', false);
      } else if (effectiveInitialAction === 'download') {
        triggerMaskedFileDownload(file.id, 'PWDLESS_PUBLIC', file.original_name);
        onClose();
      }
    } else {
      setUnlockedPin(null);
    }
  }, [file, initialAction, isAdmin]);

  if (!file) return null;

  const displayTags = (file.tags || [])
    .map((t) => shortenTag(String(t || '').trim()))
    .filter((t) => t && !LEGACY_TOPIC_TAGS.has(t.toLowerCase()))
    .slice(0, 3);

  const handleDelete = async () => {
    setIsProcessing(true);
    setErrorMessage(null);

    try {
      const res = await apiFetch('/api/delete', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          file_id: file.id,
          password: inputPin.trim(),
          pin: inputPin.trim(),
        }),
      });

      const data = await res.json();

      if (data.success) {
        setSuccessMessage('Note deleted successfully.');
        setTimeout(() => {
          onClose();
          onRefreshRepository();
        }, 400);
      } else {
        setErrorMessage(data.error || 'Incorrect password / PIN. Deletion failed.');
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Delete error.');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div
      className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-[60] flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-150"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isProcessing) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        className={`bg-white border border-slate-200/95 rounded-3xl w-full ${
          actionTab === 'decrypt' && unlockedPin ? 'max-w-2xl' : 'max-w-md'
        } max-h-[92vh] overflow-y-auto flex flex-col p-5 sm:p-6 shadow-2xl relative`}
      >
        {/* Top Accent Gradient Bar */}
        <div className="h-1.5 w-full bg-gradient-to-r from-blue-600 via-indigo-600 to-sky-500 absolute top-0 left-0 right-0" />

        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 text-slate-400 hover:text-slate-700 p-1.5 rounded-xl hover:bg-slate-100 transition cursor-pointer"
          aria-label="Close dialog"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Redesigned Compact Header */}
        <div className="pr-8 shrink-0 space-y-2">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10.5px] font-extrabold uppercase tracking-wider border bg-slate-50 border-slate-200">
            {actionTab === 'delete' ? (
              <>
                <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                <span className="text-rose-600">Delete Study Note</span>
              </>
            ) : isLink ? (
              <>
                <Globe className="w-3.5 h-3.5 text-cyan-600" />
                <span className="text-cyan-700">
                  Shared Web Link • {file.is_passwordless ? 'Public' : 'Protected'}
                </span>
              </>
            ) : (
              <>
                {file.is_passwordless ? (
                  <PublicGlobeCheckIcon className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <ProtectedShieldLockIcon className="w-3.5 h-3.5 text-rose-600" />
                )}
                <span className={file.is_passwordless ? 'text-emerald-700' : 'text-rose-700'}>
                  {file.file_extension} Study Note •{' '}
                  {file.is_passwordless ? 'Public Access' : 'PIN Protected'}
                </span>
              </>
            )}
          </div>

          <h3
            className="text-lg sm:text-xl font-extrabold text-slate-900 leading-snug break-words"
          >
            {getDisplayNoteTitle(file.original_name, isLink, file.file_extension)}
          </h3>

          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-xs text-slate-500 pt-0.5">
            <span>
              {isLink ? 'Type:' : 'Size:'}{' '}
              <strong className="text-slate-800 font-semibold">
                {file.file_size_formatted || 'Web URL'}
              </strong>
            </span>
            <span>•</span>
            <span>
              Dept: <strong className="text-slate-800 font-semibold">{file.department}</strong>
            </span>
            <span>•</span>
            <span>
              By: <strong className="text-slate-800 font-semibold">{file.uploader_name}</strong>
            </span>
          </div>

          {displayTags.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              {displayTags.map((t) => (
                <span
                  key={t}
                  className="bg-blue-50 border border-blue-200/90 text-blue-700 text-[10.5px] font-bold px-2 py-0.5 rounded-md select-none"
                >
                  #{t}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* ADMIN-ONLY ACTION TABS */}
        {isAdmin && (
          <div className="flex items-center gap-1.5 border-b border-slate-200 py-2.5 mt-4 shrink-0 overflow-x-auto">
            <button
              type="button"
              onClick={() => setActionTab('decrypt')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition shrink-0 cursor-pointer ${
                actionTab === 'decrypt'
                  ? 'bg-blue-600 text-white shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              Open & Actions
            </button>
            <button
              type="button"
              onClick={() => setActionTab('details')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition shrink-0 cursor-pointer ${
                actionTab === 'details'
                  ? 'bg-blue-600 text-white shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              <Key className="w-3.5 h-3.5" />
              {isLink ? 'Link Specs' : 'Technical Specs'}
            </button>
            <button
              type="button"
              onClick={() => setActionTab('delete')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition shrink-0 cursor-pointer ${
                actionTab === 'delete'
                  ? 'bg-rose-600 text-white shadow-2xs'
                  : 'text-slate-600 hover:text-rose-600 hover:bg-rose-50'
              }`}
            >
              <Trash2 className="w-3.5 h-3.5" />
              Delete
            </button>
          </div>
        )}

        {/* Modal Body (No raw file contents rendered on this screen) */}
        <div className="space-y-4 pt-4">
          {/* 1. ADMIN-ONLY TECHNICAL DETAILS TAB */}
          {isAdmin && actionTab === 'details' && (
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-2 text-xs font-mono">
              <div className="flex justify-between py-1 border-b border-slate-200/80">
                <span className="text-slate-500">Cipher Engine:</span>
                <span className="text-blue-600 font-bold">AES-256-CBC</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-200/80">
                <span className="text-slate-500">Format / MIME:</span>
                <span className="text-slate-800 font-bold truncate max-w-[200px]">
                  {file.mime_type || file.file_extension}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-200/80">
                <span className="text-slate-500">Key Derivation:</span>
                <span className="text-slate-800">PBKDF2 SHA-256</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-200/80">
                <span className="text-slate-500">Batch Storage ID:</span>
                <span className="text-slate-800">{file.batch_id}</span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-slate-500">48-Hour Purge Timestamp:</span>
                <span className="text-rose-600 font-semibold">
                  {new Date(file.expires_at).toLocaleString()}
                </span>
              </div>
            </div>
          )}

          {/* 2. OPEN / UNLOCK TAB (Redesigned — Never displays inline file contents) */}
          {actionTab === 'decrypt' && (
            <div className="space-y-3">
              {!unlockedPin ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleUnlockAndOpenDirectly(inputPin.trim(), true);
                  }}
                  className="space-y-3.5 bg-slate-50/90 border border-slate-200/90 rounded-2xl p-4"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center shrink-0">
                      <ProtectedShieldLockIcon className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="text-xs font-extrabold text-slate-900">
                        6-Character Protection PIN Required
                      </h4>
                      <p className="text-[11px] text-slate-500">
                        Enter the 6-character protection PIN to unlock and open directly.
                      </p>
                    </div>
                  </div>

                  <input
                    type="password"
                    autoFocus
                    required
                    placeholder="Enter 6-character protection PIN"
                    value={inputPin}
                    onChange={(e) => setInputPin(e.target.value)}
                    className="w-full bg-white border border-slate-300 rounded-xl px-4 py-2.5 text-sm font-mono text-slate-900 placeholder-slate-400 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-500/20"
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="submit"
                      disabled={isProcessing || !inputPin.trim()}
                      className="bg-[#0e3ec7] hover:bg-blue-700 disabled:opacity-50 text-white font-bold text-xs py-2.5 px-4 rounded-xl transition flex items-center justify-center gap-2 cursor-pointer shadow-xs"
                    >
                      {isProcessing ? (
                        <>
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                          <span>Opening...</span>
                        </>
                      ) : (
                        <>
                          <ExternalLink className="w-4 h-4" />
                          <span>Unlock & Open Directly</span>
                        </>
                      )}
                    </button>

                    {!isLink && (
                      <button
                        type="button"
                        disabled={isProcessing || !inputPin.trim()}
                        onClick={() => handleDownload(inputPin.trim(), true)}
                        className="bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white font-bold text-xs py-2.5 px-4 rounded-xl transition flex items-center justify-center gap-2 cursor-pointer shadow-xs"
                      >
                        <Download className="w-4 h-4" />
                        <span>Unlock & Download</span>
                      </button>
                    )}
                  </div>
                </form>
              ) : (
                <div className="space-y-3.5">
                  {/* In-App Preview Viewer */}
                  {previewData?.is_image && previewData.image_url && (
                    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-2 flex items-center justify-center">
                      <img
                        src={previewData.image_url}
                        alt={fixMojibake(file.original_name)}
                        className="max-h-[380px] w-auto object-contain rounded-xl"
                      />
                    </div>
                  )}

                  {previewData?.is_pdf && previewData.pdf_url && (
                    <iframe
                      title={fixMojibake(file.original_name)}
                      src={previewData.pdf_url}
                      className="w-full h-[380px] rounded-2xl border border-slate-200 bg-slate-50"
                    />
                  )}

                  {previewData?.is_video && previewData.media_url && (
                    <div className="rounded-2xl border border-slate-200 bg-black p-1.5 flex items-center justify-center overflow-hidden shadow-xs">
                      <video
                        key={previewData.media_url}
                        src={previewData.media_url}
                        controls
                        playsInline
                        preload="auto"
                        className="w-full max-h-[380px] rounded-xl bg-black"
                      >
                        Your browser does not support inbuilt video playback.
                      </video>
                    </div>
                  )}

                  {previewData?.is_audio && previewData.media_url && (
                    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-2.5 shadow-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-slate-800 truncate">
                          {fixMojibake(file.original_name)}
                        </span>
                        <span className="text-[10px] font-mono font-bold text-slate-500 uppercase shrink-0">
                          {file.file_size_formatted}
                        </span>
                      </div>
                      <audio
                        key={previewData.media_url}
                        src={previewData.media_url}
                        controls
                        preload="auto"
                        className="w-full"
                      >
                        Your browser does not support inbuilt audio playback.
                      </audio>
                    </div>
                  )}

                  {previewData?.preview_text && !(previewData?.is_pdf && previewData?.pdf_url) && (
                    <pre className="w-full max-h-[360px] overflow-auto bg-slate-50 border border-slate-200 rounded-2xl p-4 text-xs text-slate-800 whitespace-pre-wrap font-mono leading-relaxed">
                      {previewData.preview_text}
                    </pre>
                  )}

                  {!previewData && !isLink && (
                    <div className="bg-emerald-50/70 border border-emerald-200/90 rounded-2xl p-4 flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                        <ShieldCheck className="w-5 h-5" />
                      </div>
                      <div>
                        <h4 className="text-xs font-extrabold text-slate-900">
                          Ready for Access ({formatRetentionBadge(file)})
                        </h4>
                        <p className="text-[11px] text-slate-600 mt-0.5 leading-snug">
                          Open in a dedicated browser tab or download the decrypted file below.
                        </p>
                      </div>
                    </div>
                  )}

                  {isLink && file.link_description && (
                    <div className="p-3 bg-blue-50/60 border border-blue-100 rounded-xl text-xs text-slate-700">
                      {file.link_description}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {isLink ? (
                      <a
                        href={
                          unlockedLinkUrl && isSafeHttpUrl(unlockedLinkUrl)
                            ? unlockedLinkUrl
                            : file.link_url && isSafeHttpUrl(file.link_url)
                            ? file.link_url
                            : '#'
                        }
                        target="_blank"
                        rel="noopener noreferrer"
                        className="sm:col-span-2 bg-[#0e3ec7] hover:bg-blue-700 text-white font-bold text-xs py-3 px-4 rounded-xl transition flex items-center justify-center gap-2 cursor-pointer shadow-xs"
                      >
                        <ExternalLink className="w-4 h-4" />
                        <span>Open Website Directly</span>
                      </a>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => openFileDirectly(file, unlockedPin)}
                          className="bg-[#0e3ec7] hover:bg-blue-700 text-white font-bold text-xs py-3 px-4 rounded-xl transition flex items-center justify-center gap-2 cursor-pointer shadow-xs"
                        >
                          <ExternalLink className="w-4 h-4" />
                          <span>Open in New Tab</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDownload(unlockedPin, false)}
                          disabled={isProcessing}
                          className="bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs py-3 px-4 rounded-xl transition flex items-center justify-center gap-2 cursor-pointer shadow-xs"
                        >
                          <Download className="w-4 h-4" />
                          <span>Download File</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 3. DOWNLOAD TAB */}
          {actionTab === 'download' && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleDownload(undefined, true);
              }}
              className="space-y-4 bg-slate-50 border border-slate-200 rounded-2xl p-4"
            >
              {!file.is_passwordless && (
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                    <ProtectedShieldLockIcon className="w-3.5 h-3.5 text-rose-600" />
                    Enter Password / PIN to Download
                  </label>
                  <input
                    type="password"
                    autoFocus
                    required
                    placeholder="Enter 6-character protection PIN"
                    value={inputPin}
                    onChange={(e) => setInputPin(e.target.value)}
                    className="w-full bg-white border border-slate-300 rounded-xl px-4 py-2.5 text-sm font-mono text-slate-900 placeholder-slate-400 focus:outline-none focus:border-blue-500"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={isProcessing || (!file.is_passwordless && !inputPin.trim())}
                className="w-full bg-[#0e3ec7] hover:bg-blue-700 disabled:opacity-50 text-white font-bold text-xs py-2.5 rounded-xl transition shadow-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>{isProcessing ? 'Downloading...' : 'Decrypt & Download File'}</span>
              </button>
            </form>
          )}

          {/* 4. DELETE TAB (Authenticated uploader/admin can delete directly; guests must supply uploader credentials) */}
          {actionTab === 'delete' && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleDelete();
              }}
              className="space-y-4 bg-rose-50/40 border border-rose-200/80 rounded-2xl p-4"
              autoComplete="off"
            >
              {isAdmin || isUploaderOwner ? (
                <p className="text-xs font-semibold text-slate-700 leading-relaxed">
                  Signed in as <strong>{isAdmin ? 'Administrator' : 'Note Uploader'}</strong>. Confirm below to move{' '}
                  <span className="font-bold text-slate-900">{fixMojibake(file.original_name)}</span> to the 48-hour admin recovery bin.
                </p>
              ) : (
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                    <ProtectedShieldLockIcon className="w-3.5 h-3.5 text-rose-600" />
                    <span>Uploader Authorization Required to Delete</span>
                  </label>
                  <p className="text-[11.5px] text-slate-600 leading-snug">
                    Please enter the <strong>uploader&apos;s account password</strong> to remove this study note.
                  </p>
                  <input
                    type="password"
                    name="vault_del_pass_no_cache"
                    autoFocus
                    required
                    autoComplete="new-password"
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    placeholder="Enter uploader password"
                    value={inputPin}
                    onChange={(e) => setInputPin(e.target.value)}
                    className="w-full bg-white border border-slate-300 rounded-xl px-4 py-2.5 text-sm font-mono text-slate-900 placeholder-slate-400 focus:outline-none focus:border-rose-500"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={isProcessing || (!isAdmin && !isUploaderOwner && !inputPin.trim())}
                className="w-full bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white font-bold text-xs py-2.5 rounded-xl transition shadow-xs flex items-center justify-center gap-2 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                <span>{isProcessing ? 'Verifying & Deleting...' : 'Verify & Delete Note'}</span>
              </button>
            </form>
          )}

          {onReportNote && actionTab !== 'delete' && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onReportNote(file);
                }}
                className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-500 hover:text-rose-600 transition cursor-pointer"
              >
                <Flag className="w-3 h-3" />
                <span>Report issue with this note</span>
              </button>
            </div>
          )}

          {/* Status Feedback Alerts */}
          {errorMessage && (
            <div className="bg-rose-50 text-rose-800 border border-rose-200 p-3 rounded-xl text-xs font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
              <span>{errorMessage}</span>
            </div>
          )}

          {successMessage && (
            <div className="bg-emerald-50 text-emerald-800 border border-emerald-200 p-3 rounded-xl text-xs font-semibold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
              <span>{successMessage}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
