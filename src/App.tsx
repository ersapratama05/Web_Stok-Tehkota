import React, { useState, useEffect, useCallback, useRef } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AppUpdateProvider } from './context/AppUpdateContext';
import { Header } from './components/Header';
import { BottomNav, DesktopSubNav, ActiveTab } from './components/BottomNav';
import { SplashScreen } from './components/SplashScreen';
import { BranchLoadingScreen } from './components/BranchLoadingScreen';
import { UpdateAvailableBanner } from './components/UpdateAvailableBanner';
import { DashboardView } from './views/DashboardView';
import { RekapanFormView } from './views/RekapanFormView';
import { PengirimanView } from './views/PengirimanView';
import { LaporanView } from './views/LaporanView';
import { AiAnalysisView } from './views/AiAnalysisView';
import { ProfileView } from './views/ProfileView';
import { LoginView } from './views/LoginView';
import { HistoryDetailModal } from './views/HistoryDetailModal';
import { Branch, BranchTransfer, DashboardStats, OwnerSummaryData, RekapRecord, User } from './types';
import { apiFetch } from './utils/api';
import { setCachedRecords } from './utils/storage';
import { prepareBranchWorkspace, resolveAccessibleBranch } from './utils/branchPreparation';
import { WifiOff } from 'lucide-react';

interface PrefetchedBranchData {
  branch: Branch;
  stats: DashboardStats;
  ownerSummary?: OwnerSummaryData | null;
}

