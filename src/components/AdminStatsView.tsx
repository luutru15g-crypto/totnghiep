import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  BarChart3,
  Users,
  Clock,
  FileText,
  RefreshCw,
  Search,
  Download,
  Activity,
  Lock,
  Shield,
  GraduationCap,
  BookOpen,
  AlertCircle,
  Loader2,
  ArrowUpDown,
  History,
  LogIn,
  LogOut,
  Sparkles,
  Save,
  Share2,
  Trash2,
  Pencil,
  BookMarked,
  KeyRound,
  Compass,
} from 'lucide-react';
import { User, UserRole } from '../types/auth';
import { Exam } from '../types/exam';
import { SUBJECTS } from '../data/subjects';
import { safeFetchJson } from '../utils/safeFetchJson';
import { ActivityActionType } from '../services/activityLogger';

interface AccountStat {
  id: string;
  username: string;
  name: string;
  email: string;
  role: UserRole;
  status: 'active' | 'locked';
  subjectId: string;
  school: string;
  isOnline: boolean;
  lastLoginAt: string | null;
  lastSeenAt: string | null;
  totalActiveSeconds: number;
  sessionsCount: number;
  savedExamsCount: number;
  aiExamsGenerated: number;
  totalExamsCreated: number;
  logsCount: number;
}

interface TeacherLogEntry {
  id: string;
  userId: string;
  username: string;
  userName: string;
  role: string;
  subjectId?: string;
  action: ActivityActionType;
  detail: string;
  createdAt: string;
}

interface AdminStatsPayload {
  serverTime: string;
  onlineThresholdSeconds: number;
  summary: {
    totalAccounts: number;
    enabledAccounts: number;
    lockedAccounts: number;
    onlineAccounts: number;
    totalActiveSeconds: number;
    totalSavedExams: number;
    totalAiGeneratedExams: number;
    totalExamsCreated: number;
    totalTeacherLogs: number;
  };
  accounts: AccountStat[];
  teacherLogs: TeacherLogEntry[];
}

interface AdminStatsViewProps {
  currentUser: User | null;
  allExams: Exam[];
}

function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds || 0));
  if (s === 0) return '0 giây';
  const hours = Math.floor(s / 3600);
  const minutes = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hours > 0) {
    return `${hours} giờ ${minutes} phút`;
  }
  if (minutes > 0) {
    return secs > 0 ? `${minutes} phút ${secs} giây` : `${minutes} phút`;
  }
  return `${secs} giây`;
}

function formatShortDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds || 0));
  const hours = Math.floor(s / 3600);
  const minutes = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hours > 0) return `${hours}h ${minutes}p`;
  if (minutes > 0) return `${minutes}p ${secs}s`;
  return `${secs}s`;
}

function formatRelativeTime(iso: string | null, serverTimeIso?: string): string {
  if (!iso) return 'Chưa ghi nhận';
  const target = Date.parse(iso);
  if (!Number.isFinite(target)) return 'Chưa ghi nhận';
  const now = serverTimeIso ? Date.parse(serverTimeIso) : Date.now();
  const diffSec = Math.max(0, Math.floor((now - target) / 1000));
  if (diffSec < 45) return 'Vừa xong';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)} phút trước`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)} giờ trước`;
  return `${Math.floor(diffSec / 86400)} ngày trước`;
}

