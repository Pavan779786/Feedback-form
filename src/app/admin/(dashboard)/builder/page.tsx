import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Clock, Eye, FileText, ListTree, Plus, Rocket, Sparkles, Users } from "lucide-react";
import { BadgeCheck } from "lucide-react";
import { getFormList } from "@/lib/forms";
import { getTheme, formPhase, type FormStatusKey } from "@/lib/constants";
import { AdminPageHeader } from "@/components/admin/shell";
import { Reveal, Stagger, StaggerItem } from "@/components/ui/effects";
import { EmptyState, Pill, StatusBadge } from "@/components/ui/misc";
import { formatDate } from "@/lib/utils";

export const metadata: Metadata = { title: "Question Builder" };
export const dynamic = "force-dynamic";

const PHASE_TONE: Record<string, "emerald" | "cyan" | "amber" | "default"> = {
  live: "emerald",
  scheduled: "cyan",
  expired: "amber",
  closed: "amber",
  draft: "default",
  archived: "default",
};
const PHASE_LABEL: Record<string, string> = {
  live: "Live",
  scheduled: "Scheduled",
  expired: "Deadline passed",
  closed: "Closed",
  draft: "Draft",
  archived: "Archived",
};

export default async function AdminBuilderPickerPage() {
  const forms = await getFormList();
  const sorted = forms.slice().sort((a, b) => {
    const rank = (s: string) => (s === "DRAFT" ? 0 : s === "PUBLISHED" ? 1 : 2);
    return rank(a.status) - rank(b.status) || new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
  });
  const drafts = forms.filter((f) => f.status === "DRAFT").length;
  const live = forms.filter((f) => f.status === "PUBLISHED").length;
  const totalQ = forms.reduce((acc, f) => acc + f.questions.filter((q) => q.type !== "SECTION").length, 0);

  return (
    <div>
      <AdminPageHeader
        eyebrow="Build"
        title="Question Builder"
        description="Choose a feedback form to open in the visual builder. Drag-and-drop questions, add conditional logic, tune themes and preview exactly what students will experience."
        actions={
          <Link href="/admin/feedback" className="btn btn-primary btn-sm">
            <Plus className="h-4 w-4" /> New form
          </Link>
        }
      />

      <Reveal>
        <div className="mb-6 grid gap-3 sm:grid-cols-3">
          {[
            { label: "Total forms", value: forms.length, icon: FileText, tone: "border-violet-300/20 bg-violet-500/10 text-violet-200" },
            { label: "Live forms", value: live, icon: Rocket, tone: "border-emerald-300/20 bg-emerald-500/10 text-emerald-200" },
            { label: "Questions authored", value: totalQ, icon: Sparkles, tone: "border-cyan-300/20 bg-cyan-500/10 text-cyan-200" },
          ].map((s) => (
            <div key={s.label} className="glass flex items-center gap-3.5 rounded-2xl p-4">
              <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl border ${s.tone}`}>
                <s.icon className="h-4.5 w-4.5" />
              </span>
              <div>
                <p className="font-display text-2xl font-bold leading-none text-white tabular">{s.value}</p>
                <p className="mt-1.5 text-[12px] text-slate-400">{s.label}</p>
              </div>
            </div>
          ))}
        </div>
      </Reveal>

      {sorted.length === 0 ? (
        <div className="glass rounded-3xl">
          <EmptyState
            icon={ListTree}
            title="No feedback forms yet"
            description="Create your first feedback form to start building questions, then return here to design and refine it."
            action={
              <Link href="/admin/feedback" className="btn btn-primary">
                <Plus className="h-4 w-4" /> Create a feedback form
              </Link>
            }
          />
        </div>
      ) : (
        <Stagger className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {sorted.map((form) => {
            const theme = getTheme(form.theme);
            const phase = formPhase(form);
            const contentQ = form.questions.filter((q) => q.type !== "SECTION").length;
            const sections = form.questions.length - contentQ;
            const logicQ = form.questions.filter((q) => q.logic).length;
            return (
              <StaggerItem key={form.id}>
                <Link
                  href={`/admin/builder/${form.id}`}
                  className="glass gradient-ring group relative flex h-full flex-col overflow-hidden rounded-3xl transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_30px_70px_-30px_rgba(124,58,237,0.55)]"
                >
                  <div className="h-1.5 w-full shrink-0" style={{ background: theme.gradient }} />
                  <div
                    className="pointer-events-none absolute -right-20 -top-16 h-48 w-48 rounded-full opacity-25 blur-3xl transition-opacity duration-500 group-hover:opacity-50"
                    style={{ background: theme.from }}
                  />
                  <div className="relative flex flex-1 flex-col p-5">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={form.status as FormStatusKey} />
                      <Pill tone={PHASE_TONE[phase]}>{PHASE_LABEL[phase]}</Pill>
                      {form.isAnonymous ? (
                        <Pill tone="emerald">
                          <Eye className="h-3 w-3" /> Anonymous
                        </Pill>
                      ) : null}
                    </div>

                    <div className="mt-4 flex items-start gap-3.5">
                      <span
                        className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl text-white shadow-lg"
                        style={{ background: theme.gradient, boxShadow: `0 14px 34px -12px ${theme.glow}` }}
                      >
                        <ListTree className="h-5 w-5" />
                      </span>
                      <div className="min-w-0">
                        <h3 className="font-display text-[16px] font-semibold leading-snug tracking-tight text-white">{form.title}</h3>
                        <p className="mt-1 line-clamp-2 text-[12.5px] leading-relaxed text-slate-400">
                          {form.description || "No description yet."}
                        </p>
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap gap-1.5">
                      <span className="chip">
                        <BadgeCheck className="h-3 w-3 text-violet-300" /> {contentQ} question{contentQ === 1 ? "" : "s"}
                      </span>
                      {sections > 0 ? (
                        <span className="chip">
                          <FileText className="h-3 w-3 text-cyan-300" /> {sections} section{sections === 1 ? "" : "s"}
                        </span>
                      ) : null}
                      {logicQ > 0 ? (
                        <span className="chip">
                          <Sparkles className="h-3 w-3 text-sky-300" /> {logicQ} conditional
                        </span>
                      ) : null}
                    </div>

                    <div className="mt-auto flex items-center justify-between gap-3 border-t border-white/[0.06] pt-4 text-[11.5px] text-slate-500" style={{ marginTop: "auto" }}>
                      <span className="inline-flex items-center gap-1.5">
                        <Clock className="h-3.5 w-3.5" /> Updated {formatDate(form.updatedAt)}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Users className="h-3.5 w-3.5" /> {form.stats.submitted}/{form.stats.expected}
                      </span>
                    </div>
                  </div>
                  <div className="relative flex items-center justify-between border-t border-white/[0.06] px-5 py-3 text-[12.5px] font-semibold" style={{ color: theme.accent }}>
                    Open in builder
                    <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
                  </div>
                </Link>
              </StaggerItem>
            );
          })}
        </Stagger>
      )}

      <p className="mt-6 text-center text-[11.5px] text-slate-600">
        Drafts: {drafts} · Live: {live} · Total: {forms.length}
      </p>
    </div>
  );
}
