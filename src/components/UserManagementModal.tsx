import React from 'react';
import { User } from '../types/auth';
import { Exam, Question, ExamSubmission } from '../types/exam';
import { TeacherManagementView } from './TeacherManagementView';

interface UserManagementModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: User | null;
  allExams: Exam[];
  allQuestions: Question[];
  allSubmissions?: ExamSubmission[];
  onUserSwitched: (user: User) => void;
  onUsersUpdated?: () => void;
}

export const UserManagementModal: React.FC<UserManagementModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  allExams,
  allQuestions,
  allSubmissions = [],
  onUserSwitched,
  onUsersUpdated,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-6 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-6xl overflow-hidden flex flex-col max-h-[94vh]">
        <TeacherManagementView
          currentUser={currentUser}
          allExams={allExams}
          allQuestions={allQuestions}
          allSubmissions={allSubmissions}
          onUserSwitched={onUserSwitched}
          onUsersUpdated={onUsersUpdated}
          isModal={true}
          onClose={onClose}
        />
      </div>
    </div>
  );
};
