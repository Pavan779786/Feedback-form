import { handler, readJson, json, ApiError } from "@/lib/api";
import { requireAdminApi } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formStatusSchema } from "@/lib/validation";
import { matchesForm } from "@/lib/audience";
import { logActivity } from "@/lib/audit";
import { formInclude, toFormDTO } from "@/lib/forms";

type Ctx = { params: Promise<{ id: string }> };

export const POST = handler(async (req: Request, ctx: Ctx) => {
  const session = await requireAdminApi();
  const { id } = await ctx.params;
  const { status } = formStatusSchema.parse(await readJson(req));

  const form = await prisma.feedbackForm.findUnique({
    where: { id },
    include: {
      questions: { select: { id: true, type: true } },
      formBatches: { select: { batchId: true } },
      formCourses: { select: { courseId: true } },
    },
  });
  if (!form) throw new ApiError("Feedback form not found", 404);

  const now = new Date();
  let notificationCount = 0;

  if (status === "PUBLISHED") {
    const contentQuestions = form.questions.filter((q) => q.type !== "SECTION");
    if (!contentQuestions.length) throw new ApiError("Add at least one question before publishing this form", 422);
    if (form.targetType === "BATCH" && !form.formBatches.length) throw new ApiError("Select at least one batch before publishing", 422);
    if (form.targetType === "COURSE" && !form.formCourses.length) throw new ApiError("Select at least one course before publishing", 422);
    if (form.deadline && form.deadline.getTime() <= now.getTime()) {
      throw new ApiError("The deadline is in the past. Update the deadline before publishing.", 422);
    }

    const students = await prisma.student.findMany({ where: { isActive: true }, select: { id: true, isActive: true, courseId: true, batchId: true } });
    const audienceIds = students.filter((s) => matchesForm(s, form)).map((s) => s.id);
    const submitted = await prisma.feedbackSubmission.findMany({
      where: { formId: id, status: "SUBMITTED", studentId: { in: audienceIds } },
      select: { studentId: true },
    });
    const submittedIds = new Set(submitted.map((s) => s.studentId));
    const recipients = audienceIds.filter((sid) => !submittedIds.has(sid));

    await prisma.$transaction(async (tx) => {
      await tx.feedbackForm.update({ where: { id }, data: { status: "PUBLISHED", publishedAt: now } });
      if (recipients.length) {
        await tx.notification.createMany({
          data: recipients.map((studentId) => ({
            studentId,
            title: `New feedback form: ${form.title}`,
            message: form.description || "A new feedback form is available in your portal. Share your response before the deadline.",
            type: "FORM" as const,
            link: `/student/feedback/${id}`,
          })),
        });
      }
    });
    notificationCount = recipients.length;
  } else if (status === "DRAFT") {
    await prisma.feedbackForm.update({ where: { id }, data: { status: "DRAFT" } });
  } else if (status === "CLOSED") {
    await prisma.feedbackForm.update({ where: { id }, data: { status: "CLOSED" } });
  } else {
    await prisma.feedbackForm.update({ where: { id }, data: { status: "ARCHIVED" } });
  }

  const verb = status === "PUBLISHED" ? "Published feedback form" : status === "DRAFT" ? "Moved feedback form to draft" : status === "CLOSED" ? "Closed feedback form" : "Archived feedback form";
  await logActivity({ type: "ADMIN", id: session.sub, name: session.name }, verb, "FeedbackForm", id, { title: form.title, notifications: notificationCount });

  const updated = await prisma.feedbackForm.findUniqueOrThrow({ where: { id }, include: formInclude });
  return json({ form: toFormDTO(updated), notified: notificationCount });
});
