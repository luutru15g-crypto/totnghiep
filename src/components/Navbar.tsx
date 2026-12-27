import React, { useState, useRef, useEffect } from 'react';
import {
  GraduationCap,
  Sparkles,
  BookOpen,
  BookMarked,
  Award,
  Shield,
  User as UserIcon,
  ChevronDown,
  UserPlus,
  LogIn,
  LogOut,
  Users,
  School,
  Check,
  KeyRound,
  Lock,
  BarChart3,
} from 'lucide-react';
import { User } from '../types/auth';

export type NavTab = 'exams' | 'ai-generator' | 'theory' | 'teachers' | 'stats';

interface NavbarProps {
  currentTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  examsCount: number;
  teachersCount?: number;
  currentUser: User | null;
  onOpenAuthModal: (mode: 'login' | 'register') => void;
  onOpenUserManagement: () => void;
  onSwitchUser: (userId: string) => void;
  onLogout?: () => void;
  onOpenChangePassword?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentTab,
  onSelectTab,
  examsCount,
  teachersCount,
  currentUser,
  onOpenAuthModal,
  onOpenUserManagement,
  onSwitchUser,
  onLogout,
  onOpenChangePassword,
}) => {
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close dropdown on outside click
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setProfileDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const isAdmin = currentUser?.role === 'admin';
  const isStudent =
    currentUser?.role === 'student' ||
    currentUser?.id === 'u_hocsinh' ||
    currentUser?.username?.toLowerCase() === 'hocsinh';

  return (
    <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-md border-b border-slate-200 shadow-xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Brand Logo & Name */}
          <div
            onClick={() => onSelectTab(isStudent ? 'theory' : 'exams')}
            className="flex items-center gap-3 cursor-pointer group"
          >
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-600 via-indigo-700 to-blue-600 flex items-center justify-center text-white shadow-md shadow-indigo-200 group-hover:scale-105 transition-transform">
              <GraduationCap className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-base sm:text-xl tracking-tight text-slate-900 group-hover:text-indigo-600 transition-colors">
                  ÔN TỐT NGHIỆP - THPT TỊNH BIÊN
                </span>
                <span className="text-[10px] font-bold tracking-wider px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700 border border-indigo-200/60 hidden sm:inline-block">
                  Quản trị: Mai Thanh Vũ
                </span>
              </div>
              <p className="text-xs text-slate-500 font-medium">
                Nền tảng luyện đề &amp; khảo thí thông minh
              </p>
            </div>
          </div>

          {/* Navigation Items */}
          <nav className="hidden md:flex items-center gap-1">
            {!isStudent && (
              <button
                onClick={() => onSelectTab('exams')}
                className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-semibold transition-all ${
                  currentTab === 'exams'
                    ? 'bg-indigo-50 text-indigo-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <BookOpen className="w-4 h-4" />
                <span>Kho Đề Thi</span>
                <span className="text-xs px-1.5 py-0.2 rounded-full bg-slate-200/80 text-slate-700">
                  {examsCount}
                </span>
              </button>
            )}

            <button
              onClick={() => onSelectTab('ai-generator')}
              className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-semibold transition-all relative ${
                currentTab === 'ai-generator'
                  ? 'bg-gradient-to-r from-indigo-600 to-blue-600 text-white shadow-sm shadow-indigo-300'
                  : 'text-indigo-700 bg-indigo-50/70 hover:bg-indigo-100/80'
              }`}
            >
              <Sparkles className="w-4 h-4 text-amber-300 animate-pulse" />
              <span>{isStudent ? 'Tạo Đề AI' : '1/ Tạo Đề AI'}</span>
              <span className="text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded bg-amber-400 text-slate-900 ml-0.5">
                AI
              </span>
            </button>

            <button
              onClick={() => onSelectTab('theory')}
              className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-semibold transition-all ${
                currentTab === 'theory'
                  ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-sm shadow-emerald-300'
                  : 'text-emerald-800 bg-emerald-50/80 hover:bg-emerald-100 border border-emerald-200/70'
              }`}
            >
              <BookMarked className="w-4 h-4" />
              <span>Ôn Lý Thuyết</span>
            </button>

            {/* DEDICATED TEACHER MANAGEMENT & STATS TABS FOR ADMIN */}
            {isAdmin && (
              <>
                <button
                  onClick={() => onSelectTab('teachers')}
                  className={`flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-sm font-semibold transition-all whitespace-nowrap ${
                    currentTab === 'teachers'
                      ? 'bg-gradient-to-r from-purple-700 to-indigo-700 text-white shadow-sm shadow-purple-300'
                      : 'text-purple-700 bg-purple-50/80 hover:bg-purple-100 border border-purple-200/70'
                  }`}
                >
                  <Users className={`w-4 h-4 ${currentTab === 'teachers' ? 'text-white' : 'text-purple-600'}`} />
                  <span>Giáo Viên</span>
                  {teachersCount !== undefined && (
                    <span
                      className={`text-xs px-1.5 py-0.2 rounded-full font-bold ${
                        currentTab === 'teachers' ? 'bg-purple-900 text-white' : 'bg-purple-200 text-purple-900'
                      }`}
                    >
                      {teachersCount}
                    </span>
                  )}
                </button>

                <button
                  onClick={() => onSelectTab('stats')}
                  className={`flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-sm font-semibold transition-all whitespace-nowrap ${
                    currentTab === 'stats'
                      ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-sm shadow-amber-300'
                      : 'text-amber-800 bg-amber-50/90 hover:bg-amber-100 border border-amber-200/80'
                  }`}
                >
                  <BarChart3 className={`w-4 h-4 ${currentTab === 'stats' ? 'text-white' : 'text-amber-600'}`} />
                  <span>Thống Kê</span>
                </button>
              </>
            )}
          </nav>

          {/* User Profile & Role Area */}
          <div className="flex items-center gap-2.5 relative" ref={dropdownRef}>
            {/* User Profile Pill */}
            <button
              type="button"
              onClick={() => setProfileDropdownOpen(!profileDropdownOpen)}
              className={`flex items-center gap-2 px-2.5 py-1.5 rounded-xl border transition-all text-left ${
                isAdmin
                  ? 'bg-purple-50/70 border-purple-300 hover:bg-purple-100/80 text-purple-950'
                  : 'bg-slate-50 border-slate-200 hover:bg-slate-100 text-slate-900'
              }`}
            >
              <div
                className={`w-7 h-7 rounded-lg flex items-center justify-center font-bold text-xs text-white shrink-0 ${
                  isAdmin
                    ? 'bg-gradient-to-tr from-purple-600 to-indigo-600 shadow-xs'
                    : isStudent
                    ? 'bg-gradient-to-tr from-emerald-600 to-teal-600 shadow-xs'
                    : 'bg-gradient-to-tr from-blue-600 to-indigo-600 shadow-xs'
                }`}
              >
                {currentUser?.name ? currentUser.name.charAt(0) : 'U'}
              </div>

              <div className="hidden sm:block text-left">
                <div className="text-xs font-bold truncate max-w-[130px] leading-tight">
                  {currentUser?.name || 'Tài khoản'}
                </div>
                <div className="flex items-center gap-1">
                  {isAdmin ? (
                    <span className="text-[10px] font-bold text-purple-700 flex items-center gap-0.5">
                      <Shield className="w-2.5 h-2.5" /> Quản trị viên
                    </span>
                  ) : isStudent ? (
                    <span className="text-[10px] font-bold text-emerald-700 flex items-center gap-0.5">
                      <BookMarked className="w-2.5 h-2.5" /> Học sinh
                    </span>
                  ) : (
                    <span className="text-[10px] font-semibold text-blue-700 flex items-center gap-0.5">
                      <GraduationCap className="w-2.5 h-2.5" /> Giáo viên
                    </span>
                  )}
                </div>
              </div>

              <ChevronDown className="w-3.5 h-3.5 text-slate-400 ml-0.5" />
            </button>

            {/* Profile Dropdown Menu */}
            {profileDropdownOpen && (
              <div className="absolute right-0 top-12 mt-1 w-72 rounded-2xl bg-white shadow-xl border border-slate-200 p-2 z-50 text-xs animate-in fade-in slide-in-from-top-2 duration-150">
                {/* User Info Header */}
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 mb-2">
                  <div className="flex items-center gap-2.5 mb-1.5">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-sm text-white shrink-0 ${
                        isAdmin
                          ? 'bg-gradient-to-tr from-purple-600 to-indigo-600'
                          : 'bg-gradient-to-tr from-blue-600 to-indigo-600'
                      }`}
                    >
                      {currentUser?.name ? currentUser.name.charAt(0) : 'U'}
                    </div>
                    <div>
                      <div className="font-bold text-slate-900 leading-tight">
                        {currentUser?.name}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        @{currentUser?.username}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-1 border-t border-slate-200/60 mt-1.5">
                    <span className="text-[11px] text-slate-600 flex items-center gap-1">
                      {isAdmin ? <Shield className="w-3 h-3 text-purple-600" /> : <School className="w-3 h-3 text-blue-600" />}
                      {currentUser?.school || (isAdmin ? 'Ban Quản Trị' : 'Trường THPT')}
                    </span>
                    <span
                      className={`text-[9px] font-bold px-1.5 py-0.5 rounded uppercase ${
                        isAdmin
                          ? 'bg-purple-100 text-purple-700'
                          : isStudent
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-blue-100 text-blue-700'
                      }`}
                    >
                      {isAdmin ? 'Quản Trị' : isStudent ? 'Học Sinh' : 'Giáo Viên'}
                    </span>
                  </div>
                </div>

                {/* If Admin: Quick Link to User Management & Stats */}
                {isAdmin && (
                  <div className="space-y-1 mb-1.5">
                    <button
                      onClick={() => {
                        setProfileDropdownOpen(false);
                        onSelectTab('stats');
                      }}
                      className="w-full flex items-center gap-2 p-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 font-bold transition-colors border border-amber-200"
                    >
                      <BarChart3 className="w-4 h-4 text-amber-600" />
                      <span>Thống Kê Hoạt Động Hệ Thống</span>
                    </button>

                    <button
                      onClick={() => {
                        setProfileDropdownOpen(false);
                        onSelectTab('teachers');
                      }}
                      className="w-full flex items-center gap-2 p-2.5 rounded-xl bg-purple-50 hover:bg-purple-100 text-purple-800 font-bold transition-colors border border-purple-200"
                    >
                      <Users className="w-4 h-4 text-purple-600" />
                      <span>Quản Lý Danh Sách Giáo Viên</span>
                    </button>
                  </div>
                )}



                {/* Account Actions */}
                <div className="pt-1.5 mt-1 border-t border-slate-100 space-y-0.5">
                  {isStudent ? (
                    <div
                      className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-slate-50 text-slate-400 cursor-not-allowed select-none"
                      title="Tài khoản học sinh đã bị khoá tính năng đổi mật khẩu"
                    >
                      <span className="flex items-center gap-2">
                        <Lock className="w-3.5 h-3.5 text-slate-400" />
                        <span className="font-medium">Đổi mật khẩu</span>
                      </span>
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-200 text-slate-600">
                        Đã khoá
                      </span>
                    </div>
                  ) : (
                    <button
                      onClick={() => {
                        setProfileDropdownOpen(false);
                        onOpenChangePassword?.();
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-amber-50 text-slate-800 hover:text-amber-900 transition-colors font-medium"
                    >
                      <KeyRound className="w-3.5 h-3.5 text-amber-600" />
                      <span>Đổi mật khẩu tài khoản</span>
                    </button>
                  )}



                  <button
                    onClick={() => {
                      setProfileDropdownOpen(false);
                      onOpenAuthModal('login');
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-slate-100 text-slate-700 transition-colors"
                  >
                    <LogIn className="w-3.5 h-3.5 text-indigo-600" />
                    <span>Đăng nhập tài khoản khác</span>
                  </button>

                  <button
                    onClick={() => {
                      setProfileDropdownOpen(false);
                      onLogout?.();
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-rose-50 text-rose-600 transition-colors font-semibold border-t border-slate-100 mt-1"
                  >
                    <LogOut className="w-3.5 h-3.5 text-rose-600" />
                    <span>Đăng xuất khỏi hệ thống</span>
                  </button>
                </div>
              </div>
            )}

            {/* Direct Logout Button on desktop navbar */}
            <button
              type="button"
              onClick={onLogout}
              className="hidden lg:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-rose-50 text-slate-700 hover:text-rose-600 border border-slate-200 hover:border-rose-200 text-xs font-semibold transition-all shadow-2xs"
              title="Đăng xuất thoát khỏi hệ thống"
            >
              <LogOut className="w-3.5 h-3.5 text-rose-500" />
              <span>Đăng xuất</span>
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Navigation bar */}
      <div className="md:hidden border-t border-slate-100 px-2 py-2 flex items-center justify-around overflow-x-auto gap-1 bg-slate-50">
        {!isStudent && (
          <button
            onClick={() => onSelectTab('exams')}
            className={`flex flex-col items-center py-1 px-2 text-[11px] font-medium rounded ${
              currentTab === 'exams' ? 'text-indigo-600 font-bold' : 'text-slate-600'
            }`}
          >
            <BookOpen className="w-4 h-4 mb-0.5" />
            <span>Kho Đề</span>
          </button>
        )}
        <button
          onClick={() => onSelectTab('ai-generator')}
          className={`flex flex-col items-center py-1 px-2 text-[11px] font-medium rounded ${
            currentTab === 'ai-generator' ? 'text-indigo-600 font-bold' : 'text-slate-600'
          }`}
        >
          <Sparkles className="w-4 h-4 mb-0.5 text-amber-500" />
          <span>Tạo Đề AI</span>
        </button>
        <button
          onClick={() => onSelectTab('theory')}
          className={`flex flex-col items-center py-1 px-2 text-[11px] font-medium rounded ${
            currentTab === 'theory' ? 'text-emerald-700 font-bold' : 'text-slate-600'
          }`}
        >
          <BookMarked className="w-4 h-4 mb-0.5 text-emerald-600" />
          <span>Lý Thuyết</span>
        </button>
        {isAdmin && (
          <>
            <button
              onClick={() => onSelectTab('teachers')}
              className={`flex flex-col items-center py-1 px-2 text-[11px] font-bold rounded ${
                currentTab === 'teachers' ? 'text-purple-700 font-extrabold bg-purple-100' : 'text-purple-700 bg-purple-50'
              }`}
            >
              <Users className="w-4 h-4 mb-0.5" />
              <span>Giáo Viên</span>
            </button>
            <button
              onClick={() => onSelectTab('stats')}
              className={`flex flex-col items-center py-1 px-2 text-[11px] font-bold rounded ${
                currentTab === 'stats' ? 'text-amber-800 font-extrabold bg-amber-100' : 'text-amber-800 bg-amber-50'
              }`}
            >
              <BarChart3 className="w-4 h-4 mb-0.5" />
              <span>Thống Kê</span>
            </button>
          </>
        )}
        {!isStudent && (
          <button
            onClick={onOpenChangePassword}
            className="flex flex-col items-center py-1 px-2 text-[11px] font-medium text-amber-700 rounded"
            title="Đổi mật khẩu"
          >
            <KeyRound className="w-4 h-4 mb-0.5 text-amber-600" />
            <span>Đổi MK</span>
          </button>
        )}
        <button
          onClick={onLogout}
          className="flex flex-col items-center py-1 px-2 text-[11px] font-medium text-rose-600 rounded"
          title="Đăng xuất khỏi hệ thống"
        >
          <LogOut className="w-4 h-4 mb-0.5 text-rose-600" />
          <span>Thoát</span>
        </button>
      </div>
    </header>
  );
};
