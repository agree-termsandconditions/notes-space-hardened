import React, { useState, useEffect } from 'react';
import { ClockAlert, ArrowRight } from 'lucide-react';
import { VaultFile, DEFAULT_DEPARTMENTS, DepartmentConfig, SiteTheme } from './types';
import { Header } from './components/Header';
import { UploadWizardModal } from './components/UploadWizardModal';
import { RepositoryCard } from './components/RepositoryCard';
import { FileModal } from './components/FileModal';
import { AdminDashboardView } from './components/AdminDashboardView';
import { LoginModal } from './components/LoginModal';
import { FoxxyChatbot } from './components/FoxxyChatbot';
import { ShareLinkModal } from './components/ShareLinkModal';
import { HelpGuideModal } from './components/HelpGuideModal';
import { SeasonalThemeOverlay } from './components/SeasonalThemeOverlay';
import { ChangePasswordModal } from './components/ChangePasswordModal';
import { ReportNoteModal } from './components/ReportNoteModal';
import { apiFetch, setInMemorySessionToken } from './utils/apiFetch';

const FILES_CACHE_KEY = 'vault_cached_files_v1';

export default function App() {
  const clearClientSessionStorage = () => {
    localStorage.removeItem('vault_logged_in');
    localStorage.removeItem('vault_emp_id');
    localStorage.removeItem('vault_session_token');
    localStorage.removeItem('vault_is_admin');
    localStorage.removeItem('vault_is_master_admin');
    localStorage.removeItem('vault_is_superuser');
    localStorage.removeItem('vault_current_user');
    localStorage.removeItem('vault_user_role');
    localStorage.removeItem('vault_user_department');
    localStorage.removeItem('vault_session_expires_at');
    localStorage.removeItem('vault_active_tab');
    setInMemorySessionToken(null);
    try {
      sessionStorage.removeItem('vault_session_token');
    } catch {}
  };

  const isStoredSessionActive = (): boolean => {
    const loggedIn = localStorage.getItem('vault_logged_in') === 'true';
    if (!loggedIn) return false;
    const expStr = localStorage.getItem('vault_session_expires_at');
    if (!expStr) return false;
    const exp = Number(expStr);
    return !isNaN(exp) && exp > Date.now();
  };

  const [activeTab, setActiveTabState] = useState<string>(() => {
    const saved = localStorage.getItem('vault_active_tab');
    if (saved && ['admin', 'security', 'team', 'activity', 'themes'].includes(saved)) {
      const canRestoreAdmin = isStoredSessionActive() && localStorage.getItem('vault_is_admin') === 'true';
      return canRestoreAdmin ? saved : 'repository';
    }
    return saved || 'repository';
  });

  const setActiveTab = (tab: string) => {
    setActiveTabState(tab);
    localStorage.setItem('vault_active_tab', tab);
  };

  // High-Contrast Daylight Accessibility Mode (enabled by default for background dotted structure)
  const [highContrastLight, setHighContrastLight] = useState<boolean>(() => {
    const saved = localStorage.getItem('vault_high_contrast_light');
    return saved === null ? true : saved === 'true';
  });

  const toggleHighContrast = () => {
    setHighContrastLight((prev) => {
      const next = !prev;
      localStorage.setItem('vault_high_contrast_light', String(next));
      return next;
    });
  };

  // Auth state hydrated from local metadata then verified cleanly against GET /api/auth/me (HttpOnly cookie)
  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(() => isStoredSessionActive());
  const [isAdmin, setIsAdmin] = useState<boolean>(() => isStoredSessionActive() && localStorage.getItem('vault_is_admin') === 'true');
  const [isMasterAdmin, setIsMasterAdmin] = useState<boolean>(() => isStoredSessionActive() && localStorage.getItem('vault_is_master_admin') === 'true');
  const [isSuperuser, setIsSuperuser] = useState<boolean>(() => isStoredSessionActive() && localStorage.getItem('vault_is_superuser') === 'true');
  const [currentEmpId, setCurrentEmpId] = useState<string>(() => (isStoredSessionActive() ? (localStorage.getItem('vault_emp_id') || '') : ''));
  const [currentUser, setCurrentUser] = useState<string>(() => (isStoredSessionActive() ? (localStorage.getItem('vault_current_user') || 'Faculty Member') : 'Guest'));
  const [userRole, setUserRole] = useState<string>(() => (isStoredSessionActive() ? (localStorage.getItem('vault_user_role') || 'Faculty') : 'Standard Guest'));
  const [userDepartment, setUserDepartment] = useState<string>(() => (isStoredSessionActive() ? (localStorage.getItem('vault_user_department') || 'Science') : 'Science'));

  // 15-Minute Institutional Terminal Session Timeout (Auto-logout)
  const [sessionExpiresAt, setSessionExpiresAt] = useState<number | null>(() => {
    const isLoggedInStored = localStorage.getItem('vault_logged_in') === 'true';
    if (!isLoggedInStored) return null;
    const storedExp = localStorage.getItem('vault_session_expires_at');
    if (storedExp) {
      const expNum = Number(storedExp);
      if (!isNaN(expNum) && expNum > Date.now()) {
        return expNum;
      }
    }
    return null;
  });

  // Low-latency cache-first hydration for instant initial paint (excluding directory items)
  const [files, setFiles] = useState<VaultFile[]>(() => {
    try {
      const cached = localStorage.getItem(FILES_CACHE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.filter(
            (f: VaultFile) => !f.is_directory && String(f.file_extension || '').toUpperCase() !== 'DIR'
          );
        }
      }
    } catch {}
    return [];
  });

  const [departments, setDepartments] = useState<DepartmentConfig[]>(DEFAULT_DEPARTMENTS);
  const [selectedFile, setSelectedFile] = useState<VaultFile | null>(null);
  const [modalAction, setModalAction] = useState<'decrypt' | 'download' | 'details' | 'delete'>('decrypt');
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [showUploadWizard, setShowUploadWizard] = useState(false);
  const [showShareLinkModal, setShowShareLinkModal] = useState(false);
  const [showHelpModal, setShowHelpModal] = useState(false);
  const [showChangePasswordModal, setShowChangePasswordModal] = useState(false);
  const [reportingFile, setReportingFile] = useState<VaultFile | null>(null);
  const [showSessionExpiredModal, setShowSessionExpiredModal] = useState(false);
  const [activeTheme, setActiveTheme] = useState<SiteTheme | null>(null);

  const fetchSiteThemes = async () => {
    try {
      const res = await apiFetch('/api/themes');
      const data = await res.json();
      if (data.success && Array.isArray(data.themes)) {
        if (data.activeThemeId) {
          const found = data.themes.find((t: SiteTheme) => t.id === data.activeThemeId);
          setActiveTheme(found || null);
        } else {
          setActiveTheme(null);
        }
      }
    } catch {
      setActiveTheme(null);
    }
  };

  useEffect(() => {
    const verifyServerSession = async () => {
      try {
        localStorage.removeItem('vault_session_token');
        const res = await apiFetch('/api/auth/me');
        const data = await res.json();
        if (data.authenticated && data.user) {
          const u = data.user;
          const masterFlag = Boolean(u.isMasterAdmin);
          const adminFlag = Boolean(u.isAdmin || masterFlag);
          const superFlag = Boolean(u.isSuperuser || adminFlag);
          setIsLoggedIn(true);
          setIsAdmin(adminFlag);
          setIsMasterAdmin(masterFlag);
          setIsSuperuser(superFlag);
          setCurrentEmpId(u.empId || u.username || '');
          setCurrentUser(u.fullName || 'Faculty Member');
          setUserRole(u.role || 'Faculty');
          setUserDepartment(u.department || 'Science');
          const exp = data.expiresAt || Date.now() + 15 * 60 * 1000;
          setSessionExpiresAt(exp);
          localStorage.setItem('vault_logged_in', 'true');
          localStorage.setItem('vault_emp_id', u.empId || u.username || '');
          localStorage.setItem('vault_is_admin', adminFlag ? 'true' : 'false');
          localStorage.setItem('vault_is_master_admin', masterFlag ? 'true' : 'false');
          localStorage.setItem('vault_is_superuser', superFlag ? 'true' : 'false');
          localStorage.setItem('vault_current_user', u.fullName || 'Faculty Member');
          localStorage.setItem('vault_user_role', u.role || 'Faculty');
          localStorage.setItem('vault_user_department', u.department || 'Science');
          localStorage.setItem('vault_session_expires_at', String(exp));
          if (!adminFlag && ['admin', 'security', 'team', 'activity', 'themes'].includes(activeTab)) {
            setActiveTab('repository');
          }
        } else {
          setIsLoggedIn(false);
          setIsAdmin(false);
          setIsMasterAdmin(false);
          setIsSuperuser(false);
          setCurrentEmpId('');
          setCurrentUser('Guest');
          setUserRole('Standard Guest');
          setUserDepartment('Science');
          setSessionExpiresAt(null);
          clearClientSessionStorage();
          if (['admin', 'security', 'team', 'activity', 'themes'].includes(activeTab)) {
            setActiveTab('repository');
          }
        }
      } catch {
        // Offline/network issue keeps cached display safely without elevating privileges
      }
    };

    verifyServerSession();
    fetchVaultFiles();
    fetchDepartments();
    fetchSiteThemes();
  }, []);

  const fetchVaultFiles = async () => {
    try {
      const res = await apiFetch('/api/files');
      const data = await res.json();
      if (data.success && Array.isArray(data.files)) {
        const nonDirFiles = data.files.filter(
          (f: VaultFile) => !f.is_directory && String(f.file_extension || '').toUpperCase() !== 'DIR'
        );
        setFiles(nonDirFiles);
        try {
          localStorage.setItem(FILES_CACHE_KEY, JSON.stringify(nonDirFiles));
        } catch {}
      }
    } catch (err) {
      console.error('Error syncing repository files:', err);
    }
  };

  // Optimistic zero-latency update for note tags
  const handleUpdateFileMeta = async (fileId: number, newTags: string[], customColor?: string) => {
    setFiles((prev) => {
      const updated = prev.map((f) =>
        f.id === fileId
          ? { ...f, tags: newTags, custom_color: customColor || f.custom_color }
          : f
      );
      try {
        localStorage.setItem(FILES_CACHE_KEY, JSON.stringify(updated));
      } catch {}
      return updated;
    });

    try {
      await apiFetch('/api/files/update-tags', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          file_id: fileId,
          tags: newTags,
          custom_color: customColor,
        }),
      });
    } catch (err) {
      console.error('Error updating note metadata:', err);
      fetchVaultFiles();
    }
  };

  const fetchDepartments = async () => {
    try {
      const res = await apiFetch('/api/departments');
      const data = await res.json();
      if (data.success && Array.isArray(data.departments)) {
        setDepartments(data.departments);
      }
    } catch {}
  };

  const handleSelectFile = (file: VaultFile, action: 'decrypt' | 'download' | 'details' | 'delete') => {
    // Always pass a fresh object copy so clicking the same file multiple times triggers FileModal cleanly
    setModalAction(action);
    setSelectedFile({ ...file });
  };

  const handleLoginSuccess = (userData: {
    empId?: string;
    username: string;
    fullName: string;
    role: string;
    department: string;
    isSuperuser: boolean;
    isAdmin: boolean;
    isMasterAdmin?: boolean;
    token?: string;
    expiresAt?: number;
  }) => {
    const masterFlag = Boolean(userData.isMasterAdmin);
    const adminFlag = Boolean(userData.isAdmin || masterFlag);
    const superFlag = Boolean(userData.isSuperuser || adminFlag);
    const expTime = userData.expiresAt || Date.now() + 15 * 60 * 1000;

    setIsLoggedIn(true);
    setIsAdmin(adminFlag);
    setIsMasterAdmin(masterFlag);
    setIsSuperuser(superFlag);
    setCurrentEmpId(userData.empId || userData.username);
    setCurrentUser(userData.fullName);
    setUserRole(userData.role);
    setUserDepartment(userData.department || 'Science');
    setSessionExpiresAt(expTime);

    localStorage.setItem('vault_logged_in', 'true');
    localStorage.setItem('vault_emp_id', userData.empId || userData.username);
    if (userData.token) {
      setInMemorySessionToken(userData.token);
      try {
        sessionStorage.setItem('vault_session_token', userData.token);
      } catch {}
    }
    localStorage.setItem('vault_is_admin', adminFlag ? 'true' : 'false');
    localStorage.setItem('vault_is_master_admin', masterFlag ? 'true' : 'false');
    localStorage.setItem('vault_is_superuser', superFlag ? 'true' : 'false');
    localStorage.setItem('vault_current_user', userData.fullName);
    localStorage.setItem('vault_user_role', userData.role);
    localStorage.setItem('vault_user_department', userData.department || 'Science');
    localStorage.setItem('vault_session_expires_at', String(expTime));
  };

  const handleRefreshSession = async () => {
    try {
      const res = await apiFetch('/api/auth/refresh', { method: 'POST' });
      const data = await res.json();
      if (data.success && data.expiresAt) {
        if (data.token) {
          setInMemorySessionToken(data.token);
          try {
            sessionStorage.setItem('vault_session_token', data.token);
          } catch {}
        }
        setSessionExpiresAt(data.expiresAt);
        localStorage.setItem('vault_session_expires_at', String(data.expiresAt));
      } else if (res.status === 401) {
        handleLogout(false);
        setShowSessionExpiredModal(true);
      }
    } catch {}
  };

  const handleLogout = (keepLoginModalOpen = false) => {
    setIsLoggedIn(false);
    setIsAdmin(false);
    setIsMasterAdmin(false);
    setIsSuperuser(false);
    setCurrentEmpId('');
    setCurrentUser('Guest');
    setUserRole('Standard Guest');
    setUserDepartment('Science');
    setActiveTab('repository');
    setSessionExpiresAt(null);
    setSelectedFile(null);
    setShowUploadWizard(false);
    setShowChangePasswordModal(false);
    if (!keepLoginModalOpen) {
      setShowLoginModal(false);
    }

    clearClientSessionStorage();

    void apiFetch('/api/auth/logout', {
      method: 'POST',
    }).catch(() => {});
  };

  // Institutional Terminal Security: In-browser session timeout after 15 minutes
  useEffect(() => {
    if (!isLoggedIn || !sessionExpiresAt) return;

    const interval = setInterval(() => {
      const now = Date.now();
      if (now >= sessionExpiresAt) {
        clearInterval(interval);
        setIsLoggedIn(false);
        setIsAdmin(false);
        setIsMasterAdmin(false);
        setIsSuperuser(false);
        setCurrentEmpId('');
        setCurrentUser('Guest');
        setUserRole('Standard Guest');
        setUserDepartment('Science');
        setActiveTab('repository');
        setSessionExpiresAt(null);
        clearClientSessionStorage();
        setShowSessionExpiredModal(true);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [isLoggedIn, sessionExpiresAt]);

  const isAdminRouteRequested = ['admin', 'security', 'team', 'activity', 'themes'].includes(activeTab);
  const canRenderAdminView = Boolean(isLoggedIn && isAdmin && isAdminRouteRequested);

  return (
    <div
      className={`min-h-screen bg-[#faf8ff] text-[#0f172a] flex flex-col antialiased relative classroom-dots ${
        highContrastLight ? 'high-contrast-light' : ''
      }`}
    >
      {/* Dynamic Seasonal Theme & Ambient Overlays (non-blocking) */}
      <SeasonalThemeOverlay activeTheme={activeTheme} />

      {/* Top Header Navigation */}
      <Header
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        currentUser={currentUser}
        userRole={userRole}
        userDepartment={userDepartment}
        isLoggedIn={isLoggedIn}
        isAdmin={isAdmin}
        sessionExpiresAt={sessionExpiresAt}
        highContrastLight={highContrastLight}
        onToggleHighContrast={toggleHighContrast}
        onOpenUpload={() => {
          if (!isLoggedIn) {
            setShowLoginModal(true);
          } else {
            setShowUploadWizard(true);
          }
        }}
        onLogin={() => setShowLoginModal(true)}
        onLogout={() => handleLogout(false)}
        onOpenHelp={() => {
          fetchDepartments();
          setShowHelpModal(true);
        }}
        onOpenChangePassword={() => setShowChangePasswordModal(true)}
        onRefreshSession={handleRefreshSession}
      />

      {/* Main Body Canvas */}
      <div className={`w-full flex-1 flex flex-col ${canRenderAdminView ? 'p-0' : 'px-2.5 sm:px-3.5 lg:px-8 py-2 sm:py-3 lg:py-4'}`}>
        {!canRenderAdminView && (
          <RepositoryCard
            files={files}
            activeTheme={activeTheme}
            onSelectFile={handleSelectFile}
            onRefresh={fetchVaultFiles}
            onUpdateFileMeta={handleUpdateFileMeta}
            onOpenUpload={() => {
              if (!isLoggedIn) {
                setShowLoginModal(true);
              } else {
                setShowUploadWizard(true);
              }
            }}
            isAdmin={isAdmin}
            isLoggedIn={isLoggedIn}
            currentEmpId={currentEmpId}
            currentUser={currentUser}
            isSuperuser={isSuperuser}
            departments={departments}
          />
        )}

        {canRenderAdminView && (
          <AdminDashboardView
            files={files}
            isMasterAdmin={isMasterAdmin}
            currentUser={currentUser}
            initialSection={
              activeTab === 'security'
                ? 'security'
                : activeTab === 'team'
                ? 'team'
                : activeTab === 'activity'
                ? 'activity'
                : activeTab === 'themes'
                ? 'themes'
                : 'overview'
            }
            onSelectFile={handleSelectFile}
            onRefreshFiles={fetchVaultFiles}
            onBackToRepository={() => setActiveTab('repository')}
            onThemeUpdated={fetchSiteThemes}
          />
        )}
      </div>

      {/* ================= COMPACT MODERN FOOTER ================= */}
      <footer className="w-full py-2.5 mt-auto bg-[#FFF6EB]/90 backdrop-blur-md border-t border-[#EEDEC8] shrink-0 z-10 transition-colors">
        <div className="max-w-[1440px] mx-auto w-full px-3.5 sm:px-5 lg:px-8 flex flex-wrap items-center justify-between gap-2 text-[10.5px] sm:text-[11px]">
          <div className="flex items-center gap-2 text-[#6B5E52] font-medium">
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-[#FCEFD2] border border-[#EEDEC8] text-[#111212] font-bold text-[10px]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#F07A64]" />
              Notes Space
            </span>
            <span>
              Designed &amp; Built by{' '}
              <strong className="text-[#111212] font-bold">Akish | 阿奇什 | அகிஷ்</strong>
            </span>
          </div>
          <span className="hidden sm:inline-flex items-center text-[10.5px] font-semibold text-[#8C7A68]">
            Campus Study Vault
          </span>
        </div>
      </footer>

      {/* Change Password / Quick PIN Modal */}
      <ChangePasswordModal
        isOpen={showChangePasswordModal}
        onClose={() => setShowChangePasswordModal(false)}
        empId={currentEmpId}
        currentUser={currentUser}
        onSuccess={({ expiresAt }) => {
          if (expiresAt) {
            setSessionExpiresAt(expiresAt);
            localStorage.setItem('vault_session_expires_at', String(expiresAt));
          }
        }}
      />

      {/* Help & User Guide Modal */}
      <HelpGuideModal
        isOpen={showHelpModal}
        onClose={() => setShowHelpModal(false)}
        departments={departments}
      />

      {/* In-Browser Session Expired Modal */}
      {showSessionExpiredModal && (
        <div className="fixed inset-0 z-[120] bg-slate-900/60 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-300">
          <div className="bg-white border border-slate-200/90 rounded-3xl max-w-md w-full shadow-2xl p-6 sm:p-7 text-center relative overflow-hidden flex flex-col items-center">
            <div className="absolute top-0 inset-x-0 h-1.5 bg-gradient-to-r from-amber-500 via-rose-500 to-indigo-600" />
            <div className="w-16 h-16 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center mb-4 text-amber-600 shadow-inner">
              <ClockAlert className="w-8 h-8 text-amber-600" />
            </div>
            <h3 className="text-xl font-extrabold text-slate-900 tracking-tight mb-2">
              Session Expired
            </h3>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed mb-6">
              Your 15-minute terminal session has expired due to inactivity for institutional campus data security.
            </p>
            <button
              type="button"
              onClick={() => {
                setShowSessionExpiredModal(false);
                setActiveTab('repository');
              }}
              className="w-full py-3 px-5 bg-gradient-to-r from-blue-600 to-indigo-700 hover:from-blue-700 hover:to-indigo-800 text-white font-bold text-sm rounded-2xl shadow-lg shadow-blue-600/25 transition-all transform active:scale-95 cursor-pointer flex items-center justify-center gap-2"
            >
              <span>Continue as Visitor</span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </button>
          </div>
        </div>
      )}

      {/* Foxxy AI Chatbot */}
      <FoxxyChatbot
        currentUser={currentUser}
        userRole={`${userDepartment} Dept`}
        isLoggedIn={isLoggedIn}
        mascotOverride={activeTheme?.mascotOverride}
        onLogin={() => setShowLoginModal(true)}
        onOpenUploadWizard={() => {
          if (!isLoggedIn) {
            setShowLoginModal(true);
          } else {
            setShowUploadWizard(true);
          }
        }}
      />

      {/* Upload Wizard Modal */}
      <UploadWizardModal
        isOpen={showUploadWizard}
        onClose={() => setShowUploadWizard(false)}
        onUploadSuccess={fetchVaultFiles}
        isLoggedIn={isLoggedIn}
        isSuperuser={isSuperuser}
        currentUser={currentUser}
        userDepartment={userDepartment}
        onLogin={() => {
          setShowUploadWizard(false);
          setShowLoginModal(true);
        }}
      />

      {/* Active File Decrypt / Modal */}
      {selectedFile && (
        <FileModal
          file={selectedFile}
          initialAction={modalAction}
          isAdmin={isAdmin}
          isLoggedIn={isLoggedIn}
          currentEmpId={currentEmpId}
          onClose={() => setSelectedFile(null)}
          onRefreshRepository={fetchVaultFiles}
          onReportNote={(f) => setReportingFile(f)}
        />
      )}

      {/* Note Report Modal triggered from FileModal */}
      <ReportNoteModal file={reportingFile} onClose={() => setReportingFile(null)} />

      {/* Share Web Link Modal */}
      <ShareLinkModal
        isOpen={showShareLinkModal}
        onClose={() => setShowShareLinkModal(false)}
        onSuccess={fetchVaultFiles}
        isLoggedIn={isLoggedIn}
        currentUser={currentUser}
        onLogin={() => {
          setShowShareLinkModal(false);
          setShowLoginModal(true);
        }}
      />

      {/* Sign In / Admin Portal Modal */}
      <LoginModal
        isOpen={showLoginModal}
        onClose={() => setShowLoginModal(false)}
        onLogout={() => handleLogout(true)}
        onLoginSuccess={handleLoginSuccess}
      />
    </div>
  );
}
