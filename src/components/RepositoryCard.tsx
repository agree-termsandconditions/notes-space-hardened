import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  VaultFile,
  DEFAULT_DEPARTMENTS,
  DepartmentConfig,
  shortenTag,
  fixMojibake,
  SiteTheme,
} from '../types';
import {
  ColorTheme,
  getFileColorTheme,
  filterVaultFiles,
  extractTagFacets,
  formatRetentionBadge,
  isRestrictedAdultQuery,
  getDisplayNoteTitle,
  getNoteTitleFontInfo,
} from '../utils/noteUtils';
import { apiFetch } from '../utils/apiFetch';
import { sanitizeSvgMarkup, sanitizeCssColorValue } from '../utils/svgSanitizer';
import { EditNoteMetaModal } from './EditNoteMetaModal';
import { ReportNoteModal } from './ReportNoteModal';
import { EmptyBoardHero } from './EmptyBoardHero';
import {
  Clock,
  Search,
  LayoutGrid,
  List,
  X,
  FileText,
  FileSpreadsheet,
  Presentation,
  FileCode,
  Image as ImageIcon,
  FolderOpen,
  ShieldCheck,
  Globe,
  FileBadge,
  Tag,
  ChevronDown,
  ShieldAlert,
  FilePlus,
  Plus,
  SearchX,
  MoreVertical,
  ExternalLink,
  Copy,
  Download,
  Info,
  Trash2,
  Flag,
  Pencil,
  User,
} from 'lucide-react';

interface RepositoryCardProps {
  files: VaultFile[];
  onSelectFile: (file: VaultFile, action: 'decrypt' | 'download' | 'details' | 'delete') => void;
  onRefresh: () => void;
  onOpenUpload?: () => void;
  onUpdateFileMeta?: (fileId: number, tags: string[], customColor?: string) => Promise<void> | void;
  isAdmin?: boolean;
  isLoggedIn?: boolean;
  isSuperuser?: boolean;
  currentEmpId?: string;
  currentUser?: string;
  departments?: DepartmentConfig[];
  activeTheme?: SiteTheme | null;
}

const LEGACY_TOPIC_TAGS = new Set(['revision', 'homework', 'anatomy', 'formula', 'lab', 'exam']);

const getAcademicTagsOnly = (file: VaultFile): string[] => {
  const raw = Array.isArray(file.tags) ? file.tags : [];
  const filtered = raw
    .map((t) => shortenTag(String(t || '').trim()))
    .filter((t) => t && !LEGACY_TOPIC_TAGS.has(t.toLowerCase()));
  if (filtered.length > 0) {
    return filtered.slice(0, 3);
  }
  return [shortenTag((file.department || 'Sci').replace(/\s+/g, ''))];
};

const WASHI_PALETTE = ['#F07A64', '#9FDFC4', '#99C5F6', '#F9ED9C', '#DDD6FE', '#F5D4E7'];

function getComplementaryTapeColor(cardHex: string, index: number): string {
  const normalized = (cardHex || '').toUpperCase();
  const candidates = WASHI_PALETTE.filter((c) => c.toUpperCase() !== normalized);
  return candidates[index % candidates.length] || '#F07A64';
}

type WashiVariant = 'stripes' | 'checks' | 'stars' | 'kraft' | 'grid';

interface StickedTapeProps {
  isEven?: boolean;
  variant?: WashiVariant;
  accentColor?: string;
}

// Straight serrated-edge semi-translucent patterned washi tape strip
const StickedTape: React.FC<StickedTapeProps> = ({
  variant = 'stripes',
  accentColor = '#F07A64',
}) => {
  const uid = React.useId().replace(/:/g, '');
  const patId = `washi-${variant}-${uid}`;
  const baseFill = variant === 'kraft' ? '#C9A87C' : variant === 'grid' ? '#FFFDF8' : accentColor;

  return (
    <div
      aria-hidden="true"
      className="sticked-tape absolute -top-[7.5px] min-[1025px]:-top-2.5 inset-x-0 mx-auto w-[38px] h-[17.5px] min-[1025px]:w-[52px] min-[1025px]:h-[22px] rotate-0 z-20 pointer-events-none select-none flex items-center justify-center"
    >
      <svg
        viewBox="0 0 52 22"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full block pointer-events-none select-none"
        style={{
          filter: 'drop-shadow(0 1.5px 2.5px rgba(17, 18, 18, 0.14))',
        }}
      >
        <defs>
          <pattern id={patId} width="8" height="8" patternUnits="userSpaceOnUse">
            <rect width="8" height="8" fill={baseFill} fillOpacity="0.72" />
            {variant === 'stripes' && (
              <path d="M-2,8 L8,-2 M0,10 L10,0" stroke="#ffffff" strokeOpacity="0.55" strokeWidth="2.2" />
            )}
            {variant === 'checks' && (
              <>
                <rect x="0" y="0" width="4" height="4" fill="#ffffff" fillOpacity="0.38" />
                <rect x="4" y="4" width="4" height="4" fill="#ffffff" fillOpacity="0.38" />
              </>
            )}
            {variant === 'stars' && (
              <circle cx="4" cy="4" r="1.2" fill="#ffffff" fillOpacity="0.8" />
            )}
            {variant === 'kraft' && (
              <path d="M0,3 L8,2 M0,6 L8,7" stroke="#78512A" strokeOpacity="0.22" strokeWidth="0.9" />
            )}
            {variant === 'grid' && (
              <path d="M8,0 L0,0 0,8" stroke="#64748B" strokeOpacity="0.28" strokeWidth="0.9" fill="none" />
            )}
          </pattern>
        </defs>
        <polygon
          points="2,1 50,1 52,3.5 50,6 52,8.5 50,11 52,13.5 50,16 52,18.5 50,21 2,21 0,18.5 2,16 0,13.5 2,11 0,8.5 2,6 0,3.5"
          fill={`url(#${patId})`}
          stroke="rgba(17, 18, 18, 0.12)"
          strokeWidth="0.7"
        />
      </svg>
    </div>
  );
};

// Padlock Icon with Keyhole Dot for Protected Badge (matches user reference image)
export const ProtectedShieldLockIcon: React.FC<{ className?: string }> = ({
  className = 'w-3.5 h-3.5 shrink-0',
}) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.3"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <rect x="5" y="11" width="14" height="10" rx="2" />
    <path d="M8 11V7a4 4 0 0 1 8 0v4" />
    <circle cx="12" cy="16" r="1.2" fill="currentColor" stroke="none" />
  </svg>
);

// Horizontal Key Icon for Public Badge (matches user reference image)
export const PublicGlobeCheckIcon: React.FC<{ className?: string }> = ({
  className = 'w-3.5 h-3.5 shrink-0',
}) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.3"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <circle cx="7.5" cy="12" r="4" />
    <path d="M11.5 12H21" />
    <path d="M18.5 12v3" />
    <path d="M15.5 12v2.5" />
  </svg>
);