function formatExactTime(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

function getRoleMeta(role: UserRole) {
  if (role === 'admin') {
    return {
      label: 'Quản trị',
      badge: 'bg-purple-100 text-purple-800 border-purple-200',
      bar: 'bg-purple-600',
      icon: Shield,
    };
  }
  if (role === 'student') {
    return {
      label: 'Học sinh',
      badge: 'bg-emerald-100 text-emerald-800 border-emerald-200',
      bar: 'bg-emerald-600',
      icon: BookOpen,
    };
  }
  return {
    label: 'Giáo viên',
    badge: 'bg-indigo-100 text-indigo-800 border-indigo-200',
    bar: 'bg-indigo-600',
    icon: GraduationCap,
  };
}

function getActionMeta(action: ActivityActionType) {
  switch (action) {
    case 'login':
      return {
        label: 'Đăng nhập',
        badge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
        icon: LogIn,
      };
    case 'logout':
      return {
        label: 'Đăng xuất',
        badge: 'bg-slate-100 text-slate-700 border-slate-200',
        icon: LogOut,
      };
    case 'exam_generate':
      return {
        label: 'Tạo đề AI',
        badge: 'bg-indigo-50 text-indigo-700 border-indigo-200',
        icon: Sparkles,
      };
    case 'exam_save':
      return {
        label: 'Lưu đề kho',
        badge: 'bg-blue-50 text-blue-700 border-blue-200',
        icon: Save,
      };
    case 'exam_share':
      return {
        label: 'Giao bài QR/Link',
        badge: 'bg-teal-50 text-teal-700 border-teal-200',
        icon: Share2,
      };
    case 'exam_delete':
      return {
        label: 'Xoá đề',
        badge: 'bg-rose-50 text-rose-700 border-rose-200',
        icon: Trash2,
      };
    case 'exam_rename':
      return {
        label: 'Đổi tên đề',
        badge: 'bg-amber-50 text-amber-800 border-amber-200',
        icon: Pencil,
      };
    case 'theory_generate':
      return {
        label: 'Ôn lý thuyết AI',
        badge: 'bg-violet-50 text-violet-700 border-violet-200',
        icon: BookMarked,
      };
    case 'password_change':
      return {
        label: 'Đổi mật khẩu',
        badge: 'bg-orange-50 text-orange-800 border-orange-200',
        icon: KeyRound,
      };
    case 'tab_visit':
    default:
      return {
        label: 'Truy cập mục',
        badge: 'bg-sky-50 text-sky-700 border-sky-200',
        icon: Compass,
      };
  }
}

export const AdminStatsView: React.FC<AdminStatsViewProps> = ({ currentUser, allExams }) => {
  const [stats, setStats] = useState<AdminStatsPayload | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState<'overview' | 'logs'>('overview');

  // Account overview filters
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | UserRole>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'online' | 'offline' | 'locked'>('all');
  const [sortBy, setSortBy] = useState<'online' | 'time' | 'exams' | 'lastSeen'>('online');

  // Teacher log filters
  const [logSearch, setLogSearch] = useState('');
  const [logTeacherFilter, setLogTeacherFilter] = useState<string>('all');
  const [logActionFilter, setLogActionFilter] = useState<'all' | ActivityActionType>('all');

  const fetchStats = useCallback(
    async (silent = false) => {
      if (!currentUser?.id) return;
      if (!silent) setIsLoading(true);
      else setIsRefreshing(true);
      setError(null);

      const res = await safeFetchJson<{
        success: boolean;
        error?: string;
        serverTime?: string;
        onlineThresholdSeconds?: number;
        summary?: AdminStatsPayload['summary'];
        accounts?: AccountStat[];
        teacherLogs?: TeacherLogEntry[];
      }>(`/api/admin/stats?requesterId=${encodeURIComponent(currentUser.id)}`);

      if (!res.ok || !res.data?.success || !res.data.summary || !res.data.accounts) {
        setError(res.data?.error || res.error || 'Chưa thể tải dữ liệu thống kê từ máy chủ.');
      } else {
        setStats({
          serverTime: res.data.serverTime || new Date().toISOString(),
          onlineThresholdSeconds: res.data.onlineThresholdSeconds || 120,
          summary: res.data.summary,
          accounts: res.data.accounts,
          teacherLogs: Array.isArray(res.data.teacherLogs) ? res.data.teacherLogs : [],
        });
      }

      setIsLoading(false);
      setIsRefreshing(false);
    },
    [currentUser?.id]
  );

  useEffect(() => {
    fetchStats(false);
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        fetchStats(true);
      }
    }, 15000);
    return () => window.clearInterval(interval);
  }, [fetchStats]);

  // Merge locally stored exams (if any exist only in browser storage) for accurate saved exam counts
  const mergedData = useMemo(() => {
    if (!stats) return null;

    const localCountByAuthor: Record<string, number> = {};
    for (const exam of allExams || []) {
      const aid = String(exam?.authorId || '').trim();
      if (aid) {
        localCountByAuthor[aid] = (localCountByAuthor[aid] || 0) + 1;
      }
    }

    const accounts = stats.accounts.map((acc) => {
      const savedExamsCount = Math.max(acc.savedExamsCount, localCountByAuthor[acc.id] || 0);
      const totalExamsCreated = Math.max(savedExamsCount, acc.aiExamsGenerated);
      return {
        ...acc,
        savedExamsCount,
        totalExamsCreated,
        logsCount: acc.logsCount || 0,
      };
    });

    const totalSavedExams = Math.max(
      stats.summary.totalSavedExams,
      accounts.reduce((sum, a) => sum + a.savedExamsCount, 0),
      allExams.length
    );
    const totalExamsCreated = Math.max(
      accounts.reduce((sum, a) => sum + a.totalExamsCreated, 0),
      totalSavedExams
    );

    return {
      ...stats,
      accounts,
      summary: {
        ...stats.summary,
        totalSavedExams,
        totalExamsCreated,
        totalTeacherLogs: stats.teacherLogs.length,
      },
    };
  }, [stats, allExams]);

  const teacherAccounts = useMemo(
    () => (mergedData?.accounts || []).filter((a) => a.role === 'teacher'),
    [mergedData]
  );

  const filteredAccounts = useMemo(() => {
    if (!mergedData) return [];
    const q = searchQuery.trim().toLowerCase();
    return mergedData.accounts
      .filter((acc) => {
        if (roleFilter !== 'all' && acc.role !== roleFilter) return false;
        if (statusFilter === 'online' && !acc.isOnline) return false;
        if (statusFilter === 'offline' && (acc.isOnline || acc.status === 'locked')) return false;
        if (statusFilter === 'locked' && acc.status !== 'locked') return false;
        if (q) {
          const hay = `${acc.name} ${acc.username} ${acc.email} ${acc.school}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'time') return b.totalActiveSeconds - a.totalActiveSeconds;
        if (sortBy === 'exams') return b.totalExamsCreated - a.totalExamsCreated;
        if (sortBy === 'lastSeen') {
          const at = a.lastSeenAt ? Date.parse(a.lastSeenAt) : 0;
          const bt = b.lastSeenAt ? Date.parse(b.lastSeenAt) : 0;
          return bt - at;
        }
        if (a.isOnline !== b.isOnline) return a.isOnline ? -1 : 1;
        return b.totalActiveSeconds - a.totalActiveSeconds;
      });
  }, [mergedData, searchQuery, roleFilter, statusFilter, sortBy]);

  const filteredLogs = useMemo(() => {
    if (!mergedData) return [];
    const q = logSearch.trim().toLowerCase();
    return mergedData.teacherLogs.filter((entry) => {
      if (logTeacherFilter !== 'all' && entry.userId !== logTeacherFilter) return false;
      if (logActionFilter !== 'all' && entry.action !== logActionFilter) return false;
      if (q) {
        const actionLabel = getActionMeta(entry.action).label;
        const hay = `${entry.userName} ${entry.username} ${actionLabel} ${entry.detail}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [mergedData, logSearch, logTeacherFilter, logActionFilter]);

  const maxActiveSeconds = useMemo(
    () => Math.max(60, ...(mergedData?.accounts.map((a) => a.totalActiveSeconds) || [60])),
    [mergedData]
  );

  const maxExamsCreated = useMemo(
    () => Math.max(1, ...(mergedData?.accounts.map((a) => a.totalExamsCreated) || [1])),
    [mergedData]
  );

  const topActiveAccount = useMemo(() => {
    if (!mergedData || mergedData.accounts.length === 0) return null;
    return [...mergedData.accounts].sort((a, b) => b.totalActiveSeconds - a.totalActiveSeconds)[0];
  }, [mergedData]);

  const handleOpenTeacherLogs = (userId: string) => {
    setLogTeacherFilter(userId);
    setLogActionFilter('all');
    setLogSearch('');
    setActiveSection('logs');
  };

  const handleExportCsv = () => {
    if (!mergedData) return;
    if (activeSection === 'logs') {
      const headers = [
        'Thời gian',
        'Tên đăng nhập',
        'Họ tên giáo viên',
        'Môn học',
        'Hoạt động',
        'Chi tiết',
      ];
      const rows = filteredLogs.map((entry) => {
        const subjectName = SUBJECTS.find((s) => s.id === entry.subjectId)?.name || '';
        return [
          `"${formatExactTime(entry.createdAt)}"`,
          entry.username,
          `"${entry.userName.replace(/"/g, '""')}"`,
          `"${subjectName}"`,
          `"${getActionMeta(entry.action).label}"`,
          `"${entry.detail.replace(/"/g, '""')}"`,
        ].join(',');
      });
      const csv = '\uFEFF' + [headers.join(','), ...rows].join('\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `nhat_ky_su_dung_giao_vien_${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      return;
    }

    const headers = [
      'Tên đăng nhập',
      'Họ tên',
      'Vai trò',
      'Trạng thái',
      'Đang trực tuyến',
      'Thời gian hoạt động (giây)',
      'Thời gian hoạt động',
      'Số phiên đăng nhập',
      'Hoạt động gần nhất',
      'Đề đã lưu kho',
      'Lượt tạo đề AI',
      'Tổng số đề đã tạo',
      'Số lượt ghi nhận nhật ký',
    ];
    const rows = mergedData.accounts.map((a) => {
      const roleLabel = getRoleMeta(a.role).label;
      return [
        a.username,
        `"${a.name.replace(/"/g, '""')}"`,
        roleLabel,
        a.status === 'locked' ? 'Đã khoá' : 'Đang mở',
        a.isOnline ? 'Có' : 'Không',
        a.totalActiveSeconds,
        `"${formatDuration(a.totalActiveSeconds)}"`,
        a.sessionsCount,
        `"${formatExactTime(a.lastSeenAt) || 'Chưa ghi nhận'}"`,
        a.savedExamsCount,
        a.aiExamsGenerated,
        a.totalExamsCreated,
        a.logsCount,
      ].join(',');
    });
    const csv = '\uFEFF' + [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `thong_ke_he_thong_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (currentUser?.role !== 'admin') {
    return (
      <div className="max-w-xl mx-auto mt-12 p-8 bg-white rounded-2xl border border-rose-200 text-center space-y-2">
        <Lock className="w-10 h-10 text-rose-500 mx-auto" />
        <h2 className="text-lg font-bold text-slate-900">Chỉ dành cho Quản trị viên</h2>
        <p className="text-sm text-slate-600">
          Bạn không có quyền truy cập trang thống kê toàn hệ thống.
        </p>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-12">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-indigo-900 via-purple-900 to-slate-900 rounded-3xl p-6 sm:p-7 text-white shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-xs font-bold text-emerald-300">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>Tự động cập nhật mỗi 15 giây</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight flex items-center gap-2.5">
            <BarChart3 className="w-7 h-7 text-amber-300" />
            <span>Thống Kê Hoạt Động Hệ Thống</span>
          </h1>
          <p className="text-xs sm:text-sm text-indigo-100/90">
            Theo dõi số tài khoản đang hoạt động, thời lượng sử dụng, số đề đã tạo và nhật ký quá trình sử dụng của các tài khoản giáo viên.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => fetchStats(true)}
            disabled={isRefreshing || isLoading}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-xs sm:text-sm font-bold text-white transition-colors disabled:opacity-60"
          >
            <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>Làm mới</span>
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={!mergedData}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-900 text-xs sm:text-sm font-extrabold shadow-sm transition-colors disabled:opacity-50"
          >
            <Download className="w-4 h-4" />
            <span>{activeSection === 'logs' ? 'Xuất nhật ký CSV' : 'Xuất CSV'}</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-center gap-2.5">
          <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {isLoading || !mergedData ? (
        <div className="py-16 bg-white rounded-2xl border border-slate-200 text-center space-y-3">
          <Loader2 className="w-8 h-8 text-indigo-600 animate-spin mx-auto" />
          <p className="text-sm font-semibold text-slate-600">Đang tải số liệu thống kê...</p>
        </div>
      ) : (
        <>
          {/* 4 KPI Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-2xl p-5 border border-emerald-200 shadow-xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wide text-emerald-700">
                  Đang hoạt động
                </span>
                <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <Activity className="w-5 h-5" />
                </div>
              </div>
              <div className="text-3xl font-extrabold text-slate-900 tabular-nums">
                {mergedData.summary.onlineAccounts}
                <span className="text-sm font-semibold text-slate-400 ml-1.5">
                  / {mergedData.summary.totalAccounts} tài khoản
                </span>
              </div>
              <p className="text-xs text-slate-500">
                {mergedData.summary.enabledAccounts} đang mở · {mergedData.summary.lockedAccounts} bị khoá
              </p>
            </div>

            <div className="bg-white rounded-2xl p-5 border border-indigo-200 shadow-xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wide text-indigo-700">
                  Tổng số đề đã tạo
                </span>
                <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                  <FileText className="w-5 h-5" />
                </div>
              </div>
              <div className="text-3xl font-extrabold text-slate-900 tabular-nums">
                {mergedData.summary.totalExamsCreated}
                <span className="text-sm font-semibold text-slate-400 ml-1.5">đề</span>
              </div>
              <p className="text-xs text-slate-500">
                {mergedData.summary.totalSavedExams} đề trong kho · {mergedData.summary.totalAiGeneratedExams} lượt tạo AI
              </p>
            </div>

            <div className="bg-white rounded-2xl p-5 border border-amber-200 shadow-xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wide text-amber-700">
                  Tổng thời gian hoạt động
                </span>
                <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                  <Clock className="w-5 h-5" />
                </div>
              </div>
              <div className="text-2xl sm:text-3xl font-extrabold text-slate-900 tabular-nums">
                {formatShortDuration(mergedData.summary.totalActiveSeconds)}
              </div>
              <p className="text-xs text-slate-500">
                Trung bình{' '}
                {formatShortDuration(
                  mergedData.summary.enabledAccounts > 0
                    ? mergedData.summary.totalActiveSeconds / mergedData.summary.enabledAccounts
                    : 0
                )}
                /tài khoản
              </p>
            </div>

            <div className="bg-white rounded-2xl p-5 border border-purple-200 shadow-xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wide text-purple-700">
                  Hoạt động nhiều nhất
                </span>
                <div className="w-9 h-9 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
                  <Users className="w-5 h-5" />
                </div>
              </div>
              <div className="text-lg font-extrabold text-slate-900 truncate">
                {topActiveAccount ? topActiveAccount.name : '—'}
              </div>
              <p className="text-xs text-slate-500 truncate">
                {topActiveAccount
                  ? `@${topActiveAccount.username} · ${formatDuration(topActiveAccount.totalActiveSeconds)}`
                  : 'Chưa có dữ liệu'}
              </p>
            </div>
          </div>

          {/* Section Switcher: Overview vs Teacher Usage Log */}
          <div className="flex flex-wrap items-center gap-2 bg-white p-1.5 rounded-2xl border border-slate-200 shadow-xs w-fit">
            <button
              type="button"
              onClick={() => setActiveSection('overview')}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all ${
                activeSection === 'overview'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <BarChart3 className="w-4 h-4" />
              <span>Thống kê tài khoản</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveSection('logs')}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all ${
                activeSection === 'logs'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <History className="w-4 h-4" />
              <span>Nhật ký sử dụng giáo viên</span>
              <span
                className={`text-[11px] font-extrabold px-1.5 py-0.5 rounded-full ${
                  activeSection === 'logs'
                    ? 'bg-white/25 text-white'
                    : 'bg-indigo-100 text-indigo-700'
                }`}
              >
                {mergedData.summary.totalTeacherLogs}
              </span>
            </button>
          </div>

          {activeSection === 'overview' ? (
            <>
              {/* Filters Bar */}
              <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="relative flex-1 max-w-md">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Tìm theo tên, tài khoản, email, trường..."
                    className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-400"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={roleFilter}
                    onChange={(e) => setRoleFilter(e.target.value as 'all' | UserRole)}
                    className="px-3 py-2 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                  >
                    <option value="all">Tất cả vai trò</option>
                    <option value="admin">Quản trị viên</option>
                    <option value="teacher">Giáo viên</option>
                    <option value="student">Học sinh</option>
                  </select>

                  <select
                    value={statusFilter}
                    onChange={(e) =>
                      setStatusFilter(e.target.value as 'all' | 'online' | 'offline' | 'locked')
                    }
                    className="px-3 py-2 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                  >
                    <option value="all">Mọi trạng thái</option>
                    <option value="online">Đang trực tuyến</option>
                    <option value="offline">Ngoại tuyến</option>
                    <option value="locked">Đã bị khoá</option>
                  </select>

                  <div className="inline-flex items-center gap-1.5 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl">
                    <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
                    <select
                      value={sortBy}
                      onChange={(e) =>
                        setSortBy(e.target.value as 'online' | 'time' | 'exams' | 'lastSeen')
                      }
                      className="text-xs font-semibold bg-transparent text-slate-700 focus:outline-none"
                    >
                      <option value="online">Ưu tiên đang online</option>
                      <option value="time">Thời gian hoạt động</option>
                      <option value="exams">Số đề đã tạo</option>
                      <option value="lastSeen">Hoạt động gần nhất</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Visual Comparison Bars */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-3">
                  <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2 uppercase tracking-wide">
                    <Clock className="w-4 h-4 text-amber-600" />
                    <span>So sánh thời gian hoạt động</span>
                  </h2>
                  <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
                    {[...mergedData.accounts]
                      .sort((a, b) => b.totalActiveSeconds - a.totalActiveSeconds)
                      .slice(0, 8)
                      .map((acc) => {
                        const pct = Math.max(
                          acc.totalActiveSeconds > 0 ? 4 : 0,
                          Math.round((acc.totalActiveSeconds / maxActiveSeconds) * 100)
                        );
                        const meta = getRoleMeta(acc.role);
                        return (
                          <div key={acc.id} className="space-y-1">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-semibold text-slate-800 truncate max-w-[60%]">
                                {acc.name}{' '}
                                <span className="text-slate-400 font-normal">@{acc.username}</span>
                              </span>
                              <span className="font-mono font-bold text-slate-700">
                                {formatShortDuration(acc.totalActiveSeconds)}
                              </span>
                            </div>
                            <div className="h-2.5 w-full bg-slate-100 rounded-full overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all duration-500 ${meta.bar}`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                  </div>
                </div>

                <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-3">
                  <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2 uppercase tracking-wide">
                    <FileText className="w-4 h-4 text-indigo-600" />
                    <span>Số đề đã tạo theo tài khoản</span>
                  </h2>
                  <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
                    {[...mergedData.accounts]
                      .sort((a, b) => b.totalExamsCreated - a.totalExamsCreated)
                      .slice(0, 8)
                      .map((acc) => {
                        const pct = Math.max(
                          acc.totalExamsCreated > 0 ? 6 : 0,
                          Math.round((acc.totalExamsCreated / maxExamsCreated) * 100)
                        );
                        return (
                          <div key={acc.id} className="space-y-1">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-semibold text-slate-800 truncate max-w-[60%]">
                                {acc.name}{' '}
                                <span className="text-slate-400 font-normal">@{acc.username}</span>
                              </span>
                              <span className="font-mono font-bold text-indigo-700">
                                {acc.totalExamsCreated} đề
                              </span>
                            </div>
                            <div className="h-2.5 w-full bg-slate-100 rounded-full overflow-hidden">
                              <div
                                className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-blue-500 transition-all duration-500"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                  </div>
                </div>
              </div>

              {/* Detailed Account Statistics Table */}
              <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2 bg-slate-50/60">
                  <h2 className="text-sm font-extrabold text-slate-900">
                    Chi tiết từng tài khoản ({filteredAccounts.length})
                  </h2>
                  <span className="text-[11px] text-slate-500">
                    Cập nhật lúc: {formatExactTime(mergedData.serverTime)}
                  </span>
                </div>

                {filteredAccounts.length === 0 ? (
                  <div className="p-10 text-center text-sm text-slate-500">
                    Không tìm thấy tài khoản nào phù hợp bộ lọc.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                          <th className="py-3 px-4">Tài khoản</th>
                          <th className="py-3 px-4">Vai trò</th>
                          <th className="py-3 px-4">Trạng thái</th>
                          <th className="py-3 px-4">Thời gian hoạt động</th>
                          <th className="py-3 px-4">Hoạt động gần nhất</th>
                          <th className="py-3 px-4 text-right">Số đề đã tạo</th>
                          <th className="py-3 px-4 text-right">Nhật ký</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                        {filteredAccounts.map((acc) => {
                          const roleMeta = getRoleMeta(acc.role);
                          const RoleIcon = roleMeta.icon;
                          const subjectName = SUBJECTS.find((s) => s.id === acc.subjectId)?.name;
                          const timePct = Math.round((acc.totalActiveSeconds / maxActiveSeconds) * 100);

                          return (
                            <tr key={acc.id} className="hover:bg-slate-50/70 transition-colors">
                              <td className="py-3.5 px-4">
                                <div className="font-bold text-slate-900">{acc.name}</div>
                                <div className="text-xs text-slate-500 flex flex-wrap items-center gap-1.5 mt-0.5">
                                  <span className="font-mono">@{acc.username}</span>
                                  {subjectName && acc.role === 'teacher' && (
                                    <>
                                      <span>·</span>
                                      <span>{subjectName}</span>
                                    </>
                                  )}
                                </div>
                              </td>

                              <td className="py-3.5 px-4">
                                <span
                                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold border ${roleMeta.badge}`}
                                >
                                  <RoleIcon className="w-3 h-3" />
                                  <span>{roleMeta.label}</span>
                                </span>
                              </td>

                              <td className="py-3.5 px-4">
                                {acc.status === 'locked' ? (
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                                    <Lock className="w-3 h-3" />
                                    <span>Đã khoá</span>
                                  </span>
                                ) : acc.isOnline ? (
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                                    <span>Đang hoạt động</span>
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-600 border border-slate-200">
                                    <span className="w-2 h-2 rounded-full bg-slate-400" />
                                    <span>Ngoại tuyến</span>
                                  </span>
                                )}
                              </td>

                              <td className="py-3.5 px-4 min-w-[180px]">
                                <div className="font-bold text-slate-900 tabular-nums">
                                  {formatDuration(acc.totalActiveSeconds)}
                                </div>
                                <div className="mt-1 h-1.5 w-32 bg-slate-100 rounded-full overflow-hidden">
                                  <div
                                    className={`h-full rounded-full ${roleMeta.bar}`}
                                    style={{ width: `${Math.max(acc.totalActiveSeconds > 0 ? 5 : 0, timePct)}%` }}
                                  />
                                </div>
                                <div className="text-[11px] text-slate-500 mt-0.5">
                                  {acc.sessionsCount} phiên đăng nhập
                                </div>
                              </td>

                              <td className="py-3.5 px-4">
                                <div className="font-semibold text-slate-800">
                                  {formatRelativeTime(acc.lastSeenAt, mergedData.serverTime)}
                                </div>
                                {acc.lastSeenAt && (
                                  <div className="text-[11px] text-slate-400 mt-0.5">
                                    {formatExactTime(acc.lastSeenAt)}
                                  </div>
                                )}
                              </td>

                              <td className="py-3.5 px-4 text-right">
                                <div className="font-extrabold text-indigo-700 text-base tabular-nums">
                                  {acc.totalExamsCreated}
                                </div>
                                <div className="text-[11px] text-slate-500 whitespace-nowrap">
                                  {acc.savedExamsCount} lưu · {acc.aiExamsGenerated} AI
                                </div>
                              </td>

                              <td className="py-3.5 px-4 text-right">
                                {acc.role === 'teacher' ? (
                                  <button
                                    type="button"
                                    onClick={() => handleOpenTeacherLogs(acc.id)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 transition-colors whitespace-nowrap"
                                  >
                                    <History className="w-3 h-3" />
                                    <span>Xem ({acc.logsCount})</span>
                                  </button>
                                ) : (
                                  <span className="text-xs text-slate-300">—</span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          ) : (
            /* Teacher Usage History Log Tab */
            <div className="space-y-4">
              {/* Log Filters */}
              <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="relative flex-1 max-w-md">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={logSearch}
                    onChange={(e) => setLogSearch(e.target.value)}
                    placeholder="Tìm tên giáo viên, tên đề, bài học, thao tác..."
                    className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-400"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={logTeacherFilter}
                    onChange={(e) => setLogTeacherFilter(e.target.value)}
                    className="px-3 py-2 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                  >
                    <option value="all">Tất cả giáo viên ({teacherAccounts.length})</option>
                    {teacherAccounts.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name} (@{t.username})
                      </option>
                    ))}
                  </select>

                  <select
                    value={logActionFilter}
                    onChange={(e) =>
                      setLogActionFilter(e.target.value as 'all' | ActivityActionType)
                    }
                    className="px-3 py-2 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                  >
                    <option value="all">Tất cả thao tác</option>
                    <option value="login">Đăng nhập</option>
                    <option value="logout">Đăng xuất</option>
                    <option value="tab_visit">Truy cập mục</option>
                    <option value="exam_generate">Tạo đề AI</option>
                    <option value="exam_save">Lưu đề vào kho</option>
                    <option value="exam_share">Giao bài QR / Link</option>
                    <option value="exam_rename">Đổi tên đề</option>
                    <option value="exam_delete">Xoá đề</option>
                    <option value="theory_generate">Ôn lý thuyết AI</option>
                    <option value="password_change">Đổi mật khẩu</option>
                  </select>
                </div>
              </div>

              {/* Chronological Log Table */}
              <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2 bg-slate-50/60">
                  <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                    <History className="w-4 h-4 text-indigo-600" />
                    <span>Nhật ký quá trình sử dụng của giáo viên ({filteredLogs.length})</span>
                  </h2>
                  <span className="text-[11px] text-slate-500">
                    Ghi nhận tối đa 300 hoạt động gần nhất
                  </span>
                </div>

                {filteredLogs.length === 0 ? (
                  <div className="p-12 text-center space-y-2">
                    <History className="w-10 h-10 text-slate-300 mx-auto" />
                    <div className="text-sm font-bold text-slate-700">
                      Chưa có nhật ký sử dụng phù hợp
                    </div>
                    <p className="text-xs text-slate-500 max-w-md mx-auto">
                      Khi tài khoản giáo viên đăng nhập, chuyển mục, tạo đề AI, lưu/chia sẻ/xoá đề hoặc tạo tóm tắt lý thuyết, mọi thao tác sẽ tự động được ghi lại tại đây.
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                          <th className="py-3 px-4 whitespace-nowrap">Thời gian</th>
                          <th className="py-3 px-4">Giáo viên</th>
                          <th className="py-3 px-4 whitespace-nowrap">Thao tác</th>
                          <th className="py-3 px-4">Chi tiết quá trình sử dụng</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                        {filteredLogs.map((entry) => {
                          const meta = getActionMeta(entry.action);
                          const ActionIcon = meta.icon;
                          const subjectName = SUBJECTS.find((s) => s.id === entry.subjectId)?.name;

                          return (
                            <tr key={entry.id} className="hover:bg-slate-50/70 transition-colors">
                              <td className="py-3 px-4 whitespace-nowrap">
                                <div className="font-semibold text-slate-800">
                                  {formatRelativeTime(entry.createdAt, mergedData.serverTime)}
                                </div>
                                <div className="text-[11px] text-slate-400 font-mono">
                                  {formatExactTime(entry.createdAt)}
                                </div>
                              </td>

                              <td className="py-3 px-4">
                                <div className="font-bold text-slate-900">{entry.userName}</div>
                                <div className="text-[11px] text-slate-500">
                                  @{entry.username}
                                  {subjectName ? ` · ${subjectName}` : ''}
                                </div>
                              </td>

                              <td className="py-3 px-4 whitespace-nowrap">
                                <span
                                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border ${meta.badge}`}
                                >
                                  <ActionIcon className="w-3 h-3" />
                                  <span>{meta.label}</span>
                                </span>
                              </td>

                              <td className="py-3 px-4 text-slate-700 leading-snug">
                                {entry.detail}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
