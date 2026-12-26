export type UserRole = 'admin' | 'teacher' | 'student';

export interface User {
  id: string;
  username: string;
  name: string;
  email: string;
  role: UserRole;
  password?: string;
  subjectId?: string;
  school?: string;
  createdAt: string;
  status: 'active' | 'locked';
  avatar?: string;
}

export interface AuthState {
  currentUser: User | null;
  isAuthenticated: boolean;
}
