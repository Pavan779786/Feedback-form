import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getFormForBuilder } from "@/lib/forms";
import { prisma } from "@/lib/prisma";
import { BuilderClient } from "@/components/admin/builder-client";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const form = await getFormForBuilder(id).catch(() => null);
  return { title: form ? `Builder — ${form.title}` : "Question Builder" };
}

export default async function AdminBuilderFormPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [form, courses, batches] = await Promise.all([
    getFormForBuilder(id),
    prisma.course.findMany({ select: { id: true, name: true, code: true }, orderBy: { name: "asc" } }),
    prisma.batch.findMany({
      select: { id: true, name: true, code: true, courseId: true, course: { select: { code: true } } },
      orderBy: { name: "asc" },
    }),
  ]);
  if (!form) notFound();

  return (
    <BuilderClient
      form={form}
      courses={courses}
      batches={batches.map((b) => ({ id: b.id, name: b.name, code: b.code, courseId: b.courseId, courseCode: b.course.code }))}
    />
  );
}
