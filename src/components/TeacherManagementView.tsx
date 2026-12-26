import React, { useState, useEffect } from 'react';
import {
  Shield,
  UserPlus,
  Users,
  Search,
  Lock,
  Unlock,
  Trash2,
  Edit,
  CheckCircle2,
  AlertCircle,
  LogIn,
  KeyRound,
  GraduationCap,
  School,
  BookOpen,
  Filter,
  Download,
  Eye,
  EyeOff,
  Sparkles,
  Check,
  X,
  FileSpreadsheet,
  Award,
  Copy,
} from 'lucide-react';
import { User, UserRole } from '../types/auth';
import { authService } from '../services/authService';
import { sanitizeUsernameInput } from '../data/initialUsers';
import { SUBJECTS } from '../data/subjects';
import { Exam, Question, ExamSubmission } from '../types/exam';

interface TeacherManagementViewProps {
  currentUser: User | null;
  allExams: Exam[];
  allQuestions: Question[];
  allSubmissions?: ExamSubmission[];
  onUserSwitched: (user: User) => void;
  onUsersUpdated?: () => void;
  isModal?: boolean;
  onClose?: () => void;
}

export const TeacherManagementView: React.FC<TeacherManagementViewProps> = ({
  currentUser,
  allExams,
  allQuestions,
  allSubmissions = [],
  onUserSwitched,
  onUsersUpdated,
  isModal = false,
  onClose,
}) => {
  const [users, setUsers] = useState<User[]>(authService.getUsers());
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSubjectFilter, setSelectedSubjectFilter] = useState<string>('all');
  const [selectedStatusFilter, setSelectedStatusFilter] = useState<'all' | 'active' | 'locked'>('all');
  const [roleFilter, setRoleFilter] = useState<'all' | 'admin' | 'teacher'>('teacher');
  const [isCreating, setIsCreating] = useState(false);
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // New user form state
  const [newUsername, setNewUsername] = useState('');
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('123');
  const [newRole, setNewRole] = useState<UserRole>('teacher');
  const [newSubject, setNewSubject] = useState('toan');
  const [newSchool, setNewSchool] = useState('');

  // Edit user state
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editSubject, setEditSubject] = useState('toan');
  const [editSchool, setEditSchool] = useState('');

  // Password reset state
  const [resettingUser, setResettingUser] = useState<User | null>(null);
  const [newPasswordValue, setNewPasswordValue] = useState('');
  const [showResetPassword, setShowResetPassword] = useState(false);

  // Delete user state
  const [deletingUser, setDeletingUser] = useState<User | null>(null);
  const [createdCredentials, setCreatedCredentials] = useState<{ username: string; password: string; name: string } | null>(null);
  const [copiedCreds, setCopiedCreds] = useState(false);

  useEffect(() => {
    authService.syncUsersFromServer().then((synced) => {
      setUsers(synced);
    });
  }, []);

  const showNotice = (type: 'success' | 'error', message: string) => {
    setNotification({ type, message });
    setTimeout(() => setNotification(null), 5500);
  };

  const handleCreateTeacher = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanUser = sanitizeUsernameInput(newUsername);
    if (!cleanUser || cleanUser.length < 3) {
      showNotice('error', 'Tên đăng nhập phải có ít nhất 3 ký tự (chữ cái không dấu, chữ số hoặc dấu gạch dưới).');
      return;
    }
    if (!newName.trim()) {
      showNotice('error', 'Vui lòng nhập họ và tên giáo viên.');
      return;
    }

    const cleanPassword = (newPassword || '123').trim() || '123';
    const res = authService.createUserByAdmin({
      username: cleanUser,
      name: newName.trim(),
      email: newEmail.trim(),
      password: cleanPassword,
      role: newRole,
      subjectId: newSubject,
      school: newSchool.trim() || 'Trường THPT',
    });

    if (res.success && res.user) {
      setUsers(authService.getUsers());
      setIsCreating(false);
      setCreatedCredentials({
        username: res.user.username,
        password: cleanPassword,
        name: res.user.name,
      });
      setCopiedCreds(false);
      // Reset form
      setNewUsername('');
      setNewName('');
      setNewEmail('');
      setNewPassword('123');
      setNewSchool('');
      showNotice(
        'success',
        `Đã tạo thành công tài khoản giáo viên "${res.user.name}" (Tên ĐN: ${res.user.username} | MK: ${cleanPassword}). Giáo viên có thể đăng nhập ngay từ mọi thiết bị.`
      );
      onUsersUpdated?.();
    } else {
      showNotice('error', res.error || 'Có lỗi xảy ra khi tạo tài khoản giáo viên.');
    }
  };

  const handleOpenEdit = (u: User) => {
    setEditingUser(u);
    setEditName(u.name);
    setEditEmail(u.email || '');
    setEditSubject(u.subjectId || 'toan');
    setEditSchool(u.school || '');
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    if (!editName.trim()) {
      showNotice('error', 'Họ tên giáo viên không được để trống.');
      return;
    }

    const res = authService.updateUserByAdmin(editingUser.id, {
      name: editName.trim(),
      email: editEmail.trim(),
      subjectId: editSubject,
      school: editSchool.trim() || 'Trường THPT',
    });

    if (res.success && res.user) {
      setUsers(authService.getUsers());
      setEditingUser(null);
      showNotice('success', `Đã cập nhật thành công thông tin giáo viên "${res.user.name}".`);
      onUsersUpdated?.();
    } else {
      showNotice('error', res.error || 'Không thể cập nhật thông tin.');
    }
  };

  const handleOpenResetPassword = (u: User) => {
    setResettingUser(u);
    setNewPasswordValue('123');
    setShowResetPassword(false);
  };

  const handleConfirmResetPassword = (e: React.FormEvent) => {
    e.preventDefault();
    if (!resettingUser) return;
    if (!newPasswordValue || newPasswordValue.length < 3) {
      showNotice('error', 'Mật khẩu mới phải có tối thiểu 3 ký tự.');
      return;
    }

    const res = authService.resetPasswordByAdmin(resettingUser.id, newPasswordValue);
    if (res.success) {
      setUsers(authService.getUsers());
      setResettingUser(null);
      showNotice('success', `Đã đổi mật khẩu thành công cho tài khoản "${resettingUser.name}". Mật khẩu mới: ${newPasswordValue}`);
      onUsersUpdated?.();
    } else {
      showNotice('error', res.error || 'Không thể đổi mật khẩu.');
    }
  };

  const handleToggleStatus = (u: User) => {
    const res = authService.toggleUserStatus(u.id);
    if (res.success) {
      setUsers(authService.getUsers());
      showNotice('success', `Đã ${res.status === 'active' ? 'mở khóa' : 'khóa'} tài khoản "${u.name}".`);
      onUsersUpdated?.();
    } else {
      showNotice('error', res.error || 'Không thể thay đổi trạng thái.');
    }
  };

  const handleConfirmDelete = () => {
    if (!deletingUser) return;
    const res = authService.deleteUser(deletingUser.id);
    if (res.success) {
      setUsers(authService.getUsers());
      showNotice('success', `Đã xóa tài khoản giáo viên "${deletingUser.name}".`);
      onUsersUpdated?.();
    } else {
      showNotice('error', res.error || 'Lỗi khi xóa tài khoản.');
    }
    setDeletingUser(null);
  };

  const handleSwitchToTeacher = (u: User) => {
    const switched = authService.switchUser(u.id);
    if (switched) {
      onUserSwitched(switched);
      if (onClose) onClose();
    }
  };

  // Export to CSV
  const handleExportCSV = () => {
    const headers = ['Họ và Tên', 'Tên Đăng Nhập', 'Vai Trò', 'Môn Phụ Trách', 'Trường THPT', 'Email', 'Trạng Thái', 'Số Đề Thi', 'Số Câu Hỏi'];
    const rows = filteredUsers.map((u) => {
      const subjectName = SUBJECTS.find((s) => s.id === u.subjectId)?.name || 'Chung';
      const userExams = allExams.filter((e) => e.authorId === u.id).length;
      const userQuestions = allQuestions.filter((q) => q.authorId === u.id).length;
      return [
        `"${u.name}"`,
        `"${u.username}"`,
        `"${u.role === 'admin' ? 'Quản trị viên' : u.role === 'student' ? 'Học sinh' : 'Giáo viên'}"`,
        `"${subjectName}"`,
        `"${u.school || ''}"`,
        `"${u.email || ''}"`,
        `"${u.status === 'active' ? 'Hoạt động' : 'Bị khóa'}"`,
        userExams,
        userQuestions,
      ].join(',');
    });

    const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `danh_sach_giao_vien_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Filtered users list
  const filteredUsers = users.filter((u) => {
    // Role filter
    if (roleFilter !== 'all' && u.role !== roleFilter) return false;
    // Status filter
    if (selectedStatusFilter !== 'all' && u.status !== selectedStatusFilter) return false;
    // Subject filter
    if (selectedSubjectFilter !== 'all' && u.subjectId !== selectedSubjectFilter) return false;
    // Search query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchName = u.name.toLowerCase().includes(q);
      const matchUser = u.username.toLowerCase().includes(q);
      const matchSchool = (u.school || '').toLowerCase().includes(q);
      const matchEmail = (u.email || '').toLowerCase().includes(q);
      if (!matchName && !matchUser && !matchSchool && !matchEmail) return false;
    }
    return true;
  });

  const totalTeachers = users.filter((u) => u.role === 'teacher').length;
  const activeTeachers = users.filter((u) => u.role === 'teacher' && u.status === 'active').length;
  const lockedTeachers = users.filter((u) => u.role === 'teacher' && u.status === 'locked').length;
  const totalAdmins = users.filter((u) => u.role === 'admin').length;

  return (
    <div className={`space-y-6 ${isModal ? 'p-6 max-h-[90vh] overflow-y-auto' : 'max-w-7xl mx-auto pb-16'}`}>
      {/* Top Banner / Header */}
      <div className="bg-gradient-to-r from-purple-900 via-indigo-900 to-slate-900 text-white rounded-3xl p-6 sm:p-8 shadow-xl relative overflow-hidden">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-500/20 border border-purple-400/30 text-amber-300 text-xs font-bold">
              <Shield className="w-3.5 h-3.5" />
              <span>Phân Quyền &amp; Quản Trị Hệ Thống Khảo Thí</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Quản Lý Danh Sách Tài Khoản Giáo Viên
            </h1>
            <p className="text-xs sm:text-sm text-purple-200/90 max-w-2xl leading-relaxed">
              Quản trị viên được toàn quyền cấp mới, phân công môn học, đặt lại mật khẩu, khóa hoặc xóa tài khoản giáo viên. Đảm bảo mỗi giáo viên có một không gian làm việc độc lập, không thấy và không làm ảnh hưởng dữ liệu của nhau.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setIsCreating(!isCreating)}
              className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs sm:text-sm shadow-lg shadow-amber-950/20 transition-all hover:scale-[1.02]"
            >
              <UserPlus className="w-4 h-4" />
              <span>{isCreating ? 'Đóng Biểu Mẫu' : '+ Thêm Tài Khoản Giáo Viên'}</span>
            </button>

            <button
              type="button"
              onClick={handleExportCSV}
              className="flex items-center gap-2 px-3.5 py-2.5 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/20 text-white font-semibold text-xs sm:text-sm backdrop-blur-xs transition-colors"
              title="Xuất danh sách giáo viên ra file Excel / CSV"
            >
              <Download className="w-4 h-4" />
              <span>Xuất Excel</span>
            </button>

            {isModal && onClose && (
              <button
                type="button"
                onClick={onClose}
                className="p-2.5 rounded-2xl bg-white/10 hover:bg-white/20 text-white transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            )}
          </div>
        </div>

        {/* Floating background shield accent */}
        <div className="absolute right-6 -bottom-10 opacity-10 pointer-events-none">
          <Shield className="w-64 h-64 text-white" />
        </div>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <GraduationCap className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xl font-extrabold text-slate-900">{totalTeachers}</div>
            <div className="text-xs text-slate-500 font-medium">Tổng giáo viên</div>
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xl font-extrabold text-emerald-700">{activeTeachers}</div>
            <div className="text-xs text-slate-500 font-medium">Đang hoạt động</div>
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
            <Lock className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xl font-extrabold text-rose-700">{lockedTeachers}</div>
            <div className="text-xs text-slate-500 font-medium">Đang tạm khóa</div>
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center shrink-0">
            <Shield className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xl font-extrabold text-purple-700">{totalAdmins}</div>
            <div className="text-xs text-slate-500 font-medium">Quản trị viên</div>
          </div>
        </div>
      </div>

      {/* Notification Banner */}
      {notification && (
        <div
          className={`p-4 rounded-2xl flex items-center gap-3 text-xs sm:text-sm font-medium animate-in fade-in duration-200 shadow-xs ${
            notification.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
              : 'bg-rose-50 text-rose-800 border border-rose-200'
          }`}
        >
          {notification.type === 'success' ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          ) : (
            <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
          )}
          <span>{notification.message}</span>
        </div>
      )}

      {/* Newly Created Teacher Credentials Box */}
      {createdCredentials && (
        <div className="p-4 rounded-2xl bg-indigo-50 border border-indigo-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="space-y-1">
            <div className="font-bold text-indigo-900 flex items-center gap-1.5">
              <KeyRound className="w-4 h-4 text-indigo-600" />
              <span>Thông tin đăng nhập gửi cho giáo viên ({createdCredentials.name}):</span>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-slate-700">
              <span>
                Tên đăng nhập: <code className="font-bold bg-white px-2 py-0.5 rounded border border-indigo-200 text-indigo-800">{createdCredentials.username}</code>
              </span>
              <span>
                Mật khẩu: <code className="font-bold bg-white px-2 py-0.5 rounded border border-indigo-200 text-indigo-800">{createdCredentials.password}</code>
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                const text = `Tài khoản đăng nhập Hệ thống Ôn thi THPT:\n- Giáo viên: ${createdCredentials.name}\n- Tên đăng nhập: ${createdCredentials.username}\n- Mật khẩu: ${createdCredentials.password}`;
                navigator.clipboard?.writeText(text);
                setCopiedCreds(true);
                setTimeout(() => setCopiedCreds(false), 2500);
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold transition-colors"
            >
              {copiedCreds ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedCreds ? 'Đã Sao Chép' : 'Sao Chép Thông Tin'}</span>
            </button>
            <button
              type="button"
              onClick={() => setCreatedCredentials(null)}
              className="p-1.5 text-slate-400 hover:text-slate-700"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* CREATE TEACHER FORM (Collapsible / Toggleable) */}
      {isCreating && (
        <div className="bg-gradient-to-br from-indigo-50/80 via-purple-50/60 to-white border-2 border-indigo-200 rounded-3xl p-6 shadow-md animate-in slide-in-from-top-3 duration-200">
          <div className="flex items-center justify-between mb-4 border-b border-indigo-100 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center">
                <UserPlus className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-base text-slate-900">
                  Tạo Tài Khoản Giáo Viên Mới
                </h3>
                <p className="text-xs text-slate-500">
                  Khởi tạo thông tin và cấp quyền hoạt động độc lập cho giáo viên bộ môn
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsCreating(false)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-200/60 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <form onSubmit={handleCreateTeacher} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Tên đăng nhập (Username) <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={newUsername}
                  onChange={(e) => setNewUsername(sanitizeUsernameInput(e.target.value))}
                  placeholder="VD: gv_toan_nam, gv_tinhoc_hoa"
                  className="w-full px-3.5 py-2.5 text-xs sm:text-sm rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
                  required
                />
                <span className="text-[10px] text-slate-400 mt-1 block">Chữ cái thường không dấu, số hoặc dấu gạch dưới (không gõ @)</span>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Họ và tên giáo viên <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="VD: Thầy Nguyễn Văn Nam"
                  className="w-full px-3.5 py-2.5 text-xs sm:text-sm rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Mật khẩu khởi tạo <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Mặc định: 123"
                  className="w-full px-3.5 py-2.5 text-xs sm:text-sm rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
                  required
                />
                <span className="text-[10px] text-slate-400 mt-1 block">Giáo viên có thể đổi mật khẩu sau khi đăng nhập</span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Môn giảng dạy chính <span className="text-rose-500">*</span>
                </label>
                <select
                  value={newSubject}
                  onChange={(e) => setNewSubject(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-xs sm:text-sm rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 font-medium"
                >
                  {SUBJECTS.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Đơn vị công tác (Trường THPT)
                </label>
                <input
                  type="text"
                  value={newSchool}
                  onChange={(e) => setNewSchool(e.target.value)}
                  placeholder="VD: THPT Chuyên Hà Nội - Amsterdam"
                  className="w-full px-3.5 py-2.5 text-xs sm:text-sm rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Email liên hệ
                </label>
                <input
                  type="email"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="nam.nguyen@thpt.edu.vn"
                  className="w-full px-3.5 py-2.5 text-xs sm:text-sm rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-indigo-100">
              <div className="text-xs text-indigo-700 flex items-center gap-1.5 font-medium">
                <Check className="w-4 h-4 text-emerald-600" />
                <span>Không gian làm việc của tài khoản này sẽ được bảo mật riêng biệt ngay sau khi tạo.</span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsCreating(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs transition-colors"
                >
                  Hủy Bỏ
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white font-bold text-xs shadow-md shadow-indigo-200 flex items-center gap-1.5 transition-all"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>Xác Nhận Tạo Giáo Viên</span>
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* FILTER & SEARCH TOOLBAR */}
      <div className="bg-white rounded-3xl p-5 border border-slate-200 shadow-xs space-y-4">
        <div className="flex flex-col md:flex-row items-center justify-between gap-3">
          {/* Search bar */}
          <div className="relative w-full md:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm theo tên giáo viên, username, trường, email..."
              className="w-full pl-10 pr-3.5 py-2 text-xs sm:text-sm rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
            />
          </div>

          {/* Quick Filters */}
          <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
            {/* Subject filter */}
            <select
              value={selectedSubjectFilter}
              onChange={(e) => setSelectedSubjectFilter(e.target.value)}
              className="px-3 py-2 text-xs font-semibold rounded-xl border border-slate-300 bg-slate-50 text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              <option value="all">Tất cả môn học ({users.length})</option>
              {SUBJECTS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>

            {/* Status filter */}
            <select
              value={selectedStatusFilter}
              onChange={(e) => setSelectedStatusFilter(e.target.value as any)}
              className="px-3 py-2 text-xs font-semibold rounded-xl border border-slate-300 bg-slate-50 text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              <option value="all">Tất cả trạng thái</option>
              <option value="active">Đang hoạt động</option>
              <option value="locked">Bị tạm khóa</option>
            </select>

            {/* Role switch */}
            <div className="flex rounded-xl bg-slate-100 p-1 border border-slate-200 text-xs">
              <button
                type="button"
                onClick={() => setRoleFilter('teacher')}
                className={`px-3 py-1 rounded-lg font-bold transition-all ${
                  roleFilter === 'teacher' ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Giáo viên ({totalTeachers})
              </button>
              <button
                type="button"
                onClick={() => setRoleFilter('admin')}
                className={`px-3 py-1 rounded-lg font-bold transition-all ${
                  roleFilter === 'admin' ? 'bg-white text-purple-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Quản trị ({totalAdmins})
              </button>
              <button
                type="button"
                onClick={() => setRoleFilter('all')}
                className={`px-3 py-1 rounded-lg font-bold transition-all ${
                  roleFilter === 'all' ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Tất cả
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* TEACHERS DATA TABLE */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase tracking-wider text-[11px] font-bold">
              <tr>
                <th className="px-5 py-3.5">Họ &amp; Tên Giáo Viên</th>
                <th className="px-4 py-3.5">Môn Giảng Dạy</th>
                <th className="px-4 py-3.5">Đơn Vị Công Tác</th>
                <th className="px-4 py-3.5 text-center">Nội Dung Đã Tạo</th>
                <th className="px-4 py-3.5 text-center">Trạng Thái</th>
                <th className="px-5 py-3.5 text-right">Thao Tác Quản Trị</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-800">
              {filteredUsers.map((u) => {
                const isSelf = currentUser?.id === u.id;
                const isAdmin = u.role === 'admin';
                const userExams = allExams.filter((e) => e.authorId === u.id);
                const userQuestions = allQuestions.filter((q) => q.authorId === u.id);
                const subjectInfo = SUBJECTS.find((s) => s.id === u.subjectId);

                return (
                  <tr
                    key={u.id}
                    className={`hover:bg-slate-50/80 transition-colors ${
                      isSelf ? 'bg-purple-50/40' : ''
                    }`}
                  >
                    {/* User Identity */}
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold text-white text-sm shrink-0 shadow-xs ${
                            isAdmin
                              ? 'bg-gradient-to-tr from-purple-600 to-indigo-600'
                              : 'bg-gradient-to-tr from-blue-600 to-indigo-600'
                          }`}
                        >
                          {u.name.charAt(0)}
                        </div>
                        <div>
                          <div className="flex items-center gap-2 font-bold text-slate-900 text-sm">
                            <span>{u.name}</span>
                            {isSelf && (
                              <span className="text-[10px] px-2 py-0.5 rounded-full bg-purple-100 text-purple-700 font-extrabold border border-purple-200">
                                Đang Đăng Nhập
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-slate-500 flex items-center gap-2 mt-0.5">
                            <span className="font-semibold text-indigo-700">@{u.username}</span>
                            <span>•</span>
                            <span>{u.email || 'Chưa cập nhật email'}</span>
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* Subject */}
                    <td className="px-4 py-4">
                      {isAdmin ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-purple-100 text-purple-800 border border-purple-200">
                          <Shield className="w-3.5 h-3.5 text-purple-600" />
                          Toàn hệ thống
                        </span>
                      ) : u.role === 'student' ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                          <GraduationCap className="w-3.5 h-3.5 text-emerald-600" />
                          Học sinh (Ôn tập)
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-800 border border-indigo-200">
                          <BookOpen className="w-3.5 h-3.5 text-indigo-600" />
                          {subjectInfo?.name || 'Môn học chung'}
                        </span>
                      )}
                    </td>

                    {/* School */}
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-1.5 text-xs text-slate-700 font-medium">
                        <School className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="truncate max-w-[200px]">{u.school || 'Trường THPT'}</span>
                      </div>
                    </td>

                    {/* Content Owned (Exams & Question bank) */}
                    <td className="px-4 py-4 text-center">
                      <div className="inline-flex items-center gap-3 bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-200 text-xs">
                        <div title="Số đề thi do giáo viên này tạo">
                          <strong className="text-indigo-700 font-bold">{userExams.length}</strong>{' '}
                          <span className="text-slate-500">đề</span>
                        </div>
                        <span className="text-slate-300">|</span>
                        <div title="Số câu hỏi riêng trong ngân hàng của giáo viên này">
                          <strong className="text-emerald-700 font-bold">{userQuestions.length}</strong>{' '}
                          <span className="text-slate-500">câu hỏi</span>
                        </div>
                      </div>
                    </td>

                    {/* Status */}
                    <td className="px-4 py-4 text-center">
                      {u.status === 'active' ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                          Hoạt động
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-100 text-rose-800 border border-rose-200">
                          <Lock className="w-3 h-3 text-rose-600" />
                          Bị khóa
                        </span>
                      )}
                    </td>

                    {/* Actions Toolbar */}
                    <td className="px-5 py-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {/* Switch View to this teacher */}
                        <button
                          type="button"
                          onClick={() => handleSwitchToTeacher(u)}
                          title="Đăng nhập xem góc nhìn của giáo viên này"
                          className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-slate-200 hover:bg-indigo-50 hover:border-indigo-300 text-indigo-700 font-bold text-xs transition-colors"
                        >
                          <LogIn className="w-3.5 h-3.5" />
                          <span className="hidden lg:inline">Vào Xem</span>
                        </button>

                        {/* Edit Teacher Info */}
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(u)}
                          title="Chỉnh sửa thông tin giáo viên"
                          className="p-1.5 rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-600 hover:text-slate-900 transition-colors"
                        >
                          <Edit className="w-3.5 h-3.5" />
                        </button>

                        {/* Reset Password */}
                        <button
                          type="button"
                          onClick={() => handleOpenResetPassword(u)}
                          title="Đặt lại mật khẩu cho giáo viên này"
                          className="p-1.5 rounded-xl border border-slate-200 hover:bg-amber-50 hover:border-amber-200 text-amber-700 transition-colors"
                        >
                          <KeyRound className="w-3.5 h-3.5" />
                        </button>

                        {/* Lock / Unlock */}
                        {u.id !== 'u_admin' && (
                          <button
                            type="button"
                            onClick={() => handleToggleStatus(u)}
                            title={u.status === 'active' ? 'Khóa tài khoản này' : 'Mở khóa tài khoản'}
                            className={`p-1.5 rounded-xl border transition-colors ${
                              u.status === 'active'
                                ? 'border-slate-200 hover:bg-amber-50 hover:text-amber-700 text-slate-500'
                                : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                            }`}
                          >
                            {u.status === 'active' ? (
                              <Lock className="w-3.5 h-3.5" />
                            ) : (
                              <Unlock className="w-3.5 h-3.5" />
                            )}
                          </button>
                        )}

                        {/* Delete */}
                        {u.id !== 'u_admin' && (
                          <button
                            type="button"
                            onClick={() => setDeletingUser(u)}
                            title="Xóa tài khoản giáo viên"
                            className="p-1.5 rounded-xl border border-slate-200 hover:bg-rose-50 hover:border-rose-200 hover:text-rose-700 text-slate-500 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {filteredUsers.length === 0 && (
          <div className="py-12 text-center text-slate-500 text-sm space-y-2">
            <Users className="w-8 h-8 mx-auto text-slate-400" />
            <p className="font-semibold text-slate-700">Không tìm thấy giáo viên nào phù hợp.</p>
            <p className="text-xs text-slate-400">Hãy thử thay đổi từ khóa tìm kiếm hoặc bỏ chọn các bộ lọc môn học/trạng thái.</p>
          </div>
        )}
      </div>

      {/* EDIT TEACHER MODAL */}
      {editingUser && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 max-w-lg w-full p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center font-bold">
                  <Edit className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-base">Chỉnh Sửa Thông Tin Giáo Viên</h3>
                  <p className="text-xs text-slate-500">Tài khoản: <code>@{editingUser.username}</code></p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Họ và tên giáo viên <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-xs sm:text-sm rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Môn học phụ trách chính
                </label>
                <select
                  value={editSubject}
                  onChange={(e) => setEditSubject(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-xs sm:text-sm rounded-xl border border-slate-300 bg-white font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
                >
                  {SUBJECTS.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Đơn vị công tác (Trường THPT)
                </label>
                <input
                  type="text"
                  value={editSchool}
                  onChange={(e) => setEditSchool(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-xs sm:text-sm rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Email liên hệ
                </label>
                <input
                  type="email"
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-xs sm:text-sm rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 font-semibold text-xs hover:bg-slate-50 transition-colors"
                >
                  Hủy Bỏ
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-md shadow-indigo-200 transition-all"
                >
                  Lưu Thay Đổi
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* RESET PASSWORD MODAL */}
      {resettingUser && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center font-bold">
                  <KeyRound className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-base">Đặt Lại Mật Khẩu Giáo Viên</h3>
                  <p className="text-xs text-slate-500">Giáo viên: <strong>{resettingUser.name}</strong></p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setResettingUser(null)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmResetPassword} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Mật khẩu mới <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <input
                    type={showResetPassword ? 'text' : 'password'}
                    value={newPasswordValue}
                    onChange={(e) => setNewPasswordValue(e.target.value)}
                    placeholder="Nhập mật khẩu mới (VD: 123456)"
                    className="w-full px-3.5 py-2.5 pr-10 text-xs sm:text-sm rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowResetPassword(!showResetPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1"
                  >
                    {showResetPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <p className="text-[11px] text-slate-500 mt-1">
                  Mật khẩu tối thiểu 3 ký tự. Giáo viên sẽ dùng mật khẩu này để đăng nhập ngay lập tức.
                </p>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setResettingUser(null)}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 font-semibold text-xs hover:bg-slate-50 transition-colors"
                >
                  Hủy Bỏ
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-xs shadow-md shadow-amber-200 transition-all"
                >
                  Xác Nhận Đổi Mật Khẩu
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DELETE CONFIRMATION MODAL */}
      {deletingUser && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 max-w-md w-full p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                <Trash2 className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-base">Xác Nhận Xóa Tài Khoản Giáo Viên?</h3>
                <p className="text-xs text-slate-500">
                  Thao tác này chỉ dành riêng cho Quản trị viên hệ thống.
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-800 space-y-1">
              <p>
                Bạn có chắc chắn muốn xóa tài khoản của <strong>{deletingUser.name}</strong> (<code>@{deletingUser.username}</code>)?
              </p>
              <p className="font-semibold text-rose-700">
                Lưu ý: Thao tác này sẽ xóa vĩnh viễn tài khoản giáo viên này khỏi hệ thống.
              </p>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setDeletingUser(null)}
                className="px-4 py-2.5 rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-700 font-semibold text-xs transition-colors"
              >
                Hủy Bỏ
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs shadow-md shadow-rose-200 flex items-center gap-1.5 transition-all"
              >
                <Trash2 className="w-4 h-4" />
                <span>Xác Nhận Xóa</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
