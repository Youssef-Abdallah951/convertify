import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Coins, LogOut, ShieldCheck, User as UserIcon, Menu, X } from "lucide-react";
import { ThemeToggle } from "./ThemeToggle";
import { NotificationBell } from "./NotificationBell";
import { Button } from "./ui/button";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/useAuth";
import { useUserCredits } from "@/hooks/useUserCredits";

export function Navbar() {
  const navigate = useNavigate();
  const { user, isAdmin, signOut } = useAuth();
  const { credits } = useUserCredits();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const items = [
    { to: "/", label: "Home" },
    { to: "/#tools", label: "Explore Tools" },
    { to: "/pricing", label: "Pricing" },
    { to: "/pricing", label: "My Credits" },
    { to: user ? "/pricing" : "/auth", label: "Account" },
  ];

  return (
    <>
      <header
        className={cn(
          "fixed top-0 left-0 right-0 z-50 transition-smooth",
          scrolled ? "bg-background/80 backdrop-blur-xl" : "bg-transparent",
        )}
      >
        <div className="container flex h-16 items-center justify-between">
          <Link to="/" className="flex items-center gap-3 uppercase tracking-[0.188em] text-[14px] font-semibold">
            <span className="flex h-6 w-6 items-center justify-center border border-foreground">
              <span className="h-3 w-3 border border-foreground" />
            </span>
            <span className="hidden sm:inline">Convertify</span>
          </Link>

          <div className="flex items-center gap-3">
            {user && credits && (
              <span className="hidden sm:inline-flex items-center gap-1.5 border border-border px-3 py-1.5 text-xs uppercase tracking-[0.15em]">
                <Coins className="h-3.5 w-3.5" />
                {credits.isUnlimited ? "Unlimited" : credits.credits}
              </span>
            )}
            {isAdmin && <NotificationBell />}
            <ThemeToggle />
            <button
              aria-label="Menu"
              onClick={() => setOpen((v) => !v)}
              className="flex h-10 w-10 items-center justify-center border border-foreground"
            >
              {open ? <X className="h-5 w-5" /> : (
                <span className="flex flex-col gap-[6px]">
                  <span className="block h-px w-6 bg-foreground" />
                  <span className="block h-px w-6 bg-foreground" />
                  <span className="block h-px w-6 bg-foreground" />
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      {open && (
        <div className="fixed inset-0 z-40 bg-background/95 backdrop-blur-xl">
          <div className="container flex h-full flex-col justify-center gap-6 py-24">
            {items.map((it) => (
              <Link
                key={it.label}
                to={it.to}
                onClick={() => setOpen(false)}
                className="text-3xl font-semibold uppercase tracking-[0.15em] text-foreground transition-smooth hover:text-muted-foreground"
              >
                {it.label}
              </Link>
            ))}
            <div className="mt-6 border-t border-border pt-6">
              {user ? (
                <div className="flex flex-col gap-4">
                  <span className="text-xs uppercase tracking-[0.2em] text-muted-foreground">{user.email}</span>
                  {isAdmin && (
                    <button onClick={() => { setOpen(false); navigate("/admin/payments"); }} className="text-left text-sm uppercase tracking-[0.2em]">
                      Admin payments
                    </button>
                  )}
                  <button onClick={() => { setOpen(false); signOut(); }} className="text-left text-sm uppercase tracking-[0.2em]">
                    Sign out
                  </button>
                </div>
              ) : (
                <button onClick={() => { setOpen(false); navigate("/auth"); }} className="border border-foreground px-6 py-3 text-sm uppercase tracking-[0.2em]">
                  Sign in
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}