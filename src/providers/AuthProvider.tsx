import { isAuthRetryableFetchError, Session, User } from '@supabase/supabase-js';
import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';

import { supabase } from '@/lib/supabase';
import { profileService } from '@/services/profile.service';
import { StudentService } from '@/services/student.service';
import type { Profile } from '@/types/profile';
import type { StudentSession } from '@/types/student';

interface AuthContextValue {
  user: User | null;
  session: Session | null;
  studentSession: StudentSession | null;
  profile: Profile | null;
  isLoading: boolean;
  startupError: boolean;
  retryStartup: () => void;
  loginWithStudentCode: (code: string) => Promise<{ success: boolean; session?: StudentSession; error?: string }>;
  signOut: () => Promise<void>;
  updateProfile: (updates: Partial<Profile>) => Promise<Profile>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);
const SESSION_STARTUP_TIMEOUT_MS = 8000;

interface AuthProviderProps {
  children: ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [studentSession, setStudentSession] = useState<StudentSession | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [startupError, setStartupError] = useState(false);
  const [startupAttempt, setStartupAttempt] = useState(0);

  const activeUserIdRef = useRef<string | null>(null);
  const profileRequestRef = useRef(0);

  const retryStartup = useCallback(() => {
    setStartupError(false);
    setIsLoading(true);
    setStartupAttempt((attempt) => attempt + 1);
  }, []);

  useEffect(() => {
    let mounted = true;
    let authRevision = 0;
    const timer = setTimeout(() => {
      if (mounted) setStartupError(true);
    }, SESSION_STARTUP_TIMEOUT_MS);

    const restoreSession = async (
      nextSession: Session | null,
      revision: number,
      sessionUnavailable = false,
    ) => {
      const nextUser = nextSession?.user ?? null;
      try {
        if (nextUser) {
          if (activeUserIdRef.current !== nextUser.id) {
            setProfile(null);
            activeUserIdRef.current = nextUser.id;
            const request = ++profileRequestRef.current;
            void profileService.getCurrentProfile(nextUser).then((nextProfile) => {
              if (mounted && profileRequestRef.current === request) {
                setProfile(nextProfile);
              }
            }).catch((error) => console.warn('Failed to load profile:', error));
          }
          setSession(nextSession);
          setUser(nextUser);
          setStudentSession(null);
          setStartupError(false);
          return;
        }

        const nextStudent = await StudentService.getActiveSession();
        if (!mounted || revision !== authRevision) return;
        ++profileRequestRef.current;
        setSession(null);
        setUser(null);
        setStudentSession(nextStudent);
        activeUserIdRef.current = nextStudent?.studentId ?? null;
        setProfile(nextStudent ? {
          id: nextStudent.studentId,
          role: 'student',
          full_name: nextStudent.name,
          email: nextStudent.email,
          phone: nextStudent.parentPhone,
          institute_name: nextStudent.batchName,
          created_at: nextStudent.joinedAt,
          updated_at: nextStudent.joinedAt,
        } : null);
        setStartupError(sessionUnavailable && !nextStudent);
      } catch (error) {
        console.error('Failed to restore session:', error);
        if (mounted && revision === authRevision) {
          setSession(nextSession);
          setUser(nextUser);
          setStudentSession(null);
          setProfile(null);
          activeUserIdRef.current = null;
          setStartupError(true);
        }
      } finally {
        if (mounted && revision === authRevision) {
          clearTimeout(timer);
          setIsLoading(false);
        }
      }
    };

    const initialRevision = authRevision;
    void supabase.auth.getSession().then(({ data, error }) => {
      if (mounted && initialRevision === authRevision) {
        void restoreSession(data.session, initialRevision, isAuthRetryableFetchError(error));
      }
    }).catch((error) => {
      console.error('Failed to read saved session:', error);
      if (mounted && initialRevision === authRevision) {
        void restoreSession(null, initialRevision, true);
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (event === 'INITIAL_SESSION') return;
      const revision = ++authRevision;
      // Run profile and storage work outside Supabase's auth callback.
      setTimeout(() => {
        if (mounted && revision === authRevision) {
          void restoreSession(nextSession, revision);
        }
      }, 0);
    });

    return () => {
      mounted = false;
      clearTimeout(timer);
      subscription.unsubscribe();
    };
  }, [startupAttempt]);

  const loginWithStudentCode = async (code: string) => {
    const res = await StudentService.verifyAndLoginWithInvite(code);
    if (res.success && res.session) {
      ++profileRequestRef.current;
      setStudentSession(res.session);
      activeUserIdRef.current = res.session.studentId;
      setProfile({
        id: res.session.studentId,
        role: 'student',
        full_name: res.session.name,
        email: res.session.email,
        phone: res.session.parentPhone,
        institute_name: res.session.batchName,
        created_at: res.session.joinedAt,
        updated_at: res.session.joinedAt,
      });
    }
    return res;
  };

  const signOut = async () => {
    ++profileRequestRef.current;
    activeUserIdRef.current = null;
    setUser(null);
    setSession(null);
    setStudentSession(null);
    setProfile(null);

    await StudentService.clearActiveSession();

    try {
      const { notificationService } = await import('@/services/notifications/notification.service');
      await notificationService.cancelAllScheduled();
    } catch {
      // ignore
    }

    try {
      await supabase.auth.signOut();
    } catch (err) {
      console.warn('Supabase signOut notice:', err);
    }
  };

  const updateProfile = async (updates: Partial<Profile>): Promise<Profile> => {
    const targetId = activeUserIdRef.current || profile?.id || user?.id || '';
    const updated = await profileService.updateProfile(targetId, updates);
    if (activeUserIdRef.current !== targetId) return updated;
    ++profileRequestRef.current;
    setProfile(updated);
    return updated;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        studentSession,
        profile,
        isLoading,
        startupError,
        retryStartup,
        loginWithStudentCode,
        signOut,
        updateProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error('useAuth must be used inside an AuthProvider');
  }

  return context;
}
