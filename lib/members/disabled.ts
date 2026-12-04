import prisma from "@/lib/prisma";

/**
 * Accounts an admin has disabled (User.disabledAt). They leave every public page: the
 * directory, profiles, the feed, mentors and job posts. Mentor and Job rows keep only the
 * user's id (no relation), so their lists filter with these ids. Disabled accounts are few.
 */
export async function disabledUserIds(): Promise<string[]> {
  const rows = await prisma.user.findMany({ where: { disabledAt: { not: null } }, select: { id: true } });
  return rows.map((u) => u.id);
}

export async function isUserDisabled(userId: string): Promise<boolean> {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { disabledAt: true } });
  return Boolean(user?.disabledAt);
}