function AppContent() {
  const { user, activeBranch, isOnline, setActiveBranch, logout } = useAuth();
  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [selectedRecordForDetail, setSelectedRecordForDetail] = useState<RekapRecord | null>(null);
  const [rekapFormTargetDate, setRekapFormTargetDate] = useState<string | undefined>(undefined);
  const [rekapFormTargetRecordId, setRekapFormTargetRecordId] = useState<string | undefined>(undefined);
  const [pendingTransferCount, setPendingTransferCount] = useState<number>(0);

  // Loading state exclusively during transition from successful login to branch workspace
  const [prepStatus, setPrepStatus] = useState<'idle' | 'loading' | 'error'>('idle');
  const [prepError, setPrepError] = useState<string | null>(null);
  const [prefetchedBranchData, setPrefetchedBranchData] = useState<PrefetchedBranchData | null>(null);

  const prevUserRef = useRef<User | null>(user);
  const prepAbortRef = useRef<AbortController | null>(null);
  const prepEpochRef = useRef<number>(0);

  const runBranchPreparation = useCallback(
    async (targetUser: User, preferredBranch: Branch) => {
      if (prepAbortRef.current) {
        prepAbortRef.current.abort();
      }
      const controller = new AbortController();
      prepAbortRef.current = controller;
      const epoch = ++prepEpochRef.current;

      setPrepStatus('loading');
      setPrepError(null);

      try {
        const result = await prepareBranchWorkspace({
          preferredBranch,
          fallbackUser: targetUser,
          signal: controller.signal,
        });

        if (controller.signal.aborted || epoch !== prepEpochRef.current) return;

        setCachedRecords(result.records);
        setActiveBranch(result.activeBranch);
        setPendingTransferCount(result.pendingTransferCount);
        setPrefetchedBranchData({
          branch: result.activeBranch,
          stats: result.dashboardStats,
          ownerSummary: result.ownerSummary,
        });
        setActiveTab('dashboard');
        setPrepStatus('idle');
        setPrepError(null);
      } catch (err: unknown) {
        if (controller.signal.aborted || epoch !== prepEpochRef.current) return;
        const message =
          err instanceof Error && err.message
            ? err.message
            : 'Gagal menyiapkan data cabang. Silakan coba lagi.';
        setPrepError(message);
        setPrepStatus('error');
      }
    },
    [setActiveBranch]
  );

  // Detect fresh login transition synchronously to avoid any flash of Dashboard before Loading screen
  const isFreshLoginTransition = prevUserRef.current === null && user !== null;

  useEffect(() => {
    const prevUser = prevUserRef.current;
    if (!user) {
      prevUserRef.current = null;
      if (prepAbortRef.current) {
        prepAbortRef.current.abort();
        prepAbortRef.current = null;
      }
      prepEpochRef.current++;
      setPrepStatus('idle');
      setPrepError(null);
      setPrefetchedBranchData(null);
      return;
    }

    if (prevUser === null) {
      prevUserRef.current = user;
      runBranchPreparation(user, activeBranch);
    } else {
      prevUserRef.current = user;
    }
  }, [user, activeBranch, runBranchPreparation]);

  useEffect(() => {
    return () => {
      if (prepAbortRef.current) {
        prepAbortRef.current.abort();
      }
    };
  }, []);

  const fetchPendingTransfersCount = useCallback(async () => {
    if (!user) {
      setPendingTransferCount(0);
      return;
    }
    try {
      const res = await apiFetch('/api/transfers?status=Menunggu+Diterima');
      if (res.ok) {
        const data = await res.json();
        const list: BranchTransfer[] = data.transfers || [];
        if (user.role === 'admin') {
          setPendingTransferCount(list.length);
        } else {
          setPendingTransferCount(list.filter((t) => t.receiverBranch === user.branch).length);
        }
      }
    } catch {
      // ignore offline
    }
  }, [user]);

  useEffect(() => {
    if (isFreshLoginTransition || prepStatus !== 'idle') return;
    fetchPendingTransfersCount();
  }, [fetchPendingTransfersCount, activeTab, isFreshLoginTransition, prepStatus]);

  useEffect(() => {
    const handleSync = () => fetchPendingTransfersCount();
    window.addEventListener('tehkota:sync-transfer', handleSync);
    window.addEventListener('tehkota:sync-record', handleSync);
    return () => {
      window.removeEventListener('tehkota:sync-transfer', handleSync);
      window.removeEventListener('tehkota:sync-record', handleSync);
    };
  }, [fetchPendingTransfersCount]);

  // If user is not logged in, show real Login Screen
  if (!user) {
    return <LoginView onLoginSuccess={() => setActiveTab('dashboard')} />;
  }

  // Show Branch Preparation Loading Screen after successful login until user, session, & branch data finish loading
  if (isFreshLoginTransition || prepStatus === 'loading' || prepStatus === 'error') {
    const targetBranch = resolveAccessibleBranch(user, activeBranch);
    return (
      <BranchLoadingScreen
        targetBranch={targetBranch}
        isAdmin={user.role === 'admin'}
        error={prepStatus === 'error' ? prepError : null}
        onRetry={() => runBranchPreparation(user, activeBranch)}
        onBackToLogin={() => {
          logout();
          setActiveTab('dashboard');
        }}
      />
    );
  }

  // Navigation handlers
  const handleNavigateToRekap = (date?: string) => {
    setPrefetchedBranchData(null);
    setRekapFormTargetDate(date);
    setRekapFormTargetRecordId(undefined);
    setActiveTab('rekapan');
  };

  const handleEditRecord = (record: RekapRecord) => {
    setPrefetchedBranchData(null);
    if (user.role === 'admin' || user.branch === record.branch) {
      setActiveBranch(record.branch);
    }
    setRekapFormTargetDate(record.date);
    setRekapFormTargetRecordId(record.id);
    setActiveTab('rekapan');
  };

  const handleTabChange = (tab: ActiveTab) => {
    if (tab !== 'dashboard') {
      setPrefetchedBranchData(null);
    }
    if (tab === 'rekapan') {
      setRekapFormTargetDate(undefined);
      setRekapFormTargetRecordId(undefined);
    }
    setActiveTab(tab);
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col text-slate-900">
      {/* Top Header */}
      <Header onOpenProfile={() => setActiveTab('profil')} />

      {/* Desktop Sub Navigation (top-pinned) */}
      <DesktopSubNav
        activeTab={activeTab}
        onChangeTab={handleTabChange}
        pendingTransferCount={pendingTransferCount}
      />

      {/* Main Responsive Content Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-3.5 sm:p-6">
        {/* Offline Warning Banner if connection drops */}
        {!isOnline && (
          <div className="mb-4 p-3 bg-amber-50 border border-amber-300 rounded-xl text-amber-900 text-xs flex items-center gap-2">
            <WifiOff className="w-4 h-4 text-amber-600 shrink-0" />
            <div>
              <strong>Mode Offline Aktif.</strong> Anda tetap dapat mengisi rekapan stok dan pengeluaran. Seluruh draf disimpan secara lokal sementara dan akan disinkronkan otomatis saat terhubung kembali ke internet.
            </div>
          </div>
        )}

        {/* Tab Views */}
        {activeTab === 'dashboard' && (
          <DashboardView
            initialBranchData={prefetchedBranchData}
            onNavigateToRekap={handleNavigateToRekap}
            onNavigateToLaporan={() => setActiveTab('laporan')}
            onNavigateToAi={() => setActiveTab('analisis')}
            onNavigateToPengiriman={() => setActiveTab('pengiriman')}
            onViewRecordDetail={(rec) => setSelectedRecordForDetail(rec)}
          />
        )}

        {activeTab === 'rekapan' && (
          <RekapanFormView
            initialDate={rekapFormTargetDate}
            initialRecordId={rekapFormTargetRecordId}
          />
        )}

        {activeTab === 'pengiriman' && <PengirimanView />}

        {activeTab === 'laporan' && (
          <LaporanView
            onOpenRecordDetail={(rec) => setSelectedRecordForDetail(rec)}
            onNavigateToRekap={handleNavigateToRekap}
          />
        )}

        {activeTab === 'analisis' && <AiAnalysisView />}

        {activeTab === 'profil' && (
          <ProfileView onLogout={() => setActiveTab('dashboard')} />
        )}
      </main>

      {/* Fixed Bottom Navigation (Mobile) */}
      <BottomNav
        activeTab={activeTab}
        onChangeTab={handleTabChange}
        pendingTransferCount={pendingTransferCount}
      />

      {/* History Detail Modal */}
      {selectedRecordForDetail && (
        <HistoryDetailModal
          record={selectedRecordForDetail}
          onClose={() => setSelectedRecordForDetail(null)}
          onEdit={handleEditRecord}
          onDeleteSuccess={(deletedRecord) => {
            window.dispatchEvent(
              new CustomEvent('tehkota:sync-record', {
                detail: {
                  event: 'record_deleted',
                  deletedId: deletedRecord.id,
                  branch: deletedRecord.branch,
                  date: deletedRecord.date,
                },
              })
            );
          }}
        />
      )}
    </div>
  );
}

export default function App() {
  const [showSplash, setShowSplash] = useState<boolean>(true);

  return (
    <AppUpdateProvider>
      <AuthProvider>
        <AppContent />
        <UpdateAvailableBanner suppress={showSplash} />
        {showSplash && <SplashScreen onFinish={() => setShowSplash(false)} />}
      </AuthProvider>
    </AppUpdateProvider>
  );
}
