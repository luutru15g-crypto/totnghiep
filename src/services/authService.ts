import { User, UserRole } from '../types/auth';
import {
  INITIAL_USERS,
  normalizeLoginIdentifier,
  sanitizeUsernameInput,
} from '../data/initialUsers';

export { INITIAL_USERS };

const STORAGE_KEYS = {
  USERS: 'onthitotnghiep_users_v1',
  CURRENT_USER: 'onthitotnghiep_current_user_v1',
};

function sanitizeUserRecord(u: any): User | null {
  if (!u || typeof u !== 'object' || !u.username) return null;
  const normalizedUsername = String(u.username).trim().toLowerCase();
  const normalizedId = String(u.id || `u_${normalizedUsername}`);
  const isDefaultStudent = normalizedId === 'u_hocsinh' || normalizedUsername === 'hocsinh';
  return {
    id: normalizedId,
    username: normalizedUsername,
    name: String(u.name || u.username),
    email: String(u.email || ''),
    role:
      u.role === 'admin'
        ? 'admin'
        : u.role === 'student' || isDefaultStudent
        ? 'student'
        : 'teacher',
    password: u.password !== undefined && u.password !== null ? String(u.password) : '123',
    subjectId: u.subjectId || 'tinhoc',
    school: u.school || 'Trường THPT',
    createdAt: u.createdAt || new Date().toISOString(),
    status: u.status === 'locked' ? 'locked' : 'active',
    avatar: u.avatar,
  };
}

