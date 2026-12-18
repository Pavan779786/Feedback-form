import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { UserRound } from "lucide-react";
import { getStudentSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ProfileClient, type ProfileStudent } from "@/components/student/profile-client";

export const metadata: Metadata = { title: "Profile & Security" };
export const dynamic = "force-dynamic";

export default async function StudentProfilePage() {
  const session = await getStudentSession();
  if (!session) redirect("/login?next=/student/profile");

  const student = await prisma.student.findUnique({
    where: { id: session.sub },
    select: {
      name: true,
      email: true,
      phone: true,
      rollNumber: true,
      createdAt: true,
      lastLoginAt: true,
      course: { select: { code: true, name: true } },
      batch: { select: { name: true } },
    },
  });
  if (!student) redirect("/login");

  const profile: ProfileStudent = {
    name: student.name,
    email: student.email,
    phone: student.phone,
    rollNumber: student.rollNumber,
    course: student.course ? `${student.course.code} · ${student.course.name}` : null,
    batch: student.batch?.name ?? null,
    createdAt: student.createdAt.toISOString(),
    lastLoginAt: student.lastLoginAt ? student.lastLoginAt.toISOString() : null,
  };

  return (
    <div>
      <div className="mb-6">
        <span className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.035] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-violet-200/90">
          <UserRound className="h-3 w-3" /> Account
        </span>
        <h2 className="font-display text-2xl font-semibold tracking-tight text-white sm:text-[28px]">Profile &amp; Security</h2>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-400">
          Manage your personal details and keep your account secure. Your name is shown on the feedback forms assigned to you unless the form is anonymous.
        </p>
      </div>
      <ProfileClient student={profile} />
    </div>
  );
}
