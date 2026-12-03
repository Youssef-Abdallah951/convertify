import { createContext, useContext, useEffect, useRef, useState, ReactNode, useCallback } from "react";
import { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

type AuthContextValue = {
  user: User | null;
  session: Session | null;
  loading: boolean;
  isAdmin: boolean;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue>({
  user: null,
  session: null,
  loading: true,
  isAdmin: false,
  signOut: async () => {},
});

type AdminCache = {
  userId: string;
  isAdmin: boolean;
};

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);

  const mountedRef = useRef(true);
  const requestIdRef = useRef(0);
  const adminCacheRef = useRef<AdminCache | null>(null);

  const resolveAdminStatus = useCallback(async (currentUser: User): Promise<boolean> => {
    // Reuse the last successful result for the same user to avoid repeated RPC calls
    // during token refreshes or other auth state events.
    if (adminCacheRef.current?.userId === currentUser.id) {
      return adminCacheRef.current.isAdmin;
    }

    try {
      const { data, error } = await (supabase as any).rpc("ensure_user_account");

      if (error) {
        console.error("[useAuth] ensure_user_account failed", {
          userId: currentUser.id,
          message: error.message,
          code: error.code,
          details: error.details,
          hint: error.hint,
        });
      } else if (data && typeof data.is_admin === "boolean") {
        console.log("[useAuth] ensure_user_account result", {
          userId: currentUser.id,
          isAdmin: data.is_admin,
        });
        adminCacheRef.current = { userId: currentUser.id, isAdmin: data.is_admin };
        return data.is_admin;
      } else {
        console.warn("[useAuth] ensure_user_account returned an unexpected payload", data);
      }
    } catch (error) {
      console.error("[useAuth] ensure_user_account threw an unexpected error", {
        userId: currentUser.id,
        error,
      });
    }

    // Fallback to the dedicated role check if ensure_user_account is unavailable.
    try {
      const { data, error } = await supabase.rpc("has_role", {
        _user_id: currentUser.id,
        _role: "admin",
      });

      if (error) {
        console.error("[useAuth] has_role failed", {
          userId: currentUser.id,
          message: error.message,
          code: error.code,
          details: error.details,
          hint: error.hint,
        });
        adminCacheRef.current = { userId: currentUser.id, isAdmin: false };
        return false;
      }

      const result = !!data;
      console.log("[useAuth] has_role result", { userId: currentUser.id, result });
      adminCacheRef.current = { userId: currentUser.id, isAdmin: result };
      return result;
    } catch (error) {
      console.error("[useAuth] has_role threw an unexpected error", {
        userId: currentUser.id,
        error,
      });
      adminCacheRef.current = { userId: currentUser.id, isAdmin: false };
      return false;
    }
  }, []);

  const applySession = useCallback(
    async (nextSession: Session | null, requestId: number) => {
      // Ignore stale async work so an older session cannot overwrite a newer one.
      if (!mountedRef.current || requestId !== requestIdRef.current) return;

      console.log("[useAuth] applySession start", {
        requestId,
        userId: nextSession?.user?.id ?? null,
      });
      setSession(nextSession);
      setUser(nextSession?.user ?? null);

      if (!nextSession?.user) {
        adminCacheRef.current = null;
        setIsAdmin(false);
        setLoading(false);
        return;
      }

      const currentUser = nextSession.user;

      // If the admin result is already cached for this user, avoid another RPC round trip.
      if (adminCacheRef.current?.userId === currentUser.id) {
        if (!mountedRef.current || requestId !== requestIdRef.current) return;
        setIsAdmin(adminCacheRef.current.isAdmin);
        setLoading(false);
        return;
      }

      setLoading(true);

      const admin = await resolveAdminStatus(currentUser);

      // Re-check staleness after the async admin lookup completes.
      if (!mountedRef.current || requestId !== requestIdRef.current) return;
      if (nextSession.user?.id !== currentUser.id) return;

      console.log("[useAuth] applySession resolved", {
        requestId,
        userId: currentUser.id,
        admin,
      });
      setIsAdmin(admin);
      setLoading(false);
    },
    [resolveAdminStatus],
  );

  useEffect(() => {
    mountedRef.current = true;

    const handleSession = (nextSession: Session | null) => {
      const requestId = ++requestIdRef.current;
      void applySession(nextSession, requestId);
    };

    const { data: subscriptionData } = supabase.auth.onAuthStateChange((event, nextSession) => {
      console.log("[useAuth] auth state change", {
        event,
        userId: nextSession?.user?.id ?? null,
      });
      handleSession(nextSession);
    });

    supabase.auth.getSession().then(({ data: { session: initialSession }, error }) => {
      if (error) {
        console.error("[useAuth] Failed to restore initial session", {
          message: error.message,
          name: error.name,
        });
      }
      handleSession(initialSession);
    });

    return () => {
      mountedRef.current = false;
      subscriptionData.subscription.unsubscribe();
    };
  }, [applySession]);

  const signOut = useCallback(async () => {
    // Invalidate any in-flight session work and clear admin state immediately.
    requestIdRef.current += 1;
    adminCacheRef.current = null;

    setSession(null);
    setUser(null);
    setIsAdmin(false);
    setLoading(true);

    try {
      const { error } = await supabase.auth.signOut();
      if (error) {
        console.error("[useAuth] Sign out failed", {
          message: error.message,
          name: error.name,
        });
      }
    } catch (error) {
      console.error("[useAuth] Sign out threw an unexpected error", error);
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        loading,
        isAdmin,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);