// Crisp, High-Craft File Type Icon Component
const FileTypeCustomIcon: React.FC<{
  iconKey: ColorTheme['iconKey'];
  className?: string;
}> = ({ iconKey, className = 'w-3.5 h-3.5 shrink-0' }) => {
  switch (iconKey) {
    case 'doc':
      return <FileText className={`${className} text-blue-900 stroke-[2.3]`} />;
    case 'xls':
      return <FileSpreadsheet className={`${className} text-emerald-900 stroke-[2.3]`} />;
    case 'ppt':
      return <Presentation className={`${className} text-orange-900 stroke-[2.3]`} />;
    case 'pdf':
      return <FileBadge className={`${className} text-rose-900 stroke-[2.3]`} />;
    case 'txt':
      return <FileCode className={`${className} text-amber-900 stroke-[2.3]`} />;
    case 'png':
      return <ImageIcon className={`${className} text-fuchsia-900 stroke-[2.3]`} />;
    case 'jpg':
      return <ImageIcon className={`${className} text-amber-900 stroke-[2.3]`} />;
    case 'jpeg':
      return <ImageIcon className={`${className} text-purple-900 stroke-[2.3]`} />;
    case 'dir':
      return <FolderOpen className={`${className} text-cyan-900 stroke-[2.3]`} />;
    case 'enc':
      return <ShieldCheck className={`${className} text-slate-800 stroke-[2.3]`} />;
    case 'link':
      return <Globe className={`${className} text-cyan-900 stroke-[2.3]`} />;
  }
};

// Safe external link opener without window.open
export const openExternalUrlSafely = (url: string) => {
  const a = document.createElement('a');
  a.href = url;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
};

// Directly triggers a browser download using a temporary blob URL
export const triggerMaskedFileDownload = async (
  fileId: number,
  pin: string = 'PWDLESS_PUBLIC',
  filename?: string
) => {
  try {
    const res = await apiFetch(`/api/preview/${fileId}?pin=${encodeURIComponent(pin)}&download=1`);
    if (res.ok) {
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      if (filename) a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 10000);
    }
  } catch (err) {
    console.error('Error downloading file:', err);
  }
};

// Opens a file preview cleanly in a new browser tab using an object URL (never auto-downloads on failure)
export const openMaskedFileInBrowser = async (
  fileId: number,
  pin: string = 'PWDLESS_PUBLIC'
): Promise<boolean> => {
  try {
    const res = await apiFetch(`/api/preview/${fileId}?pin=${encodeURIComponent(pin)}`);
    if (!res.ok) return false;
    const blob = await res.blob();
    const blobUrl = URL.createObjectURL(blob);
    const opened = window.open(blobUrl, '_blank', 'noopener,noreferrer');
    setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
    return Boolean(opened);
  } catch (err) {
    console.error('Error opening file preview:', err);
    return false;
  }
};

// Directly opens a file or link in a new browser tab
export const openFileDirectly = (
  file: VaultFile,
  pin: string = 'PWDLESS_PUBLIC'
) => {
  if (file.is_link && file.link_url) {
    openExternalUrlSafely(file.link_url);
    return;
  }
  void openMaskedFileInBrowser(file.id, pin);
};

