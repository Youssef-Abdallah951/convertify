import { Link } from "react-router-dom";
import { ArrowRight, Coins, Gift } from "lucide-react";
import { motion } from "framer-motion";
import type { Tool } from "@/lib/tools";
import { CREDIT_COST } from "@/lib/tools";
import { riseItem } from "@/components/motion/Reveal";

export function ToolCard({ tool }: { tool: Tool }) {
  const Icon = tool.icon;
  return (
    <motion.div variants={riseItem} className="h-full">
      <motion.div
        whileHover={{ y: -8 }}
        whileTap={{ scale: 0.985 }}
        transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
        className="group h-full"
      >
        <Link
          to={`/tools/${tool.slug}`}
          className="relative flex h-full flex-col gap-4 border border-border bg-card p-6 transition-smooth group-hover:border-foreground group-hover:shadow-glow"
        >
          <div className="flex items-center justify-between">
            <span className="flex h-12 w-12 items-center justify-center border border-border bg-background text-foreground transition-smooth group-hover:-rotate-6 group-hover:scale-110">
              <Icon className="h-6 w-6" />
            </span>
            <span className="border border-border px-3 py-1 text-xs font-medium text-muted-foreground">
              {tool.category}
            </span>
          </div>
          <div>
            <h3 className="text-lg font-semibold text-foreground">{tool.title}</h3>
            <p className="mt-1 text-sm text-muted-foreground line-clamp-2">{tool.description}</p>
          </div>
          <div className="mt-auto flex items-center justify-between">
            <div className="flex items-center gap-1 text-sm font-medium text-primary">
              Open tool
              <ArrowRight className="h-4 w-4 transition-base group-hover:translate-x-1" />
            </div>
            {tool.premium ? (
              <span className="inline-flex items-center gap-1 border border-border px-2.5 py-0.5 text-xs font-medium text-foreground">
                <Coins className="h-3 w-3" />
                {CREDIT_COST} credits
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 border border-border px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
                <Gift className="h-3 w-3" />
                Free
              </span>
            )}
          </div>
        </Link>
      </motion.div>
    </motion.div>
  );
}
