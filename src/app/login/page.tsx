import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getStudentSession } from "@/lib/auth";
import { LoginView } from "@/components/auth/login-view";

export const metadata: Metadata = { title: "Student sign in" };

export default async function StudentLoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  if (await getStudentSession()) redirect("/student");
  const { next } = await searchParams;
  return <LoginView role="student" next={next ?? null} />;
}
