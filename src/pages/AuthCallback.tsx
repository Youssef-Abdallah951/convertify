import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { Seo } from "@/components/Seo";

export default function AuthCallback() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    let next = params.get("next");
    if (!next) {
      try {
        next = sessionStorage.getItem("convertify_auth_next");
        sessionStorage.removeItem("convertify_auth_next");
      } catch {
        next = null;
      }
    }
    if (!next) next = "/";

    async function handle() {
      const url = window.location.href;
      const parsed = new URL(url);
      const oauthError = parsed.searchParams.get("error_description") || parsed.searchParams.get("error");
      if (oauthError) {
        if (mounted) setError(oauthError);
        return;
      }
      const hasCode = parsed.searchParams.has("code");

      if (hasCode) {
        const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(url);
        if (exchangeError) {
          if (mounted) setError(exchangeError.message);
          return;
        }
      }

      const { data: { session }, error: sessionError } = await supabase.auth.getSession();
      if (sessionError) {
        if (mounted) setError(sessionError.message);
        return;
      }
      if (session && mounted) {
        navigate(next!, { replace: true });
      }
    }

    void handle();

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session && mounted) {
        navigate(next!, { replace: true });
      }
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, [navigate, params]);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4 bg-background">
      <Seo title="Signing in - Convertify" description="Completing sign in." path="/auth/callback" noindex />
      <Link to="/" className="flex items-center gap-2 mb-8 font-bold text-xl">
        <span className="flex h-9 w-9 items-center justify-center rounded-lg gradient-primary shadow-glow">
          <Sparkles className="h-5 w-5 text-primary-foreground" />
        </span>
        <span className="text-gradient">Convertify</span>
      </Link>

      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>{error ? "Sign-in failed" : "Signing you in…"}</CardTitle>
          <CardDescription>
            {error ? "We couldn't complete your Google sign-in." : "Please wait while we finish setting up your session."}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {error ? (
            <>
              <p className="text-sm text-destructive">{error}</p>
              <Button className="w-full" onClick={() => navigate("/auth", { replace: true })}>
                Back to sign in
              </Button>
            </>
          ) : (
            <p className="text-sm text-muted-foreground text-center">Redirecting…</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}