export const authService = {
  getUsers(): User[] {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.USERS);
      if (!data) {
        this.saveUsers(INITIAL_USERS);
        return INITIAL_USERS;
      }
      const parsed = JSON.parse(data);
      if (!Array.isArray(parsed) || parsed.length === 0) {
        this.saveUsers(INITIAL_USERS);
        return INITIAL_USERS;
      }

      const cleaned = parsed.map(sanitizeUserRecord).filter((u): u is User => u !== null);
      if (cleaned.length === 0) {
        this.saveUsers(INITIAL_USERS);
        return INITIAL_USERS;
      }

      // Ensure default admin and student practice accounts exist
      let modified = false;
      if (!cleaned.some((u) => u.id === 'u_admin' || u.username === 'admin')) {
        cleaned.unshift({ ...INITIAL_USERS[0] });
        modified = true;
      }
      const defaultStudent = INITIAL_USERS.find((u) => u.id === 'u_hocsinh');
      if (defaultStudent && !cleaned.some((u) => u.id === 'u_hocsinh' || u.username === 'hocsinh')) {
        cleaned.push({ ...defaultStudent });
        modified = true;
      }
      if (modified) {
        this.saveUsers(cleaned);
      }

      return cleaned;
    } catch (e) {
      console.error('Error loading users:', e);
      return INITIAL_USERS;
    }
  },

  saveUsers(users: User[]): void {
    try {
      localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));
    } catch (e) {
      console.error('Error saving users:', e);
    }
  },

  upsertLocalUser(user: User): void {
    const users = this.getUsers();
    const cleanUsername = String(user.username || '').trim().toLowerCase();
    const idx = users.findIndex(
      (u) => u.id === user.id || u.username.toLowerCase() === cleanUsername
    );
    const sanitized = sanitizeUserRecord(user);
    if (!sanitized) return;

    if (idx >= 0) {
      users[idx] = sanitized;
    } else {
      users.push(sanitized);
    }
    this.saveUsers(users);
  },

  async syncUsersFromServer(): Promise<User[]> {
    try {
      const localUsers = this.getUsers();
      const res = await fetch('/api/auth/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ users: localUsers }),
      });
      if (res.ok) {
        const json = await res.json();
        if (json?.success && Array.isArray(json.data)) {
          const synced = json.data
            .map(sanitizeUserRecord)
            .filter((u: User | null): u is User => u !== null);
          if (synced.length > 0) {
            this.saveUsers(synced);
            return synced;
          }
        }
      }
    } catch {
      // Fallback gracefully to localStorage when offline
    }
    return this.getUsers();
  },

  getCurrentUser(): User | null {
    try {
      // Use sessionStorage so fresh browser opening always shows Login screen as requested
      const sessionData = sessionStorage.getItem(STORAGE_KEYS.CURRENT_USER);
      if (sessionData) {
        const user = JSON.parse(sessionData);
        const allUsers = this.getUsers();
        const found = allUsers.find(
          (u) => u.id === user.id || u.username.toLowerCase() === String(user.username || '').toLowerCase()
        );
        if (found && found.status !== 'locked') {
          return found;
        }
      }
    } catch (e) {
      console.error('Error loading current user:', e);
    }
    // Return null so the Login Screen appears first when opening the app
    return null;
  },

  setCurrentUser(user: User | null): void {
    try {
      if (user) {
        const normalized = sanitizeUserRecord(user) || user;
        sessionStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(normalized));
        localStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(normalized));
      } else {
        sessionStorage.removeItem(STORAGE_KEYS.CURRENT_USER);
        localStorage.removeItem(STORAGE_KEYS.CURRENT_USER);
      }
    } catch (e) {
      console.error('Error setting current user:', e);
    }
  },

  logout(): void {
    this.setCurrentUser(null);
  },

  login(username: string, password: string): { success: boolean; user?: User; error?: string; code?: string } {
    const users = this.getUsers();
    const cleanInput = normalizeLoginIdentifier(username);

    if (!cleanInput) {
      return { success: false, error: 'Vui lòng nhập tên đăng nhập hoặc email.' };
    }

    const found = users.find((u) => {
      const uname = String(u.username || '').trim().toLowerCase();
      const uemail = String(u.email || '').trim().toLowerCase();
      return uname === cleanInput || (uemail !== '' && uemail === cleanInput);
    });

    if (!found) {
      return {
        success: false,
        code: 'USER_NOT_FOUND',
        error: 'Tên đăng nhập không tồn tại trên hệ thống.',
      };
    }

    if (found.status === 'locked') {
      return {
        success: false,
        code: 'USER_LOCKED',
        error: 'Tài khoản này hiện đang bị khóa bởi Quản trị viên.',
      };
    }

    const storedPass = found.password !== undefined && found.password !== null ? String(found.password) : '';
    const inputPass = String(password ?? '');
    if (storedPass && storedPass !== inputPass && storedPass.trim() !== inputPass.trim()) {
      return {
        success: false,
        code: 'WRONG_PASSWORD',
        error: 'Mật khẩu không chính xác.',
      };
    }

    this.setCurrentUser(found);
    return { success: true, user: found };
  },

  async loginAsync(
    username: string,
    password: string
  ): Promise<{ success: boolean; user?: User; error?: string }> {
    const cleanInput = normalizeLoginIdentifier(username);
    if (!cleanInput) {
      return { success: false, error: 'Vui lòng nhập tên đăng nhập hoặc email.' };
    }

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: cleanInput, password }),
      });

      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        const json = await res.json();

        if (res.ok && json?.success && json?.user) {
          const user = sanitizeUserRecord(json.user) || json.user;
          this.upsertLocalUser(user);
          this.setCurrentUser(user);
          return { success: true, user };
        }

        // If server explicitly rejected password or locked user, check if local has newer password or return error
        if (json?.code === 'WRONG_PASSWORD' || json?.code === 'USER_LOCKED') {
          return { success: false, error: json.error };
        }

        // If USER_NOT_FOUND on server, check localStorage in case user was created offline/locally
        if (json?.code === 'USER_NOT_FOUND') {
          const localRes = this.login(username, password);
          if (localRes.success && localRes.user) {
            // Push local account to server so it works everywhere from now on
            fetch('/api/auth/sync', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ users: this.getUsers() }),
            }).catch(() => {});
          }
          return localRes;
        }
      }
    } catch {
      // Network/server unreachable -> fallback cleanly to local login
    }

    return this.login(username, password);
  },

  register(data: {
    username: string;
    name: string;
    email: string;
    password: string;
    role?: UserRole;
    subjectId?: string;
    school?: string;
  }): { success: boolean; user?: User; error?: string } {
    const users = this.getUsers();
    const cleanUser = sanitizeUsernameInput(data.username);

    if (!cleanUser || cleanUser.length < 3) {
      return { success: false, error: 'Tên đăng nhập phải có ít nhất 3 ký tự.' };
    }

    if (users.some((u) => u.username.toLowerCase() === cleanUser)) {
      return { success: false, error: `Tên đăng nhập "${data.username}" đã được sử dụng.` };
    }

    const newUser: User = {
      id: `u_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      username: cleanUser,
      name: data.name.trim() || `Giáo viên ${data.username}`,
      email: data.email.trim(),
      role: data.role || 'teacher',
      password: (data.password || '123').trim() || '123',
      subjectId: data.subjectId || 'tinhoc',
      school: data.school?.trim() || 'Trường THPT',
      createdAt: new Date().toISOString(),
      status: 'active',
    };

    const updated = [...users, newUser];
    this.saveUsers(updated);
    this.setCurrentUser(newUser);

    fetch('/api/auth/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ user: newUser }),
    }).catch(() => {});

    return { success: true, user: newUser };
  },

  createUserByAdmin(data: {
    username: string;
    name: string;
    email: string;
    password: string;
    role: UserRole;
    subjectId?: string;
    school?: string;
  }): { success: boolean; user?: User; error?: string } {
    const users = this.getUsers();
    const cleanUser = sanitizeUsernameInput(data.username);

    if (!cleanUser || cleanUser.length < 3) {
      return {
        success: false,
        error: 'Tên đăng nhập phải có ít nhất 3 ký tự (chữ cái không dấu, số hoặc dấu gạch dưới).',
      };
    }

    if (users.some((u) => u.username.toLowerCase() === cleanUser)) {
      return { success: false, error: `Tên đăng nhập "${cleanUser}" đã tồn tại.` };
    }

    const cleanPass = String(data.password || '123').trim() || '123';

    const newUser: User = {
      id: `u_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      username: cleanUser,
      name:
        data.name.trim() ||
        (data.role === 'admin'
          ? 'Quản trị viên mới'
          : data.role === 'student'
          ? 'Học sinh mới'
          : 'Giáo viên mới'),
      email: data.email.trim(),
      role: data.role,
      password: cleanPass,
      subjectId: data.subjectId || 'tinhoc',
      school: data.school?.trim() || 'Trường THPT',
      createdAt: new Date().toISOString(),
      status: 'active',
    };

    const updated = [...users, newUser];
    this.saveUsers(updated);

    // Sync to server so the teacher can log in immediately from any browser or device
    fetch('/api/auth/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ user: newUser }),
    }).catch(() => {});

    return { success: true, user: newUser };
  },

  updateUser(user: User): User[] {
    const users = this.getUsers();
    const updated = users.map((u) => (u.id === user.id ? user : u));
    this.saveUsers(updated);

    const current = this.getCurrentUser();
    if (current && current.id === user.id) {
      this.setCurrentUser(user);
    }

    fetch(`/api/auth/users/${encodeURIComponent(user.id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(user),
    }).catch(() => {});

    return updated;
  },

  updateUserByAdmin(
    userId: string,
    data: {
      name?: string;
      email?: string;
      subjectId?: string;
      school?: string;
      password?: string;
      status?: 'active' | 'locked';
    }
  ): { success: boolean; user?: User; error?: string } {
    const users = this.getUsers();
    const idx = users.findIndex((u) => u.id === userId);
    if (idx === -1) {
      return { success: false, error: 'Không tìm thấy thông tin tài khoản.' };
    }

    const target = users[idx];
    const updatedUser: User = {
      ...target,
      name: data.name !== undefined ? data.name.trim() : target.name,
      email: data.email !== undefined ? data.email.trim() : target.email,
      subjectId: data.subjectId !== undefined ? data.subjectId : target.subjectId,
      school: data.school !== undefined ? data.school.trim() : target.school,
      password: data.password && data.password.trim() ? data.password.trim() : target.password,
      status: data.status !== undefined ? data.status : target.status,
    };

    users[idx] = updatedUser;
    this.saveUsers(users);

    const current = this.getCurrentUser();
    if (current && current.id === userId) {
      this.setCurrentUser(updatedUser);
    }

    fetch(`/api/auth/users/${encodeURIComponent(userId)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updatedUser),
    }).catch(() => {});

    return { success: true, user: updatedUser };
  },

  resetPasswordByAdmin(userId: string, newPassword: string): { success: boolean; error?: string } {
    const cleanPass = String(newPassword || '').trim();
    if (!cleanPass || cleanPass.length < 3) {
      return { success: false, error: 'Mật khẩu mới phải có tối thiểu 3 ký tự.' };
    }

    const users = this.getUsers();
    const idx = users.findIndex((u) => u.id === userId);
    if (idx === -1) {
      return { success: false, error: 'Không tìm thấy tài khoản người dùng.' };
    }

    users[idx] = {
      ...users[idx],
      password: cleanPass,
    };
    this.saveUsers(users);

    const current = this.getCurrentUser();
    if (current && current.id === userId) {
      this.setCurrentUser(users[idx]);
    }

    fetch(`/api/auth/users/${encodeURIComponent(userId)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: cleanPass }),
    }).catch(() => {});

    return { success: true };
  },

  deleteUser(userId: string): { success: boolean; error?: string } {
    if (userId === 'u_admin') {
      return { success: false, error: 'Không thể xóa tài khoản Quản trị viên mặc định của hệ thống.' };
    }

    const users = this.getUsers();
    const updated = users.filter((u) => u.id !== userId);
    this.saveUsers(updated);

    const current = this.getCurrentUser();
    if (current && current.id === userId) {
      // Switch back to admin
      this.setCurrentUser(INITIAL_USERS[0]);
    }

    fetch(`/api/auth/users/${encodeURIComponent(userId)}`, {
      method: 'DELETE',
    }).catch(() => {});

    return { success: true };
  },

  toggleUserStatus(userId: string): { success: boolean; status?: 'active' | 'locked'; error?: string } {
    if (userId === 'u_admin') {
      return { success: false, error: 'Không thể khóa tài khoản Quản trị viên hệ thống.' };
    }

    const users = this.getUsers();
    let newStatus: 'active' | 'locked' = 'active';

    const updated = users.map((u) => {
      if (u.id === userId) {
        newStatus = u.status === 'active' ? 'locked' : 'active';
        return { ...u, status: newStatus };
      }
      return u;
    });

    this.saveUsers(updated);

    fetch(`/api/auth/users/${encodeURIComponent(userId)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: newStatus }),
    }).catch(() => {});

    return { success: true, status: newStatus };
  },

  switchUser(userId: string): User | null {
    const users = this.getUsers();
    const found = users.find((u) => u.id === userId);
    if (found && found.status !== 'locked') {
      this.setCurrentUser(found);
      return found;
    }
    return null;
  },

  changePassword(
    userId: string,
    currentPass: string,
    newPass: string
  ): { success: boolean; error?: string } {
    const users = this.getUsers();
    const userIndex = users.findIndex((u) => u.id === userId);
    if (userIndex === -1) {
      return { success: false, error: 'Không tìm thấy thông tin tài khoản người dùng.' };
    }

    const user = users[userIndex];
    if (
      user.role === 'student' ||
      user.id === 'u_hocsinh' ||
      String(user.username || '').toLowerCase() === 'hocsinh'
    ) {
      return { success: false, error: 'Tài khoản học sinh đã bị khoá tính năng tự đổi mật khẩu.' };
    }
    const storedPass = user.password ? String(user.password) : '';
    if (storedPass && storedPass !== currentPass && storedPass.trim() !== currentPass.trim()) {
      return { success: false, error: 'Mật khẩu hiện tại không chính xác.' };
    }

    const cleanNewPass = String(newPass || '').trim();
    if (!cleanNewPass || cleanNewPass.length < 3) {
      return { success: false, error: 'Mật khẩu mới phải có ít nhất 3 ký tự.' };
    }

    if (cleanNewPass === currentPass.trim()) {
      return { success: false, error: 'Mật khẩu mới không được trùng với mật khẩu hiện tại.' };
    }

    const updatedUser: User = {
      ...user,
      password: cleanNewPass,
    };

    users[userIndex] = updatedUser;
    this.saveUsers(users);

    const current = this.getCurrentUser();
    if (current && current.id === userId) {
      this.setCurrentUser(updatedUser);
    }

    fetch('/api/auth/change-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId,
        currentPassword: currentPass,
        newPassword: cleanNewPass,
      }),
    }).catch(() => {});

    return { success: true };
  },
};
