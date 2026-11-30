import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Search, Coins } from "lucide-react";
import { Layout } from "@/components/Layout";
import { ToolCard } from "@/components/ToolCard";
import { Input } from "@/components/ui/input";
import { tools } from "@/lib/tools";
import { useAuth } from "@/hooks/useAuth";
import { useUserCredits } from "@/hooks/useUserCredits";
import { motion, riseItem, staggerContainer, Reveal, RevealGroup } from "@/components/motion/Reveal";
import { Seo } from "@/components/Seo";
import { Hero3D } from "@/components/Hero3D";

const Index = () => {
  const [query, setQuery] = useState("");
  const { user } = useAuth();
  const { credits } = useUserCredits();


  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return tools;
    return tools.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q) ||
        t.keywords.some((k) => k.includes(q))
    );
  }, [query]);

  return (
    <Layout>
      <Seo
        title="Convertify - All-in-One Digital Tools"
        description="Convertify is an all-in-one digital tools platform for file conversion, QR codes, developer utilities, encoding, formatting, productivity tools, and more."
        path="/"
        jsonLd={[
          {
            "@context": "https://schema.org",
            "@type": "Organization",
            name: "Convertify",
            alternateName: "Convertify",
            url: "https://convertivy.lovable.app/",
            logo: "https://convertivy.lovable.app/favicon.png",
            description:
              "Convertify is an all-in-one digital tools platform for file conversion, QR codes, developer utilities, encoding, formatting and productivity tools.",
          },
        ]}

      />
      {/* Hero */}
      <section className="relative h-screen min-h-[640px] overflow-hidden border-b border-border">
        <Hero3D className="absolute inset-0" />
        <div className="relative z-10 flex h-full flex-col items-center justify-center px-6 text-center">
          <motion.p variants={riseItem} initial="hidden" animate="show" className="mb-6 text-[14px] font-semibold uppercase tracking-[0.188em] text-muted-foreground">
            Convertify
          </motion.p>
          <motion.h1
            variants={riseItem}
            initial="hidden"
            animate="show"
            className="max-w-5xl text-[32px] font-semibold uppercase tracking-[0.067em] md:text-[38px]"
          >
            One Space. Endless Possibilities.
          </motion.h1>
          <motion.p
            variants={riseItem}
            initial="hidden"
            animate="show"
            className="mx-auto mt-5 max-w-2xl text-[16px] font-light uppercase tracking-[0.132em] text-muted-foreground md:text-[18px]"
          >
            Your digital workspace for smarter tools, seamless workflows, and limitless productivity.
          </motion.p>
          <motion.div variants={riseItem} initial="hidden" animate="show" className="mt-10 flex flex-col gap-4 sm:flex-row">
            <button
              onClick={() => document.getElementById("tools")?.scrollIntoView({ behavior: "smooth" })}
              className="border border-foreground bg-transparent px-[30px] py-[15px] text-[15px] font-medium uppercase tracking-[0.132em] text-foreground transition-smooth hover:bg-foreground hover:text-background"
            >
              Explore Tools
            </button>
            <Link
              to={user ? "/pricing" : "/auth"}
              className="border border-foreground bg-transparent px-[30px] py-[15px] text-[15px] font-medium uppercase tracking-[0.132em] text-foreground transition-smooth hover:bg-foreground hover:text-background"
            >
              Get Started
            </Link>
          </motion.div>
        </div>
      </section>

      {/* Tools grid */}
      <section id="tools" className="container py-16 md:py-24">
        <Reveal className="mb-6 flex items-end justify-between">
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div>
              <h2 className="text-2xl font-semibold uppercase tracking-[0.15em]">
                {query ? "Results" : "Explore Tools"}
              </h2>
              <p className="mt-2 text-sm text-muted-foreground">
                {filtered.length} {filtered.length === 1 ? "tool" : "tools"} available
              </p>
            </div>
            <div className="relative w-full md:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search tools..."
                className="h-10 border-border bg-card pl-9 text-sm"
                aria-label="Search tools"
              />
            </div>
          </div>
        </Reveal>

        {filtered.length === 0 ? (
          <div className="border border-dashed border-border bg-card p-12 text-center">
            <p className="text-muted-foreground">
              No tools match <span className="font-semibold text-foreground">"{query}"</span>. Try a different search.
            </p>
          </div>
        ) : (
          <RevealGroup className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filtered.map((tool) => (
              <ToolCard key={tool.slug} tool={tool} />
            ))}
          </RevealGroup>
        )}
      </section>
    </Layout>
  );
};

export default Index;
