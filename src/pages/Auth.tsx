import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { z } from "zod";
import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "@/hooks/use-toast";
import { Seo } from "@/components/Seo";

const emailSchema = z.string().trim().email("Please enter a valid email address").max(255);
const passwordSchema = z.string().min(6, "Password must be at least 6 characters").max(128);

type AuthContext = "signin" | "signup" | "reset";

type AuthErrorInfo = {
  title: string;
  description: string;
  /** Client-side cooldown so the user is not encouraged to hammer a rate-limited endpoint. */
  cooldownSeconds?: number;
};

type NormalizedAuthError = {
  message: string;
  code?: string;
  status?: number;
  name?: string;
};

/** Trim and normalise an address once, before it reaches Supabase. */
function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

function normalizeAuthError(error: unknown): NormalizedAuthError {
  if (typeof error === "object" && error !== null) {
    const value = error as Record<string, unknown>;
    return {
      message: typeof value.message === "string" ? value.message : "Unknown error",
      code: typeof value.code === "string" ? value.code : undefined,
      status: typeof value.status === "number" ? value.status : undefined,
      name: typeof value.name === "string" ? value.name : undefined,
    };
  }
  if (typeof error === "string") return { message: error };
  return { message: "Unknown error" };
}

/**
 * Converts Supabase Auth failures into accurate, user-facing messages.
 *
 * Mapping is driven by the stable `code` / `status` fields first and only falls
 * back to the message text afterwards, so unrelated backend failures are never
 * reported as an "invalid email".
 */
function describeAuthError(error: unknown, context: AuthContext): AuthErrorInfo {
  const { message, code, status, name } = normalizeAuthError(error);
  const m = message.toLowerCase();

  if (
    name === "AuthRetryableFetchError" ||
    m.includes("failed to fetch") ||
    m.includes("networkerror") ||
    m.includes("network error") ||
    m.includes("load failed")
  ) {
    return {
      title: "Network error",
      description: "We couldn't reach the authentication service. Check your connection and try again.",
    };
  }

  if (code === "over_email_send_rate_limit" || m.includes("email rate limit")) {
    return {
      title: "Too many confirmation emails",
      description:
        "Too many confirmation emails have been sent recently. Please wait up to an hour before trying again, or contact support.",
      cooldownSeconds: 60 * 60,
    };
  }

  if (status === 429 || code === "over_request_rate_limit" || m.includes("too many") || m.includes("rate limit")) {
    return {
      title: "Too many attempts",
      description: "Too many requests were made from this device. Please wait a few minutes and try again.",
      cooldownSeconds: 5 * 60,
    };
  }

  if (code === "email_address_invalid" || m.includes("email address is invalid")) {
    return {
      title: "Email not accepted",
      description:
        "Please use a different email address. Example and test domains (such as example.com) are not supported.",
    };
  }

  if (code === "email_address_not_authorized" || m.includes("email address not authorized")) {
    return {
      title: "Confirmation email not allowed",
      description:
        "We can't send a confirmation email to that address right now. Please try again later or contact support.",
    };
  }

  if (code === "validation_failed" || m.includes("invalid format") || m.includes("unable to validate email")) {
    return {
      title: "Invalid email",
      description: "Please enter a valid email address, for example name@domain.com.",
    };
  }

  if (
    code === "email_exists" ||
    code === "user_already_exists" ||
    m.includes("already registered") ||
    m.includes("already been registered") ||
    m.includes("user already exists")
  ) {
    return {
      title: "Account already exists",
      description: "An account with this email already exists. Try signing in instead.",
    };
  }

  if (code === "weak_password" || m.includes("password should be") || m.includes("weak password")) {
    return {
      title: "Choose a stronger password",
      description: "Use at least 6 characters and avoid common or easily guessed passwords.",
    };
  }

  if (code === "email_not_confirmed" || m.includes("email not confirmed")) {
    return {
      title: "Email not confirmed",
      description: "Please confirm your email before signing in. Check your inbox for the confirmation link.",
    };
  }

  if (code === "invalid_credentials" || m.includes("invalid login credentials")) {
    return {
      title: "Sign in failed",
      description: "Incorrect email or password. Please try again.",
    };
  }

  if (code === "signup_disabled" || code === "email_provider_disabled") {
    return {
      title: "Sign-ups unavailable",
      description: "New email sign-ups are temporarily disabled.",
    };
  }

  if (code === "user_banned") {
    return {
      title: "Account unavailable",
      description: "This account has been temporarily blocked. Please contact support.",
    };
  }

  if (code === "request_timeout" || code === "unexpected_failure" || (typeof status === "number" && status >= 500)) {
    return {
      title: "Authentication service unavailable",
      description: "The authentication service is temporarily unavailable. Please try again in a moment.",
    };
  }

  const titles: Record<AuthContext, string> = {
    signin: "Sign in failed",
    signup: "Sign up failed",
    reset: "Could not send email",
  };

  return { title: titles[context], description: message };
}

