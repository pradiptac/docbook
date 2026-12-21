import { prisma } from "@docbook/database";
import type { BetterAuthPlugin } from "better-auth";
import { APIError, createAuthEndpoint, getSessionFromCtx, sessionMiddleware } from "better-auth/api";
import { deleteSessionCookie, expireCookie, setSessionCookie } from "better-auth/cookies";
import { z } from "zod";
import { homePathForRoles } from "@/lib/role-home";

/**
 * "Log in as": a platform admin opens a short session as a patient, doctor or
 * clinic user to fix data for them. Modelled on Better Auth's admin plugin, but
 * the permission check uses Docbook's own UserRole table.
 *
 * - Only SUPER_ADMIN may start it, never for another SUPER_ADMIN, never nested.
 * - The admin's own session token is kept in a signed, httpOnly cookie and
 *   restored on stop; the borrowed session is deleted.
 * - A readable `docbook_impersonating` cookie only tells the banner to show.
 * - Start and stop are written to the audit log.
 */
export const IMPERSONATION_FLAG_COOKIE = "docbook_impersonating";
const SESSION_SECONDS = 60 * 60;

async function rolesOf(userId: string): Promise<string[]> {
  const rows = await prisma.userRole.findMany({ where: { userId }, select: { role: true } });
  return rows.map((r) => String(r.role));
}

export function impersonation() {
  return {
    id: "docbook-impersonation",
    schema: {
      session: {
        fields: {
          impersonatedBy: { type: "string", required: false, input: false },
        },
      },
    },
    endpoints: {
      impersonateUser: createAuthEndpoint(
        "/docbook/impersonate",
        { method: "POST", body: z.object({ userId: z.string().min(1) }), use: [sessionMiddleware] },
        async (ctx) => {
          const current = ctx.context.session;
          if ((current.session as { impersonatedBy?: string | null }).impersonatedBy) {
            throw new APIError("BAD_REQUEST", { message: "Go back to your own account first." });
          }
          if (!(await rolesOf(current.user.id)).includes("SUPER_ADMIN")) {
            throw new APIError("FORBIDDEN", { message: "Only platform admins can log in as a user." });
          }
          const target = await ctx.context.internalAdapter.findUserById(ctx.body.userId);
          if (!target) throw new APIError("NOT_FOUND", { message: "User not found." });
          if (target.id === current.user.id) {
            throw new APIError("BAD_REQUEST", { message: "This is your own account." });
          }
          const targetRoles = await rolesOf(target.id);
          if (targetRoles.includes("SUPER_ADMIN")) {
            throw new APIError("FORBIDDEN", { message: "You can't log in as another admin." });
          }

          const session = await ctx.context.internalAdapter.createSession(
            target.id,
            true,
            { impersonatedBy: current.user.id, expiresAt: new Date(Date.now() + SESSION_SECONDS * 1000) },
            true,
          );
          if (!session) throw new APIError("INTERNAL_SERVER_ERROR", { message: "Could not start the session." });

          const cookies = ctx.context.authCookies;
          deleteSessionCookie(ctx);
          const dontRemember = await ctx.getSignedCookie(cookies.dontRememberToken.name, ctx.context.secret);
          const adminCookie = ctx.context.createAuthCookie("admin_session");
          await ctx.setSignedCookie(
            adminCookie.name,
            `${current.session.token}:${dontRemember || ""}`,
            ctx.context.secret,
            cookies.sessionToken.attributes,
          );
          await setSessionCookie(ctx, { session, user: target }, true);
          ctx.setCookie(IMPERSONATION_FLAG_COOKIE, "1", {
            path: "/",
            sameSite: "lax",
            secure: cookies.sessionToken.attributes.secure,
            maxAge: SESSION_SECONDS,
          });

          await prisma.auditLog.create({
            data: {
              actorId: current.user.id,
              action: "user.impersonation.start",
              entityType: "User",
              entityId: target.id,
              metadata: { email: target.email, roles: targetRoles },
            },
          });
          return ctx.json({ home: homePathForRoles(targetRoles) });
        },
      ),
      stopImpersonating: createAuthEndpoint(
        "/docbook/stop-impersonating",
        { method: "POST", requireHeaders: true },
        async (ctx) => {
          const flag = ctx.context.createAuthCookie("admin_session");
          const done = () => {
            expireCookie(ctx, flag);
            ctx.setCookie(IMPERSONATION_FLAG_COOKIE, "", { path: "/", maxAge: 0 });
          };
          const session = await getSessionFromCtx(ctx);
          const adminId = (session?.session as { impersonatedBy?: string | null } | undefined)?.impersonatedBy;
          if (!session || !adminId) {
            done();
            return ctx.json({ home: "/login" });
          }
          const raw = await ctx.getSignedCookie(flag.name, ctx.context.secret);
          const [adminToken, dontRemember] = (typeof raw === "string" ? raw : "").split(":");
          const adminSession = adminToken ? await ctx.context.internalAdapter.findSession(adminToken) : null;
          await ctx.context.internalAdapter.deleteSession(session.session.token);
          if (!adminSession || adminSession.session.userId !== adminId) {
            deleteSessionCookie(ctx);
            done();
            return ctx.json({ home: "/login" });
          }
          await setSessionCookie(ctx, adminSession, !!dontRemember);
          done();
          await prisma.auditLog.create({
            data: {
              actorId: adminId,
              action: "user.impersonation.stop",
              entityType: "User",
              entityId: session.user.id,
              metadata: { email: session.user.email },
            },
          });
          return ctx.json({ home: "/admin/users" });
        },
      ),
    },
  } satisfies BetterAuthPlugin;
}
