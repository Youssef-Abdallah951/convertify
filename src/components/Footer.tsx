export function Footer() {
  return (
    <footer className="border-t border-border bg-background">
      <div className="container flex flex-col items-center justify-between gap-4 py-8 md:flex-row">
        <div className="flex items-center gap-2 text-sm uppercase tracking-[0.2em] text-muted-foreground">
          <span className="flex h-4 w-4 items-center justify-center border border-foreground">
            <span className="h-2 w-2 border border-foreground" />
          </span>
          <span>Convertify</span>
        </div>
        <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">© {new Date().getFullYear()} Convertify. All rights reserved.</p>
      </div>
    </footer>
  );
}