export default function Auth() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = params.get("next") || "/";
  const { user, loading: authLoading, isAdmin } = useAuth();
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [mode, setMode] = useState<"auth" | "forgot">("auth");
  const [tab, setTab] = useState<"signin" | "signup">("signin");
  const [awaitingConfirmation, setAwaitingConfirmation] = useState<string | null>(null);
  const [cooldownUntil, setCooldownUntil] = useState(0);
  const [nowTick, setNowTick] = useState(() => Date.now());
  // A ref lock is a hard guard against double submits; state updates are async.
  const submitLockRef = useRef(false);

  const cooldownRemaining = Math.max(0, Math.ceil((cooldownUntil - nowTick) / 1000));
  const onCooldown = cooldownRemaining > 0;
  const busy = loading || onCooldown;

  useEffect(() => {
    if (!authLoading && user) {
      if (isAdmin) navigate("/admin/payments", { replace: true });
      else navigate(next, { replace: true });
    }
  }, [user, authLoading, isAdmin, navigate, next]);

  useEffect(() => {
    if (!cooldownUntil) return;
    setNowTick(Date.now());
    const id = window.setInterval(() => {
      const now = Date.now();
      setNowTick(now);
      if (now >= cooldownUntil) window.clearInterval(id);
    }, 1000);
    return () => window.clearInterval(id);
  }, [cooldownUntil]);

  function startCooldown(seconds: number) {
    const now = Date.now();
    setNowTick(now);
    setCooldownUntil(now + seconds * 1000);
  }

  function formRedirect(path: string): string {
    return `${window.location.origin}${path}`;
  }

  async function handleSignIn(e: React.FormEvent) {
    e.preventDefault();
    if (submitLockRef.current) return;

    const normalizedEmail = normalizeEmail(email);
    const ev = emailSchema.safeParse(normalizedEmail);
    const pv = passwordSchema.safeParse(password);
    if (!ev.success || !pv.success) {
      toast({
        title: "Check your details",
        description: ev.success ? pv.error.issues[0].message : ev.error.issues[0].message,
        variant: "destructive",
      });
      return;
    }

    if (onCooldown) {
      toast({
        title: "Please wait",
        description: `Try again in ${cooldownRemaining} seconds.`,
        variant: "destructive",
      });
      return;
    }

    submitLockRef.current = true;
    setLoading(true);

    try {
      const { error } = await supabase.auth.signInWithPassword({ email: normalizedEmail, password });
      if (error) {
        console.error("[Auth] signInWithPassword failed", { code: error.code, status: error.status });
        const info = describeAuthError(error, "signin");
        if (info.cooldownSeconds) startCooldown(info.cooldownSeconds);
        toast({ title: info.title, description: info.description, variant: "destructive" });
        return;
      }

      setAwaitingConfirmation(null);
      toast({ title: "Welcome back!", description: "You're signed in." });
      // useAuth resolves the role from the database; the effect above redirects.
    } catch (error) {
      const normalized = normalizeAuthError(error);
      console.error("[Auth] signInWithPassword threw", { code: normalized.code, name: normalized.name });
      const info = describeAuthError(error, "signin");
      if (info.cooldownSeconds) startCooldown(info.cooldownSeconds);
      toast({ title: info.title, description: info.description, variant: "destructive" });
    } finally {
      submitLockRef.current = false;
      setLoading(false);
    }
  }

  async function handleSignUp(e: React.FormEvent) {
    e.preventDefault();
    if (submitLockRef.current) return;

    const normalizedEmail = normalizeEmail(email);
    const ev = emailSchema.safeParse(normalizedEmail);
    const pv = passwordSchema.safeParse(password);
    if (!ev.success || !pv.success) {
      toast({
        title: "Check your details",
        description: ev.success ? pv.error.issues[0].message : ev.error.issues[0].message,
        variant: "destructive",
      });
      return;
    }

    if (onCooldown) {
      toast({
        title: "Please wait",
        description: `Try again in ${cooldownRemaining} seconds.`,
        variant: "destructive",
      });
      return;
    }

    submitLockRef.current = true;
    setLoading(true);
    setAwaitingConfirmation(null);

    try {
      const { data, error } = await supabase.auth.signUp({
        email: normalizedEmail,
        password,
        options: {
          emailRedirectTo: formRedirect("/auth/callback"),
          data: { display_name: name.trim() || normalizedEmail.split("@")[0] },
        },
      });

      if (error) {
        console.error("[Auth] signUp failed", { code: error.code, status: error.status });
        const info = describeAuthError(error, "signup");
        if (info.cooldownSeconds) startCooldown(info.cooldownSeconds);
        toast({ title: info.title, description: info.description, variant: "destructive" });
        return;
      }

      // With email confirmation enabled, Supabase returns a fake user with an
      // empty identities array when the address is already registered.
      if (
        !data.session &&
        data.user &&
        Array.isArray(data.user.identities) &&
        data.user.identities.length === 0
      ) {
        setPassword("");
        setTab("signin");
        toast({
          title: "Account already exists",
          description: "An account with this email already exists. Sign in instead.",
        });
        return;
      }

      setPassword("");

      if (data.session) {
        toast({
          title: "Account created!",
          description: "Welcome to Convertify — enjoy your 20 free credits.",
        });
        // useAuth resolves the role from the database; the effect above redirects.
      } else {
        // Confirmation email required. Supabase enforces a 60s window per user.
        setAwaitingConfirmation(normalizedEmail);
        startCooldown(60);
        toast({
          title: "Check your email",
          description: `We sent a confirmation link to ${normalizedEmail}.`,
        });
      }
    } catch (error) {
      const normalized = normalizeAuthError(error);
      console.error("[Auth] signUp threw", { code: normalized.code, name: normalized.name });
      const info = describeAuthError(error, "signup");
      if (info.cooldownSeconds) startCooldown(info.cooldownSeconds);
      toast({ title: info.title, description: info.description, variant: "destructive" });
    } finally {
      submitLockRef.current = false;
      setLoading(false);
    }
  }

  async function handleForgot(e: React.FormEvent) {
    e.preventDefault();
    if (submitLockRef.current) return;

    const normalizedEmail = normalizeEmail(email);
    const ev = emailSchema.safeParse(normalizedEmail);
    if (!ev.success) {
      toast({ title: "Check your email", description: ev.error.issues[0].message, variant: "destructive" });
      return;
    }

    if (onCooldown) {
      toast({
        title: "Please wait",
        description: `Try again in ${cooldownRemaining} seconds.`,
        variant: "destructive",
      });
      return;
    }

    submitLockRef.current = true;
    setLoading(true);

    try {
      const { error } = await supabase.auth.resetPasswordForEmail(normalizedEmail, {
        redirectTo: formRedirect("/reset-password"),
      });
      if (error) {
        console.error("[Auth] resetPasswordForEmail failed", { code: error.code, status: error.status });
        const info = describeAuthError(error, "reset");
        if (info.cooldownSeconds) startCooldown(info.cooldownSeconds);
        toast({ title: info.title, description: info.description, variant: "destructive" });
        return;
      }
      setAwaitingConfirmation(null);
      toast({ title: "Email sent", description: "Check your inbox for a password reset link." });
      setMode("auth");
    } catch (error) {
      const normalized = normalizeAuthError(error);
      console.error("[Auth] resetPasswordForEmail threw", { code: normalized.code, name: normalized.name });
      const info = describeAuthError(error, "reset");
      if (info.cooldownSeconds) startCooldown(info.cooldownSeconds);
      toast({ title: info.title, description: info.description, variant: "destructive" });
    } finally {
      submitLockRef.current = false;
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4 bg-background">
      <Seo title="Sign In - Convertify" description="Sign in to your Convertify account." path="/auth" noindex />
      <Link to="/" className="flex items-center gap-2 mb-8 font-bold text-xl">
        <span className="flex h-9 w-9 items-center justify-center rounded-lg gradient-primary shadow-glow">
          <Sparkles className="h-5 w-5 text-primary-foreground" />
        </span>
        <span className="text-gradient">Convertify</span>
      </Link>

      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>{mode === "forgot" ? "Reset your password" : "Welcome"}</CardTitle>
          <CardDescription>
            {mode === "forgot"
              ? "Enter your email and we'll send you a reset link."
              : "Sign in or create an account to continue."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {mode === "forgot" ? (
            <form onSubmit={handleForgot} className="space-y-3" noValidate>
              <div className="space-y-1">
                <Label htmlFor="fp-email">Email</Label>
                <Input id="fp-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
              </div>
              <Button type="submit" className="w-full" disabled={busy}>
                {loading ? "Sending..." : onCooldown ? `Try again in ${cooldownRemaining}s` : "Send reset link"}
              </Button>
              {onCooldown && (
                <p className="text-xs text-muted-foreground text-center">Please wait before requesting another email.</p>
              )}
              <Button type="button" variant="ghost" className="w-full" onClick={() => setMode("auth")}>
                Back to sign in
              </Button>
            </form>
          ) : (
            <>
              <Tabs value={tab} onValueChange={(value) => setTab(value as "signin" | "signup")}>
                <TabsList className="grid w-full grid-cols-2 mb-4">
                  <TabsTrigger value="signin">Sign in</TabsTrigger>
                  <TabsTrigger value="signup">Sign up</TabsTrigger>
                </TabsList>

                <TabsContent value="signin">
                  <form onSubmit={handleSignIn} className="space-y-3" noValidate>
                    <div className="space-y-1">
                      <Label htmlFor="si-email">Email</Label>
                      <Input id="si-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="si-pass">Password</Label>
                      <Input id="si-pass" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
                    </div>
                    <Button type="submit" className="w-full" disabled={busy}>
                      {loading ? "Signing in..." : onCooldown ? `Try again in ${cooldownRemaining}s` : "Sign in"}
                    </Button>
                    {onCooldown && (
                      <p className="text-xs text-muted-foreground text-center">Too many attempts. Please wait before trying again.</p>
                    )}
                    <button
                      type="button"
                      className="w-full text-center text-xs text-muted-foreground hover:text-foreground transition-colors"
                      onClick={() => setMode("forgot")}
                    >
                      Forgot your password?
                    </button>
                  </form>
                </TabsContent>

                <TabsContent value="signup">
                  <form onSubmit={handleSignUp} className="space-y-3" noValidate>
                    <div className="space-y-1">
                      <Label htmlFor="su-name">Name (optional)</Label>
                      <Input id="su-name" value={name} onChange={(e) => setName(e.target.value)} />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="su-email">Email</Label>
                      <Input id="su-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="su-pass">Password</Label>
                      <Input id="su-pass" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
                    </div>
                    <Button type="submit" className="w-full" disabled={busy}>
                      {loading ? "Creating..." : onCooldown ? `Try again in ${cooldownRemaining}s` : "Create account"}
                    </Button>
                    {awaitingConfirmation ? (
                      <p className="text-xs text-muted-foreground text-center">
                        Confirmation email sent to{" "}
                        <span className="font-medium text-foreground">{awaitingConfirmation}</span>. Check your spam
                        folder if you don't see it.
                      </p>
                    ) : onCooldown ? (
                      <p className="text-xs text-muted-foreground text-center">
                        Please wait before requesting another confirmation email.
                      </p>
                    ) : (
                      <p className="text-xs text-muted-foreground text-center">You'll get 20 free credits on signup.</p>
                    )}
                  </form>
                </TabsContent>
              </Tabs>

              {/* Google Sign-In removed */}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
