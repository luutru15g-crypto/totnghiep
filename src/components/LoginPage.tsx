import React, { useState, useEffect } from 'react';
import {
  GraduationCap,
  Shield,
  User as UserIcon,
  Lock,
  CheckCircle2,
  AlertCircle,
  LogIn,
  Eye,
  EyeOff,
  Sparkles,
  ShieldCheck,
  QrCode,
  Play,
  Loader2,
} from 'lucide-react';
import { User } from '../types/auth';
import { authService } from '../services/authService';

interface LoginPageProps {
  onLoginSuccess: (user: User) => void;
  onEnterStudentRoom?: (examCodeOrId: string) => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({ onLoginSuccess, onEnterStudentRoom }) => {
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState<boolean>(false);

  // Login form state
  const [loginUsername, setLoginUsername] = useState<string>('');
  const [loginPassword, setLoginPassword] = useState<string>('');
  const [showPassword, setShowPassword] = useState<boolean>(false);

  // Student quick-entry state
  const [studentExamCode, setStudentExamCode] = useState<string>('');

  // Pre-sync user accounts from server on login screen mount
  useEffect(() => {
    authService.syncUsersFromServer().catch(() => {});
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (!loginUsername.trim()) {
      setError('Vui lòng nhập tên đăng nhập hoặc email.');
      return;
    }

    setIsLoggingIn(true);
    try {
      const res = await authService.loginAsync(loginUsername, loginPassword);
      if (res.success && res.user) {
        setSuccessMsg(`Đăng nhập thành công! Chào mừng ${res.user.name}`);
        setTimeout(() => {
          onLoginSuccess(res.user!);
        }, 250);
      } else {
        setError(res.error || 'Tên đăng nhập hoặc mật khẩu không chính xác.');
      }
    } catch {
      setError('Có lỗi xảy ra khi đăng nhập. Vui lòng thử lại.');
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleEnterStudentPortal = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = studentExamCode.trim();
    if (!cleaned) {
      setError('Vui lòng nhập Mã đề thi (VD: 101, 501) hoặc dán đường dẫn bài thi do giáo viên gửi.');
      return;
    }
    // Extract examId if the student pasted a full URL
    let codeOrId = cleaned;
    try {
      if (cleaned.includes('examId=')) {
        const url = new URL(cleaned.startsWith('http') ? cleaned : `https://example.com/${cleaned}`);
        codeOrId = url.searchParams.get('examId') || cleaned;
      }
    } catch {
      // ignore URL parse error
    }
    if (onEnterStudentRoom) {
      onEnterStudentRoom(codeOrId);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-slate-100 flex flex-col font-sans antialiased selection:bg-indigo-500 selection:text-white">
      {/* Top National Header Bar */}
      <header className="border-b border-indigo-900/60 bg-slate-950/70 backdrop-blur-md px-4 sm:px-8 py-4 sticky top-0 z-20">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-500 via-indigo-600 to-blue-500 flex items-center justify-center text-white shadow-lg shadow-indigo-500/30">
              <GraduationCap className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-base sm:text-lg tracking-tight text-white">
                  ÔN TỐT NGHIỆP - THPT TỊNH BIÊN
                </span>
              </div>
              <p className="text-xs text-indigo-200/80">
                Cổng đăng nhập khảo thí &amp; biên soạn đề thi trực tuyến
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs text-indigo-200">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-950 border border-indigo-800 text-[11px] font-semibold">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              Quản trị: Mai Thanh Vũ
            </span>
          </div>
        </div>
      </header>

      {/* Main Login Body */}
      <main className="flex-1 flex flex-col justify-center px-4 sm:px-6 lg:px-8 py-8 sm:py-12 max-w-5xl mx-auto w-full">
        {/* Title & Welcome Message */}
        <div className="text-center max-w-2xl mx-auto mb-8 space-y-3">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-indigo-500/20 border border-indigo-400/30 text-amber-300 text-xs font-bold">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Chuẩn cấu trúc khảo thí mới: 3 phần (Trắc nghiệm, Đúng/Sai, Trả lời ngắn)</span>
          </div>
          <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-white leading-tight">
            ĐĂNG NHẬP VÀ TRẢI NGHIỆM
          </h1>
          <p className="text-xs sm:text-sm text-indigo-200/80 max-w-xl mx-auto leading-relaxed">
            Hệ thống phân quyền theo vai trò: <strong>Quản trị viên</strong> toàn quyền khởi tạo và quản lý danh sách giáo viên; <strong>Giáo viên</strong> có đầy đủ chức năng sư phạm trong không gian làm việc độc lập, bảo mật.
          </p>
        </div>

        {/* Main Authentication Card (Direct login form, no tabs) */}
        <div className="max-w-lg mx-auto w-full bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden text-slate-900">
          {/* Card Header */}
          <div className="bg-slate-950 text-white p-5 sm:p-6 flex items-center justify-between border-b border-slate-800">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center text-white shadow-md shadow-indigo-600/30">
                <LogIn className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base sm:text-lg font-bold text-white">
                  Đăng Nhập Tài Khoản
                </h2>
                <p className="text-xs text-indigo-200/80">
                  Dành cho Quản trị viên, Giáo viên và Học sinh được cấp tài khoản
                </p>
              </div>
            </div>
            <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-400/30">
              Bảo Mật
            </span>
          </div>

          <div className="p-6 sm:p-8 space-y-5">
            {/* Alert Message */}
            {error && (
              <div className="flex items-center gap-2.5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium animate-in fade-in">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                <span>{error}</span>
              </div>
            )}

            {successMsg && (
              <div className="flex items-center gap-2.5 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-medium animate-in fade-in">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
                <span>{successMsg}</span>
              </div>
            )}

            {/* Login Form */}
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Tên đăng nhập (Username) hoặc Email
                </label>
                <div className="relative">
                  <UserIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={loginUsername}
                    onChange={(e) => setLoginUsername(e.target.value)}
                    placeholder="Nhập tên đăng nhập (admin, gv_tinhoc, gv_toan...) hoặc email"
                    autoComplete="username"
                    className="w-full pl-10 pr-3 py-2.5 text-sm rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 transition-colors"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Mật khẩu
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="Nhập mật khẩu (ví dụ: admin hoặc 123)"
                    autoComplete="current-password"
                    className="w-full pl-10 pr-10 py-2.5 text-sm rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoggingIn}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 text-white font-bold text-sm shadow-md shadow-indigo-300 flex items-center justify-center gap-2 transition-all hover:scale-[1.01] disabled:opacity-70"
              >
                {isLoggingIn ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Đang Xác Thực Tài Khoản...</span>
                  </>
                ) : (
                  <>
                    <LogIn className="w-4 h-4" />
                    <span>Đăng Nhập Vào Hệ Thống</span>
                  </>
                )}
              </button>

              {/* Policy note regarding Teacher Accounts */}
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-600 text-xs leading-relaxed space-y-1.5 mt-2">
                <div className="font-semibold text-slate-800 flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5 text-indigo-600" />
                  <span>Quy định phân quyền &amp; cấp tài khoản:</span>
                </div>
                <p>
                  Tài khoản giáo viên do <strong>Quản trị viên (Admin)</strong> trực tiếp khởi tạo và quản lý trong danh sách giáo viên. Mỗi giáo viên sở hữu một không gian làm việc riêng biệt.
                </p>
                <div className="pt-1 border-t border-slate-200/70 text-[11px] text-slate-500 space-y-0.5">
                  <p>• Quản trị: <code className="font-bold text-indigo-700 bg-white border border-slate-200 px-1 py-0.5 rounded">admin</code> / MK: <code className="font-bold text-indigo-700 bg-white border border-slate-200 px-1 py-0.5 rounded">admin</code></p>
                  <p>• Giáo viên mẫu: <code className="font-bold text-indigo-700 bg-white border border-slate-200 px-1 py-0.5 rounded">gv_tinhoc</code> hoặc <code className="font-bold text-indigo-700 bg-white border border-slate-200 px-1 py-0.5 rounded">gv_toan</code> / MK: <code className="font-bold text-indigo-700 bg-white border border-slate-200 px-1 py-0.5 rounded">123</code></p>
                  <p>• Học sinh (Ôn lý thuyết &amp; Tạo đề AI): <code className="font-bold text-emerald-700 bg-white border border-emerald-200 px-1 py-0.5 rounded">hocsinh</code> / MK: <code className="font-bold text-emerald-700 bg-white border border-emerald-200 px-1 py-0.5 rounded">123</code></p>
                </div>
              </div>
            </form>

            {/* Student Exam Entry Box (No Account Needed) */}
            {onEnterStudentRoom && (
              <div className="pt-4 border-t border-slate-200">
                <form onSubmit={handleEnterStudentPortal} className="p-4 rounded-2xl bg-emerald-50/80 border border-emerald-200 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold text-emerald-900 flex items-center gap-1.5">
                      <QrCode className="w-4 h-4 text-emerald-600" />
                      <span>Dành Cho Học Sinh: Vào Phòng Thi Bằng Mã Đề / Link</span>
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-200/70 text-emerald-900">
                      Không cần TK
                    </span>
                  </div>
                  <p className="text-[11px] text-emerald-800 leading-relaxed">
                    Học sinh quét <strong>Mã QR</strong>, mở <strong>Link</strong> giáo viên gửi hoặc nhập trực tiếp <strong>Mã đề thi</strong> (VD: <code className="font-bold">101</code>, <code className="font-bold">501</code>) để làm bài và nộp điểm:
                  </p>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={studentExamCode}
                      onChange={(e) => setStudentExamCode(e.target.value)}
                      placeholder="Nhập mã đề (VD: 101, 501) hoặc dán Link..."
                      className="flex-1 px-3 py-2 text-xs sm:text-sm font-semibold rounded-xl border border-emerald-300 bg-white text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
                    />
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs sm:text-sm flex items-center gap-1.5 shadow-xs transition-colors shrink-0"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>Vào Thi</span>
                    </button>
                  </div>
                </form>
              </div>
            )}
          </div>
        </div>

        {/* Feature & Privacy Guarantees */}
        <div className="mt-10 grid grid-cols-1 md:grid-cols-2 gap-4 max-w-4xl mx-auto text-xs">
          <div className="p-4 rounded-2xl bg-slate-950/60 border border-indigo-900/50 backdrop-blur-xs flex items-start gap-3">
            <div className="w-8 h-8 rounded-lg bg-purple-500/20 border border-purple-400/30 flex items-center justify-center text-purple-300 shrink-0">
              <Shield className="w-4 h-4" />
            </div>
            <div>
              <h4 className="font-bold text-white">1/ Quản Trị Viên (Admin) - Tạo &amp; Quản Lý Giáo Viên</h4>
              <p className="text-slate-300 mt-0.5 leading-relaxed">
                Được toàn quyền thêm mới giáo viên, chỉnh sửa thông tin, đặt lại mật khẩu, tạm khóa hoặc xóa tài khoản; giám sát toàn bộ đề thi và ngân hàng câu hỏi.
              </p>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-slate-950/60 border border-indigo-900/50 backdrop-blur-xs flex items-start gap-3">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center text-emerald-300 shrink-0">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div>
              <h4 className="font-bold text-white">2/ Giáo Viên - Không Gian Riêng Biệt &amp; Độc Lập</h4>
              <p className="text-slate-300 mt-0.5 leading-relaxed">
                Được sử dụng trọn vẹn các tính năng ra đề AI, ra đề ngân hàng, giao bài thi cho học sinh qua Link/QR. Không thấy và không làm ảnh hưởng nội dung của giáo viên khác.
              </p>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-indigo-900/40 py-6 px-4 text-center text-xs text-indigo-300/60">
        <p>Hệ Thống Khảo Thí &amp; ÔN TỐT NGHIỆP - THPT TỊNH BIÊN • Chuẩn Cấu Trúc Khảo Thí Mới</p>
      </footer>
    </div>
  );
};
