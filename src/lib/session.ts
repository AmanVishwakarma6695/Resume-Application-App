import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { auth } from "@/lib/auth";

export type SessionUser = {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  role: string;
  banned: boolean;
};

/** Reads the session once per request (React cache) — the Data Access Layer entry point. */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const s = await auth().api.getSession({ headers: await headers() });
  if (!s) return null;
  const u = s.user as typeof s.user & { role?: string | null; banned?: boolean | null };
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    emailVerified: u.emailVerified,
    role: u.role ?? "user",
    banned: Boolean(u.banned),
  };
});

export const isAdmin = (u: Pick<SessionUser, "role">) => u.role === "admin" || u.role === "super_admin";

/** For pages: redirects to sign-in when there's no session. */
export async function requireUser(): Promise<SessionUser> {
  const u = await getSessionUser();
  if (!u) redirect("/sign-in");
  if (u.banned) redirect("/sign-in?error=suspended");
  return u;
}

export async function requireAdmin(): Promise<SessionUser> {
  const u = await requireUser();
  if (!isAdmin(u)) redirect("/dashboard");
  return u;
}

export class AuthError extends Error {
  constructor(message = "You must be signed in.") {
    super(message);
    this.name = "AuthError";
  }
}

/** For server actions / route handlers: throws instead of redirecting. */
export async function assertUser(): Promise<SessionUser> {
  const u = await getSessionUser();
  if (!u || u.banned) throw new AuthError();
  return u;
}

export async function assertAdmin(): Promise<SessionUser> {
  const u = await assertUser();
  if (!isAdmin(u)) throw new AuthError("Admin access required.");
  return u;
}
