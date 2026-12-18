import Link from "next/link";
import { Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

export function Brand({
  href = "/",
  size = "md",
  compact = false,
  tagline = true,
  className,
}: {
  href?: string;
  size?: "sm" | "md" | "lg";
  compact?: boolean;
  tagline?: boolean;
  className?: string;
}) {
  const box = size === "lg" ? "h-11 w-11 rounded-[14px]" : size === "sm" ? "h-8 w-8 rounded-[10px]" : "h-9 w-9 rounded-xl";
  const icon = size === "lg" ? "h-5 w-5" : "h-4 w-4";
  const title = size === "lg" ? "text-[17px]" : size === "sm" ? "text-[12px]" : "text-[13px]";
  return (
    <Link href={href} className={cn("group inline-flex items-center gap-2.5", className)} aria-label="PAVAN POLAKA — home">
      <span
        className={cn(
          "relative grid shrink-0 place-items-center overflow-hidden bg-gradient-to-br from-violet-500 via-indigo-500 to-cyan-400 shadow-lg shadow-violet-500/30 transition-transform duration-300 group-hover:scale-105",
          box,
        )}
      >
        <span className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(255,255,255,0.55),transparent_55%)]" />
        <Sparkles className={cn("relative text-white", icon)} strokeWidth={2.2} />
      </span>
      {!compact ? (
        <span className="flex flex-col leading-none">
          <span className={cn("font-display font-bold tracking-[0.14em] text-white", title)}>PAVAN POLAKA</span>
          {tagline ? (
            <span className="mt-1 text-[9px] font-medium uppercase tracking-[0.22em] text-slate-500">Student Feedback OS</span>
          ) : null}
        </span>
      ) : null}
    </Link>
  );
}