// Highlights real-time search query matches inside filenames or tags
const HighlightedText: React.FC<{ text: string; query: string }> = ({ text, query }) => {
  const displayText = fixMojibake(text);
  const cleanQ = query.trim().replace(/^#/, '');
  if (!cleanQ) return <>{displayText}</>;

  const tokens = cleanQ
    .split(/[\s,]+/)
    .map((t) => t.replace(/^#/, '').trim())
    .filter((t) => t.length >= 1)
    .sort((a, b) => b.length - a.length);

  if (tokens.length === 0) return <>{displayText}</>;

  const escapedTokens = tokens.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const regex = new RegExp(`(${escapedTokens.join('|')})`, 'gi');
  const parts = displayText.split(regex);

  return (
    <>
      {parts.map((part, i) =>
        tokens.some((t) => t.toLowerCase() === part.toLowerCase()) ? (
          <mark
            key={i}
            className="bg-yellow-300/95 text-slate-950 rounded-xs px-0.5 font-extrabold"
          >
            {part}
          </mark>
        ) : (
          <React.Fragment key={i}>{part}</React.Fragment>
        )
      )}
    </>
  );
};

export const RepositoryCard: React.FC<RepositoryCardProps> = ({
  files,
  onSelectFile,
  onRefresh,
  onOpenUpload,
  isAdmin = false,
  isLoggedIn = false,
  isSuperuser = false,
  currentEmpId = '',
  currentUser = 'Guest',
  departments: propDepartments,
  activeTheme = null,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [selectedTag, setSelectedTag] = useState<string>('All');
  const [selectedGrade, setSelectedGrade] = useState<string>('All');
  const [onlyMyNotes, setOnlyMyNotes] = useState<boolean>(false);
  const [accessFilter, setAccessFilter] = useState<'all' | 'public' | 'protected'>('all');
  const [isAccessDropdownOpen, setIsAccessDropdownOpen] = useState(false);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [activeMenuId, setActiveMenuId] = useState<number | null>(null);
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [editingFile, setEditingFile] = useState<VaultFile | null>(null);
  const [reportingFile, setReportingFile] = useState<VaultFile | null>(null);
  const [departments, setDepartments] = useState<DepartmentConfig[]>(propDepartments || DEFAULT_DEPARTMENTS);

  useEffect(() => {
    if (propDepartments && propDepartments.length > 0) {
      setDepartments(propDepartments);
    }
  }, [propDepartments]);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const desktopSearchInputRef = useRef<HTMLInputElement>(null);
  const accessDropdownRef = useRef<HTMLDivElement>(null);

  // Close access filter dropdown on outside click or escape key
  useEffect(() => {
    if (!isAccessDropdownOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (
        accessDropdownRef.current &&
        !accessDropdownRef.current.contains(e.target as Node)
      ) {
        setIsAccessDropdownOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsAccessDropdownOpen(false);
      }
    };
    window.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isAccessDropdownOpen]);

  useEffect(() => {
    if (isSearchOpen) {
      setTimeout(() => searchInputRef.current?.focus(), 50);
    }
  }, [isSearchOpen]);

  useEffect(() => {
    const handleOutsideClick = () => setActiveMenuId(null);
    const handleEscMenu = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveMenuId(null);
    };
    window.addEventListener('click', handleOutsideClick);
    window.addEventListener('keydown', handleEscMenu);
    return () => {
      window.removeEventListener('click', handleOutsideClick);
      window.removeEventListener('keydown', handleEscMenu);
    };
  }, []);

  // Keyboard shortcut "/" or Ctrl+K to focus real-time filter input
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInputFocused =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if (!isInputFocused && e.key === '/') {
        e.preventDefault();
        if (window.innerWidth > 1024) {
          desktopSearchInputRef.current?.focus();
        } else {
          setIsSearchOpen(true);
          setTimeout(() => searchInputRef.current?.focus(), 50);
        }
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (window.innerWidth > 1024) {
          desktopSearchInputRef.current?.focus();
        } else {
          setIsSearchOpen(true);
          setTimeout(() => searchInputRef.current?.focus(), 50);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    apiFetch('/api/departments')
      .then((r) => r.json())
      .then((d) => {
        if (d.success && Array.isArray(d.departments)) {
          setDepartments(d.departments);
        }
      })
      .catch(() => {});
  }, [files]);

  const handleCopyLink = (e: React.MouseEvent, file: VaultFile) => {
    e.stopPropagation();
    if (file.link_url) {
      navigator.clipboard.writeText(file.link_url);
      setCopiedId(file.id);
      setTimeout(() => setCopiedId(null), 2000);
    }
  };

  // Exclude shared directories for now
  const nonDirectoryFiles = useMemo(
    () =>
      files.filter(
        (f) => !f.is_directory && String(f.file_extension || '').toUpperCase() !== 'DIR'
      ),
    [files]
  );

  // Facet counts for departments
  const facets = useMemo(
    () => extractTagFacets(nonDirectoryFiles, departments),
    [nonDirectoryFiles, departments]
  );

  const isSearchRestricted = isRestrictedAdultQuery(searchTerm);

  const availableGrades = useMemo(() => {
    const gradeSet = new Set<string>();
    nonDirectoryFiles.forEach((f) => {
      (f.tags || []).forEach((t) => {
        const up = String(t || '').trim().toUpperCase();
        if (/^(?:[1-9]|1[0-2]|PF|BF|AF)$/.test(up)) {
          gradeSet.add(up);
        }
      });
    });
    const order = ['PF', 'BF', 'AF', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'];
    return Array.from(gradeSet).sort((a, b) => order.indexOf(a) - order.indexOf(b));
  }, [nonDirectoryFiles]);

  const filteredFiles = useMemo(() => {
    let list = filterVaultFiles(nonDirectoryFiles, {
      searchTerm,
      selectedTag,
      selectedColorHex: 'All',
      accessFilter,
      departments,
    });
    if (selectedGrade !== 'All') {
      const gLower = selectedGrade.toLowerCase();
      list = list.filter((f) => (f.tags || []).some((t) => String(t).trim().toLowerCase() === gLower));
    }
    if (onlyMyNotes && isLoggedIn) {
      const empLow = currentEmpId.toLowerCase();
      const usrLow = currentUser.toLowerCase();
      list = list.filter(
        (f) =>
          (empLow && String(f.uploaded_by_emp_id || '').toLowerCase() === empLow) ||
          (usrLow && String(f.uploader_name || '').toLowerCase() === usrLow)
      );
    }
    return list;
  }, [nonDirectoryFiles, searchTerm, selectedTag, selectedGrade, onlyMyNotes, isLoggedIn, currentEmpId, currentUser, accessFilter, departments]);

  const isFiltering =
    searchTerm.trim().length > 0 ||
    selectedTag !== 'All' ||
    selectedGrade !== 'All' ||
    onlyMyNotes ||
    accessFilter !== 'all';

  const resetAllFilters = () => {
    setSearchTerm('');
    setSelectedTag('All');
    setSelectedGrade('All');
    setOnlyMyNotes(false);
    setAccessFilter('all');
  };

  const handleTagChipClick = (e: React.MouseEvent, tagValue: string) => {
    e.stopPropagation();
    const shortVal = shortenTag(tagValue);
    if (
      selectedTag.toLowerCase() === tagValue.toLowerCase() ||
      selectedTag.toLowerCase() === shortVal.toLowerCase()
    ) {
      setSelectedTag('All');
    } else {
      setSelectedTag(shortVal);
    }
  };

  return (
    <div className="max-w-[1440px] mx-auto w-full flex-1 flex flex-col min-h-0 font-sans">
      {/* ================= NOTES SPACE COMPACT FILTER BAR ================= */}
      <section
        aria-label="Notes Space Single-Row Filter Bar"
        className="notes-filter-bar w-full bg-white/95 backdrop-blur-md rounded-2xl border border-blue-200/60 shadow-[0_4px_24px_-2px_rgba(59,130,246,0.18),0_2px_8px_-1px_rgba(15,23,42,0.05)] px-2.5 sm:px-3 py-1 min-[1025px]:py-1.5 mb-1.5 min-[1025px]:mb-2.5 flex items-center justify-between gap-1.5 sm:gap-2 transition-all relative z-30"
      >
        {/* Left Section: Tag Icon + Horizontally Scrollable Subject/Grade/Owner Pills with subtle edge cue */}
        <div className="relative flex-1 min-w-0 flex items-center">
          <div className="flex items-center gap-1 sm:gap-1.5 overflow-x-auto no-scrollbar shrink min-w-0 pr-5 py-0.5 scroll-smooth">
            <Tag className="w-3 h-3 text-slate-400 shrink-0 ml-0.5 mr-0.5" />

            {/* All Subjects Tag Pill */}
            <button
              type="button"
              onClick={() => setSelectedTag('All')}
              className={`filter-tag-pill h-5.5 min-[1025px]:h-6 px-2.5 rounded-full text-[9px] sm:text-[9.5px] min-[1025px]:text-[10px] font-bold transition-all shrink-0 cursor-pointer inline-flex items-center ${
                selectedTag === 'All'
                  ? 'bg-slate-900 text-white shadow-2xs font-extrabold'
                  : 'bg-slate-100 hover:bg-slate-200/80 text-slate-700'
              }`}
            >
              All
            </button>

            {isLoggedIn && (
              <button
                type="button"
                onClick={() => setOnlyMyNotes((prev) => !prev)}
                className={`filter-tag-pill h-5.5 min-[1025px]:h-6 px-2 sm:px-2.5 rounded-full text-[9px] sm:text-[9.5px] min-[1025px]:text-[10px] font-bold transition-all shrink-0 cursor-pointer inline-flex items-center gap-1 ${
                  onlyMyNotes
                    ? 'bg-indigo-600 text-white shadow-2xs'
                    : 'bg-indigo-50/80 hover:bg-indigo-100 text-indigo-800 border border-indigo-200/70'
                }`}
              >
                <User className="w-2.5 h-2.5 shrink-0" />
                <span>My Notes</span>
              </button>
            )}

            {availableGrades.length > 0 && (
              <select
                aria-label="Filter by Grade"
                value={selectedGrade}
                onChange={(e) => setSelectedGrade(e.target.value)}
                className={`h-5.5 min-[1025px]:h-6 px-2 rounded-full text-[9px] sm:text-[9.5px] min-[1025px]:text-[10px] font-bold border transition-all shrink-0 cursor-pointer outline-none ${
                  selectedGrade !== 'All'
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'bg-slate-100/90 text-slate-700 border-slate-200/80 hover:bg-slate-200/70'
                }`}
              >
                <option value="All">All Grades</option>
                {availableGrades.map((g) => (
                  <option key={g} value={g} className="bg-white text-slate-900">
                    Grade {g}
                  </option>
                ))}
              </select>
            )}

            {/* Department / Subject Tags */}
            {departments.map((dept) => {
              const shortTag = shortenTag(dept.name);
              const count = facets.departmentCounts[shortTag] || 0;
              const isActive =
                selectedTag.toLowerCase() === dept.name.toLowerCase() ||
                selectedTag.toLowerCase() === shortTag.toLowerCase();
              return (
                <button
                  key={dept.id}
                  type="button"
                  onClick={() => setSelectedTag(isActive ? 'All' : shortTag)}
                  className={`filter-tag-pill h-5.5 min-[1025px]:h-6 px-2 sm:px-2.5 rounded-full text-[9px] sm:text-[9.5px] min-[1025px]:text-[10px] font-semibold transition-all shrink-0 cursor-pointer inline-flex items-center gap-1 ${
                    isActive
                      ? 'bg-slate-900 text-white font-extrabold shadow-2xs'
                      : 'bg-slate-100/90 hover:bg-slate-200/80 text-slate-700'
                  }`}
                  aria-label={`${dept.name} filter`}
                >
                  <span>#{shortTag}</span>
                  {count > 0 && (
                    <span
                      className={`text-[8.5px] px-1 py-0 rounded-full font-mono font-bold tabular-nums ${
                        isActive ? 'bg-white/20 text-white' : 'bg-white text-slate-600'
                      }`}
                    >
                      {count}
                    </span>
                  )}
                </button>
              );
            })}

            {/* Reset Button when filters are active */}
            {isFiltering && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="filter-tag-pill h-5.5 min-[1025px]:h-6 text-[8.5px] sm:text-[9px] font-bold text-rose-700 hover:text-rose-800 bg-rose-50 hover:bg-rose-100 border border-rose-200 px-2 rounded-full inline-flex items-center gap-0.5 transition-all cursor-pointer shrink-0 ml-1"
                aria-label="Clear all active search and tag filters"
              >
                <X className="w-2.5 h-2.5" />
                <span>Reset</span>
              </button>
            )}
          </div>
          {/* Right scroll cue fade on mobile/tablet horizontal pill bar */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute right-0 top-0 bottom-0 w-5 bg-gradient-to-l from-white/95 to-transparent"
          />
        </div>

        {/* Right Section: Responsive Search + Access Level Filter + Grid/List View Switcher */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0 ml-auto pl-1">
          {/* ================= SEARCH BAR ================= */}
          {/* Screens <= 1024x768 (Mobile, Tablets, 972x654, 1024x768): Compact Search Icon Button (Expands inline) */}
          <div className="min-[1025px]:hidden flex items-center">
            {isSearchOpen || searchTerm.trim().length > 0 ? (
              <div className="relative flex items-center w-36 sm:w-44 transition-all duration-200 animate-in fade-in zoom-in-95 shrink-0">
                <Search className="w-3 h-3 text-slate-400 absolute left-2 pointer-events-none shrink-0" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search notes (/)..."
                  aria-label="Filter repository notes in real time"
                  className="filter-action-btn-dropdown h-5.5 min-[1025px]:h-6.5 w-full pl-6 pr-5 bg-slate-50/90 focus:bg-white border border-blue-500 ring-1 ring-blue-500/20 rounded-full text-[10.5px] min-[1025px]:text-[11px] font-semibold text-slate-900 placeholder:text-slate-400 outline-none transition-all"
                />
                <button
                  type="button"
                  onClick={() => {
                    setSearchTerm('');
                    setIsSearchOpen(false);
                  }}
                  className="absolute right-1.5 text-slate-400 hover:text-slate-700 flex items-center justify-center p-0.5 cursor-pointer"
                  aria-label="Clear and close search"
                >
                  <X className="w-2.5 h-2.5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setIsSearchOpen(true);
                  setTimeout(() => searchInputRef.current?.focus(), 50);
                }}
                className="filter-action-btn h-5.5 w-5.5 min-[1025px]:h-6.5 min-[1025px]:w-6.5 rounded-full border border-slate-200/80 bg-slate-100/90 hover:bg-slate-200/80 text-slate-600 hover:text-slate-900 flex items-center justify-center cursor-pointer transition-all shrink-0 active:scale-95"
                aria-label="Search notes"
              >
                <Search className="w-3 h-3" />
              </button>
            )}
          </div>

          {/* Screens > 1024x768 (Laptops & Desktops 1280x800, 1440x900, etc.): Permanent Expanded Search Bar */}
          <div className="hidden min-[1025px]:flex relative items-center w-36 sm:w-44 lg:w-52 shrink-0">
            <Search className="w-3 h-3 text-slate-400 absolute left-2.5 pointer-events-none shrink-0" />
            <input
              ref={desktopSearchInputRef}
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search... (/)"
              aria-label="Filter repository notes in real time"
              className="h-6.5 w-full pl-7 pr-6 bg-slate-50/90 focus:bg-white border border-slate-200/80 focus:border-blue-500 focus:ring-1 focus:ring-blue-500/20 rounded-full text-xs font-semibold text-slate-900 placeholder:text-slate-400 placeholder:text-[10.5px] placeholder:font-normal outline-none transition-all"
            />
            {searchTerm ? (
              <button
                type="button"
                onClick={() => {
                  setSearchTerm('');
                  desktopSearchInputRef.current?.focus();
                }}
                className="absolute right-2 text-slate-400 hover:text-slate-700 flex items-center justify-center cursor-pointer"
                aria-label="Clear search"
              >
                <X className="w-3 h-3" />
              </button>
            ) : null}
          </div>

          {/* ================= ACCESS LEVEL FILTER ================= */}
          {/* Screens <= 1024x768 (Mobile, Tablets, 972x654, 1024x768): Compact Dropdown Filter */}
          <div className="relative shrink-0 min-[1025px]:hidden" ref={accessDropdownRef}>
            <button
              type="button"
              onClick={() => setIsAccessDropdownOpen((prev) => !prev)}
              aria-haspopup="listbox"
              aria-expanded={isAccessDropdownOpen}
              className={`filter-action-btn-dropdown h-5.5 min-[1025px]:h-6.5 px-2 bg-slate-100/90 hover:bg-slate-200/80 active:scale-95 border rounded-lg text-[8.5px] sm:text-[9px] font-bold inline-flex items-center gap-1 cursor-pointer transition-all ${
                isAccessDropdownOpen
                  ? 'bg-white border-blue-400 shadow-2xs text-slate-900 ring-1 ring-blue-400/20'
                  : accessFilter === 'public'
                  ? 'border-emerald-300 bg-emerald-50/70 text-emerald-800'
                  : accessFilter === 'protected'
                  ? 'border-rose-300 bg-rose-50/70 text-rose-800'
                  : 'border-slate-200/80 text-slate-700'
              }`}
              aria-label="Filter notes by access level"
            >
              {accessFilter === 'all' && (
                <span>All ({nonDirectoryFiles.length})</span>
              )}
              {accessFilter === 'public' && (
                <span className="inline-flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                  <span>Public ({facets.publicCount})</span>
                </span>
              )}
              {accessFilter === 'protected' && (
                <span className="inline-flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-rose-500 shrink-0" />
                  <span>PIN ({facets.protectedCount})</span>
                </span>
              )}
              <ChevronDown
                className={`w-3 h-3 text-slate-400 transition-transform duration-150 shrink-0 ${
                  isAccessDropdownOpen ? 'rotate-180 text-slate-700' : ''
                }`}
              />
            </button>

            {/* Floating Dropdown Popover */}
            {isAccessDropdownOpen && (
              <div
                role="listbox"
                aria-label="Access Level Options"
                className="absolute right-0 top-full mt-1.5 w-38 bg-white/95 backdrop-blur-md rounded-xl border border-slate-200/90 shadow-[0_10px_25px_-5px_rgba(15,23,42,0.18),0_4px_10px_-2px_rgba(15,23,42,0.08)] p-1 z-50 flex flex-col gap-0.5 animate-in fade-in zoom-in-95 duration-100"
              >
                <button
                  type="button"
                  role="option"
                  aria-selected={accessFilter === 'all'}
                  onClick={() => {
                    setAccessFilter('all');
                    setIsAccessDropdownOpen(false);
                  }}
                  className={`w-full px-2.5 py-1.5 rounded-lg text-[10px] font-semibold text-left flex items-center justify-between cursor-pointer transition-colors ${
                    accessFilter === 'all'
                      ? 'bg-slate-900 text-white font-extrabold shadow-2xs'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <span>All Notes</span>
                  <span
                    className={`text-[9px] px-1.5 py-0.2 rounded-full tabular-nums font-mono ${
                      accessFilter === 'all'
                        ? 'bg-white/20 text-white'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {nonDirectoryFiles.length}
                  </span>
                </button>

                <button
                  type="button"
                  role="option"
                  aria-selected={accessFilter === 'public'}
                  onClick={() => {
                    setAccessFilter('public');
                    setIsAccessDropdownOpen(false);
                  }}
                  className={`w-full px-2.5 py-1.5 rounded-lg text-[10px] font-semibold text-left flex items-center justify-between cursor-pointer transition-colors ${
                    accessFilter === 'public'
                      ? 'bg-emerald-600 text-white font-extrabold shadow-2xs'
                      : 'text-slate-700 hover:bg-emerald-50 hover:text-emerald-800'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                        accessFilter === 'public' ? 'bg-white' : 'bg-emerald-500'
                      }`}
                    />
                    <span>Public</span>
                  </span>
                  <span
                    className={`text-[9px] px-1.5 py-0.2 rounded-full tabular-nums font-mono ${
                      accessFilter === 'public'
                        ? 'bg-white/20 text-white'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {facets.publicCount}
                  </span>
                </button>

                <button
                  type="button"
                  role="option"
                  aria-selected={accessFilter === 'protected'}
                  onClick={() => {
                    setAccessFilter('protected');
                    setIsAccessDropdownOpen(false);
                  }}
                  className={`w-full px-2.5 py-1.5 rounded-lg text-[10px] font-semibold text-left flex items-center justify-between cursor-pointer transition-colors ${
                    accessFilter === 'protected'
                      ? 'bg-rose-600 text-white font-extrabold shadow-2xs'
                      : 'text-slate-700 hover:bg-rose-50 hover:text-rose-800'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                        accessFilter === 'protected' ? 'bg-white' : 'bg-rose-500'
                      }`}
                    />
                    <span>PIN</span>
                  </span>
                  <span
                    className={`text-[9px] px-1.5 py-0.2 rounded-full tabular-nums font-mono ${
                      accessFilter === 'protected'
                        ? 'bg-white/20 text-white'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {facets.protectedCount}
                  </span>
                </button>
              </div>
            )}
          </div>

          {/* Screens > 1024x768 (Laptops & Desktops 1280x800, 1440x900, etc.): Previous Segmented Pill */}
          <div
            role="group"
            aria-label="Filter by access level"
            className="hidden min-[1025px]:inline-flex h-6.5 p-0.5 bg-slate-100/90 rounded-lg border border-slate-200/80 items-center gap-0.5 text-xs font-bold shrink-0"
          >
            <button
              type="button"
              onClick={() => setAccessFilter('all')}
              className={`px-2 h-full rounded-md text-[8.5px] transition-all cursor-pointer tabular-nums whitespace-nowrap ${
                accessFilter === 'all'
                  ? 'bg-white text-slate-900 shadow-2xs font-extrabold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All ({nonDirectoryFiles.length})
            </button>
            <button
              type="button"
              onClick={() => setAccessFilter(accessFilter === 'public' ? 'all' : 'public')}
              className={`px-2 h-full rounded-md text-[8.5px] transition-all cursor-pointer inline-flex items-center gap-0.5 tabular-nums whitespace-nowrap ${
                accessFilter === 'public'
                  ? 'bg-white text-emerald-700 shadow-2xs font-extrabold'
                  : 'text-slate-600 hover:text-emerald-700'
              }`}
            >
              <span className="w-1 h-1 rounded-full bg-emerald-500 shrink-0" />
              <span>Public ({facets.publicCount})</span>
            </button>
            <button
              type="button"
              onClick={() => setAccessFilter(accessFilter === 'protected' ? 'all' : 'protected')}
              className={`px-2 h-full rounded-md text-[8.5px] transition-all cursor-pointer inline-flex items-center gap-0.5 tabular-nums whitespace-nowrap ${
                accessFilter === 'protected'
                  ? 'bg-white text-rose-700 shadow-2xs font-extrabold'
                  : 'text-slate-600 hover:text-rose-700'
              }`}
            >
              <span className="w-1 h-1 rounded-full bg-rose-500 shrink-0" />
              <span>PIN ({facets.protectedCount})</span>
            </button>
          </div>

          {/* 3. Grid / List View Switcher */}
          <div className="filter-view-switcher h-5.5 min-[1025px]:h-6.5 p-0.5 bg-slate-100/90 rounded-lg border border-slate-200/80 inline-flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`h-4.5 w-4.5 min-[1025px]:h-5.5 min-[1025px]:w-5.5 rounded-md inline-flex items-center justify-center border transition-colors duration-150 cursor-pointer ${
                viewMode === 'grid'
                  ? 'bg-white text-blue-700 border-slate-200/80 shadow-2xs'
                  : 'border-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-200/50'
              }`}
              aria-label="Sticky Note Grid View"
            >
              <LayoutGrid className="w-2.5 h-2.5 min-[1025px]:w-3 min-[1025px]:h-3 stroke-[2.2] shrink-0" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`h-4.5 w-4.5 min-[1025px]:h-5.5 min-[1025px]:w-5.5 rounded-md inline-flex items-center justify-center border transition-colors duration-150 cursor-pointer ${
                viewMode === 'list'
                  ? 'bg-white text-blue-700 border-slate-200/80 shadow-2xs'
                  : 'border-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-200/50'
              }`}
              aria-label="Structured Table List View"
            >
              <List className="w-2.5 h-2.5 min-[1025px]:w-3 min-[1025px]:h-3 stroke-[2.2] shrink-0" />
            </button>
          </div>
        </div>

        {/* Optional Theme Decoration attached to bottom of Filter Bar (lights, flower/leaf garlands) */}
        {activeTheme?.filterBar?.bottomDecorationSvg && (
          <div
            aria-hidden="true"
            className="w-full pointer-events-none select-none overflow-hidden -mt-0.5"
            style={{
              height: activeTheme.filterBar.bottomDecorationHeight
                ? `${Math.min(Math.max(Number(activeTheme.filterBar.bottomDecorationHeight), 12), 96)}px`
                : '28px',
            }}
            dangerouslySetInnerHTML={{
              __html: sanitizeSvgMarkup(activeTheme.filterBar.bottomDecorationSvg),
            }}
          />
        )}
      </section>

      {/* ================= STICKY NOTE PINBOARD GRID ================= */}
      {isSearchRestricted ? (
        <div className="text-center py-14 px-4 bg-rose-50/70 border border-rose-200 rounded-2xl text-xs space-y-2.5 flex flex-col items-center">
          <div className="w-12 h-12 rounded-2xl bg-rose-100 border border-rose-300 flex items-center justify-center text-rose-700">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <p className="text-rose-950 font-extrabold text-sm">
            Campus Student Safety Policy — Restricted Search Blocked
          </p>
          <p className="text-rose-800 max-w-md font-medium">
            Pornography, adult content, and sexually explicit search queries and results are strictly prohibited on this student & faculty repository.
          </p>
          <button
            onClick={() => setSearchTerm('')}
            className="px-4 py-1.5 bg-white border border-rose-300 text-rose-800 rounded-lg font-bold text-xs hover:bg-rose-50 transition cursor-pointer shadow-xs"
          >
            Clear Search
          </button>
        </div>
      ) : filteredFiles.length === 0 && !isFiltering ? (
        <EmptyBoardHero onOpenUpload={onOpenUpload} />
      ) : filteredFiles.length === 0 && isFiltering ? (
        <div className="text-center py-16 text-slate-500 text-xs space-y-3 flex flex-col items-center bg-white/70 rounded-2xl border border-slate-200/80">
          <div className="w-14 h-14 rounded-2xl bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-400">
            <SearchX className="w-7 h-7" />
          </div>
          <p className="text-slate-900 font-bold text-base">No matching study notes found</p>
          <p className="text-slate-500 max-w-md">
            No notes match your active filter criteria. Try clearing the tag filter, or search using a department shortcut like{' '}
            <code className="font-mono bg-slate-100 px-1.5 py-0.5 rounded text-slate-800 font-bold">s,6,a</code>.
          </p>
          <button
            onClick={resetAllFilters}
            className="px-4 py-2 bg-slate-900 text-white rounded-xl font-bold text-xs hover:bg-slate-800 transition cursor-pointer shadow-xs"
          >
            Reset All Filters
          </button>
        </div>
      ) : viewMode === 'grid' ? (
        <main className="notes-grid-layout pt-3 pb-6">
          {/* 1. Pin New Note Card */}
          {onOpenUpload && (
            <div
              onClick={onOpenUpload}
              className="sticky-card pin-new-card !rounded-2xl border-2 border-dashed border-slate-500/70 hover:border-blue-600 bg-transparent flex flex-col items-center justify-center p-2.5 sm:p-3 text-center cursor-pointer group relative overflow-visible transition-colors"
            >
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-blue-100/85 group-hover:bg-blue-200/85 text-blue-600 flex items-center justify-center mb-1.5 transition-all duration-200 group-hover:scale-110">
                <Plus className="w-5 h-5" />
              </div>
              <p className="font-hand font-bold text-[#111212] text-[15px] min-[400px]:text-[15.5px] sm:text-[16px] min-[1025px]:text-[17.5px] xl:text-[18.5px] leading-tight mb-0.5 group-hover:text-blue-700 transition-colors">
                Pin New Note
              </p>
              <p className="text-[8.5px] sm:text-[9.5px] text-slate-600 font-medium max-w-[120px] sm:max-w-[130px] leading-tight">
                Write a quick study note, upload docs, or share a web link
              </p>
            </div>
          )}

          {/* 2. Stitch Pastel Sticky Note Cards */}
          {filteredFiles.map((file, index) => {
            const theme = getFileColorTheme(file);
            const isLink = !!file.is_link;
            const retentionLabel = formatRetentionBadge(file);
            const canEditMeta = Boolean(
              isAdmin ||
                (isLoggedIn &&
                  ((currentEmpId &&
                    file.uploaded_by_emp_id &&
                    file.uploaded_by_emp_id.toLowerCase() === currentEmpId.toLowerCase()) ||
                    (currentUser &&
                      file.uploader_name &&
                      file.uploader_name.toLowerCase() === currentUser.toLowerCase())))
            );

            // Active Seasonal Theme Card Skin (rotates across variants)
            const activeSkin =
              activeTheme?.cardSkins && activeTheme.cardSkins.length > 0
                ? activeTheme.cardSkins[index % activeTheme.cardSkins.length]
                : null;

            const extLabel = file.file_extension
              ? file.file_extension.toUpperCase().replace(/^\./, '')
              : theme.badgeLabel;

            // Only 2 to 3 tags: Subject/Dept, Class, and Section
            const displayTags = getAcademicTagsOnly(file);

            const isMenuOpen = activeMenuId === file.id;
            const displayTitle = getDisplayNoteTitle(file.original_name, isLink, file.file_extension);
            const titleFont = getNoteTitleFontInfo(displayTitle, file.tags);

            return (
              <article
                key={file.id}
                data-color-hex={activeSkin?.bgColor || theme.hexCode}
                data-color-name={activeSkin?.name || theme.swatchName}
                style={
                  activeSkin
                    ? {
                        backgroundColor: sanitizeCssColorValue(activeSkin.bgColor) || undefined,
                        borderColor: sanitizeCssColorValue(activeSkin.borderColor) || 'transparent',
                      }
                    : undefined
                }
                onClick={() => onSelectFile(file, 'decrypt')}
                className={`sticky-card ${activeSkin ? '' : theme.cardBg} ${
                  isMenuOpen ? 'z-40' : 'z-10'
                } flex flex-col justify-between p-2.5 sm:p-3 select-none group relative overflow-visible`}
              >
                {/* Seasonal Card Edge & Corner SVGs (Sanitized & Non-blocking) */}
                {activeSkin?.decorations?.topLeftSvg && (
                  <div
                    aria-hidden="true"
                    className="absolute top-0 left-0 pointer-events-none select-none z-10"
                    dangerouslySetInnerHTML={{ __html: sanitizeSvgMarkup(activeSkin.decorations.topLeftSvg) }}
                  />
                )}
                {activeSkin?.decorations?.topSvg && (
                  <div
                    aria-hidden="true"
                    className="absolute top-0 inset-x-0 pointer-events-none select-none z-10"
                    dangerouslySetInnerHTML={{ __html: sanitizeSvgMarkup(activeSkin.decorations.topSvg) }}
                  />
                )}
                {activeSkin?.decorations?.topRightSvg && (
                  <div
                    aria-hidden="true"
                    className="absolute top-0 right-0 pointer-events-none select-none z-10"
                    dangerouslySetInnerHTML={{ __html: sanitizeSvgMarkup(activeSkin.decorations.topRightSvg) }}
                  />
                )}
                {activeSkin?.decorations?.bottomLeftSvg && (
                  <div
                    aria-hidden="true"
                    className="absolute bottom-0 left-0 pointer-events-none select-none z-10"
                    dangerouslySetInnerHTML={{ __html: sanitizeSvgMarkup(activeSkin.decorations.bottomLeftSvg) }}
                  />
                )}
                {activeSkin?.decorations?.bottomSvg && (
                  <div
                    aria-hidden="true"
                    className="absolute bottom-0 inset-x-0 pointer-events-none select-none z-10"
                    dangerouslySetInnerHTML={{ __html: sanitizeSvgMarkup(activeSkin.decorations.bottomSvg) }}
                  />
                )}
                {activeSkin?.decorations?.bottomRightSvg && (
                  <div
                    aria-hidden="true"
                    className="absolute bottom-0 right-0 pointer-events-none select-none z-10"
                    dangerouslySetInnerHTML={{ __html: sanitizeSvgMarkup(activeSkin.decorations.bottomRightSvg) }}
                  />
                )}

                {/* Sticked Adhesive Tape Strip (Patterned Washi Tape) */}
                <StickedTape
                  variant={(['stripes', 'checks', 'stars', 'kraft'] as const)[index % 4]}
                  accentColor={getComplementaryTapeColor(theme.hexCode, index)}
                />

                {/* Top paper adhesive sheen */}
                <div className="adhesive-strip absolute top-0 left-0 right-0 h-[22%]" aria-hidden="true" />

                {/* Top Header Row: File Type Badge + 3-Dots Menu */}
                <div className="relative z-30 flex items-center justify-between gap-1 pt-0.5">
                  <span
                    className={`pl-1.5 pr-2 py-0.5 rounded-md font-bold text-[9px] sm:text-[9.5px] leading-none ${theme.badgeBg} ${theme.badgeText} border ${theme.badgeBorder} inline-flex items-center gap-1 shadow-2xs`}
                  >
                    <FileTypeCustomIcon iconKey={theme.iconKey} className="w-3.5 h-3.5 shrink-0" />
                    <span className="leading-none tracking-tight">{extLabel}</span>
                  </span>

                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setActiveMenuId(isMenuOpen ? null : file.id);
                      }}
                      className="w-5.5 h-5.5 text-slate-900 hover:text-slate-950 transition-colors rounded-md hover:bg-black/10 cursor-pointer relative inline-flex items-center justify-center -mr-0.5 p-0.5"
                      aria-label="More note options"
                    >
                      <MoreVertical className="w-4 h-4 text-slate-800" />
                    </button>
                  </div>

                  {/* Dropdown Menu */}
                  {isMenuOpen && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="absolute right-0 top-7 w-50 bg-white border border-slate-200/95 rounded-xl shadow-2xl p-1.5 z-50 space-y-0.5 text-left text-xs font-sans"
                    >
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setActiveMenuId(null);
                          onSelectFile(file, 'decrypt');
                        }}
                        className="w-full text-left px-2.5 py-2 sm:py-1.5 font-semibold text-slate-900 hover:bg-blue-50 hover:text-blue-700 rounded-lg flex items-center gap-2 cursor-pointer"
                      >
                        <ExternalLink className="w-4 h-4 text-blue-600 shrink-0" />
                        <span>{file.is_passwordless ? 'Preview & Open Note' : 'Unlock & Open Note'}</span>
                      </button>

                      {isLink ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            setActiveMenuId(null);
                            handleCopyLink(e, file);
                          }}
                          className="w-full text-left px-2.5 py-2 sm:py-1.5 font-semibold text-slate-900 hover:bg-blue-50 hover:text-blue-700 rounded-lg flex items-center gap-2 cursor-pointer"
                        >
                          <Copy className="w-4 h-4 text-blue-600 shrink-0" />
                          <span>{copiedId === file.id ? 'Copied!' : 'Copy Link URL'}</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setActiveMenuId(null);
                            if (file.is_passwordless) {
                              triggerMaskedFileDownload(file.id, 'PWDLESS_PUBLIC', file.original_name);
                            } else {
                              onSelectFile(file, 'download');
                            }
                          }}
                          className="w-full text-left px-2.5 py-2 sm:py-1.5 font-semibold text-slate-900 hover:bg-blue-50 hover:text-blue-700 rounded-lg flex items-center gap-2 cursor-pointer"
                        >
                          <Download className="w-4 h-4 text-blue-600 shrink-0" />
                          <span>Download File</span>
                        </button>
                      )}

                      {canEditMeta && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setActiveMenuId(null);
                            setEditingFile(file);
                          }}
                          className="w-full text-left px-2.5 py-2 sm:py-1.5 font-semibold text-slate-900 hover:bg-indigo-50 hover:text-indigo-700 rounded-lg flex items-center gap-2 cursor-pointer"
                        >
                          <Pencil className="w-4 h-4 text-indigo-600 shrink-0" />
                          <span>Edit Tags &amp; Color</span>
                        </button>
                      )}

                      {isAdmin && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setActiveMenuId(null);
                            onSelectFile(file, 'details');
                          }}
                          className="w-full text-left px-2.5 py-2 sm:py-1.5 font-semibold text-slate-900 hover:bg-blue-50 hover:text-blue-700 rounded-lg flex items-center gap-2 cursor-pointer"
                        >
                          <Info className="w-4 h-4 text-blue-600 shrink-0" />
                          <span>Technical Specs</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setActiveMenuId(null);
                          setReportingFile(file);
                        }}
                        className="w-full text-left px-2.5 py-2 sm:py-1.5 font-semibold text-amber-700 hover:bg-amber-50 rounded-lg flex items-center gap-2 cursor-pointer"
                      >
                        <Flag className="w-4 h-4 text-amber-600 shrink-0" />
                        <span>Report Note</span>
                      </button>

                      <div className="h-px bg-slate-200 my-1" />
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setActiveMenuId(null);
                          onSelectFile(file, 'delete');
                        }}
                        className="w-full text-left px-2.5 py-1.5 font-semibold text-rose-600 hover:bg-rose-50 rounded-lg flex items-center gap-2 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4 text-rose-600 shrink-0" />
                        <span>{isAdmin ? 'Purge Record' : 'Delete Note'}</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* Sticky Note Title & Author Content (generously spaced, non-collapsing) */}
                <div className="relative z-10 flex flex-col justify-start my-0.5 min-w-0 w-full shrink-0">
                  <h3
                    className={`font-bold text-slate-900 leading-[1.12] line-clamp-2 break-words tracking-normal mb-0.5 ${titleFont.fontSizeClass} ${titleFont.className}`}
                    style={{ fontFamily: titleFont.fontFamily }}
                  >
                    <HighlightedText text={displayTitle} query={searchTerm} />
                  </h3>

                  <p className="text-[8px] sm:text-[8.5px] lg:text-[9px] text-slate-500 font-medium truncate block w-full font-sans">
                    {isLink ? (
                      <span>Web Link • {file.uploader_name || 'Campus Member'}</span>
                    ) : (
                      <span>
                        {file.file_size_formatted} • {file.uploader_name || 'Campus Member'}
                      </span>
                    )}
                  </p>
                </div>

                {/* Bottom Section: Interactive Clickable #Tag Badges (Subject/Dept, Class, Section) & Status Row */}
                <div className="relative z-20 w-full mt-auto pt-0.5">
                  <div className="flex flex-wrap gap-0.5 mb-1 max-h-[19px] overflow-hidden">
                    {displayTags.map((tag, tIdx) => {
                      const isTagSelected =
                        selectedTag.toLowerCase() === tag.toLowerCase() ||
                        shortenTag(selectedTag).toLowerCase() === tag.toLowerCase();
                      return (
                        <button
                          key={tIdx}
                          type="button"
                          onClick={(e) => handleTagChipClick(e, tag)}
                          className={`text-[7.5px] sm:text-[8px] font-semibold px-1.5 py-0.5 rounded border transition-all cursor-pointer leading-none truncate max-w-[65px] sm:max-w-[75px] ${
                            isTagSelected
                              ? 'bg-slate-950 text-white border-slate-950 shadow-2xs'
                              : `${theme.tagBg} ${theme.tagText} ${theme.tagBorder} hover:bg-white`
                          }`}
                        >
                          #<HighlightedText text={tag} query={searchTerm} />
                        </button>
                      );
                    })}
                  </div>

                  {/* Footer Row: Access Badge + Auto-Purge Countdown */}
                  <div
                    className={`flex items-center justify-between gap-0.5 pt-1 border-t ${theme.divideBorder} w-full min-w-0`}
                  >
                    {!file.is_passwordless ? (
                      <div
                        className="w-[52px] sm:w-[56px] h-[16px] sm:h-[18px] bg-[#ef4444] text-white font-bold text-[7px] sm:text-[7.5px] leading-none rounded-full inline-flex items-center justify-center gap-0.5 shadow-2xs shrink-0 select-none"
                      >
                        <ProtectedShieldLockIcon className="w-2 h-2 shrink-0" />
                        <span className="leading-none">Protected</span>
                      </div>
                    ) : (
                      <div
                        className="w-[46px] sm:w-[50px] h-[16px] sm:h-[18px] bg-emerald-600 text-white font-bold text-[7px] sm:text-[7.5px] leading-none rounded-full inline-flex items-center justify-center gap-0.5 shadow-2xs shrink-0 select-none"
                      >
                        <PublicGlobeCheckIcon className="w-2 h-2 shrink-0" />
                        <span className="leading-none">Public</span>
                      </div>
                    )}

                    <div
                      className="text-[7.5px] sm:text-[8px] font-bold text-slate-700 tabular-nums leading-none inline-flex items-center justify-end gap-0.5 shrink-0 ml-auto"
                    >
                      <Clock className="w-2.5 h-2.5 text-slate-500 shrink-0 stroke-[2.5]" />
                      <span className="leading-none whitespace-nowrap">{retentionLabel}</span>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </main>
      ) : (
        /* STRUCTURED TABLE LIST VIEW (With Pin New Note + Row Action Parity) */
        <div className="w-full bg-white rounded-xl border border-slate-200/90 overflow-hidden shadow-xs mt-2 mb-6">
          <div className="px-3 py-2 border-b border-slate-200/80 bg-slate-50/70 flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-slate-600">
              Showing {filteredFiles.length} study note{filteredFiles.length === 1 ? '' : 's'}
            </span>
            {onOpenUpload && (
              <button
                type="button"
                onClick={onOpenUpload}
                className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold text-[11px] inline-flex items-center gap-1.5 cursor-pointer shadow-2xs"
              >
                <FilePlus className="w-3.5 h-3.5" />
                <span>Pin New Note</span>
              </button>
            )}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50/95 text-slate-500 font-bold border-b border-slate-200 uppercase text-[9.5px] tracking-wider">
                  <th className="py-2.5 px-3">Type</th>
                  <th className="py-2.5 px-3">Note Title</th>
                  <th className="py-2.5 px-3">Tags</th>
                  <th className="py-2.5 px-3">Size</th>
                  <th className="py-2.5 px-3">Author</th>
                  <th className="py-2.5 px-3">Access</th>
                  <th className="py-2.5 px-3">Retention</th>
                  <th className="py-2.5 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {filteredFiles.map((file) => {
                  const theme = getFileColorTheme(file);
                  const isLink = !!file.is_link;
                  const retentionLabel = formatRetentionBadge(file);
                  const displayTags = getAcademicTagsOnly(file);
                  const tableDisplayTitle = getDisplayNoteTitle(file.original_name, isLink, file.file_extension);
                  const canEditMeta = Boolean(
                    isAdmin ||
                      (isLoggedIn &&
                        ((currentEmpId &&
                          file.uploaded_by_emp_id &&
                          file.uploaded_by_emp_id.toLowerCase() === currentEmpId.toLowerCase()) ||
                          (currentUser &&
                            file.uploader_name &&
                            file.uploader_name.toLowerCase() === currentUser.toLowerCase())))
                  );

                  return (
                    <tr
                      key={file.id}
                      onClick={() => onSelectFile(file, 'decrypt')}
                      className="hover:bg-blue-50/40 cursor-pointer transition-colors group"
                    >
                      <td className="py-2 px-3 font-mono font-bold">
                        <span
                          className={`pl-1.5 pr-2 py-0.5 rounded-md text-[9px] font-extrabold leading-none ${theme.cardBg} text-slate-950 border border-black/15 inline-flex items-center gap-1 shadow-2xs`}
                        >
                          <FileTypeCustomIcon iconKey={theme.iconKey} className="w-3 h-3" />
                          <span className="leading-none">
                            {(file.file_extension || theme.badgeLabel).toUpperCase().replace(/^\./, '')}
                          </span>
                        </span>
                      </td>
                      <td className="py-2 px-3 font-semibold text-slate-900 max-w-xs truncate group-hover:text-blue-700 transition-colors text-[11.5px] sm:text-xs">
                        <HighlightedText text={tableDisplayTitle} query={searchTerm} />
                      </td>
                      <td className="py-2 px-3">
                        <div className="flex flex-wrap items-center gap-1">
                          {displayTags.map((tag, tIdx) => (
                            <button
                              key={tIdx}
                              type="button"
                              onClick={(e) => handleTagChipClick(e, tag)}
                              className="text-[9px] font-semibold px-1.5 py-0.5 rounded border bg-slate-100 hover:bg-blue-50 text-slate-800 hover:text-blue-700 border-slate-200 cursor-pointer transition-colors leading-none"
                            >
                              #<HighlightedText text={tag} query={searchTerm} />
                            </button>
                          ))}
                        </div>
                      </td>
                      <td className="py-2 px-3 text-slate-500 font-mono text-[10.5px] tabular-nums">
                        {isLink ? 'URL' : file.file_size_formatted}
                      </td>
                      <td className="py-2 px-3 text-slate-700 font-medium text-[11px] truncate max-w-[120px]">
                        {file.uploader_name || 'Campus Member'}
                      </td>
                      <td className="py-2 px-3">
                        {!file.is_passwordless ? (
                          <span className="w-[68px] h-[19px] bg-[#ef4444] text-white font-bold text-[8.5px] leading-none rounded-full inline-flex items-center justify-center gap-0.5 shadow-2xs shrink-0 select-none">
                            <ProtectedShieldLockIcon className="w-2.5 h-2.5 shrink-0" />
                            <span className="leading-none">Protected</span>
                          </span>
                        ) : (
                          <span className="w-[60px] h-[19px] bg-emerald-600 text-white font-bold text-[8.5px] leading-none rounded-full inline-flex items-center justify-center gap-0.5 shadow-2xs shrink-0 select-none">
                            <PublicGlobeCheckIcon className="w-2.5 h-2.5 shrink-0" />
                            <span className="leading-none">Public</span>
                          </span>
                        )}
                      </td>
                      <td className="py-2 px-3 text-slate-600 font-semibold text-[10.5px] tabular-nums whitespace-nowrap">
                        <span className="inline-flex items-center gap-1 leading-none">
                          <Clock className="w-2.5 h-2.5 text-slate-400 shrink-0" />
                          <span>{retentionLabel}</span>
                        </span>
                      </td>
                      <td className="py-2 px-3 text-right">
                        <div className="inline-flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            onClick={() => onSelectFile(file, 'decrypt')}
                            className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-blue-600 hover:text-white text-slate-800 font-bold text-[10.5px] transition-all cursor-pointer inline-flex items-center gap-1 leading-none shadow-2xs"
                          >
                            Open
                          </button>
                          <button
                            type="button"
                            aria-label="Download or Copy"
                            onClick={(e) => {
                              if (isLink) {
                                handleCopyLink(e, file);
                              } else if (file.is_passwordless) {
                                triggerMaskedFileDownload(file.id, 'PWDLESS_PUBLIC', file.original_name);
                              } else {
                                onSelectFile(file, 'download');
                              }
                            }}
                            className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 hover:text-blue-700 cursor-pointer"
                          >
                            {isLink ? <Copy className="w-3.5 h-3.5" /> : <Download className="w-3.5 h-3.5" />}
                          </button>
                          {canEditMeta && (
                            <button
                              type="button"
                              aria-label="Edit Tags & Color"
                              onClick={() => setEditingFile(file)}
                              className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-indigo-50 text-slate-600 hover:text-indigo-700 cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            aria-label="Report Note"
                            onClick={() => setReportingFile(file)}
                            className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-amber-50 text-slate-600 hover:text-amber-700 cursor-pointer"
                          >
                            <Flag className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            aria-label={isAdmin ? 'Purge Record' : 'Delete Note'}
                            onClick={() => onSelectFile(file, 'delete')}
                            className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-rose-50 text-slate-600 hover:text-rose-700 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Post-Upload Edit Tags / Color / TTL Modal */}
      <EditNoteMetaModal
        file={editingFile}
        isSuperuser={isSuperuser}
        isAdmin={isAdmin}
        onClose={() => setEditingFile(null)}
        onSaved={onRefresh}
      />

      {/* Student / Staff Issue Report Modal */}
      <ReportNoteModal file={reportingFile} onClose={() => setReportingFile(null)} />
    </div>
  );
};
