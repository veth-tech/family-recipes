import { createMiddleware } from "hono/factory";
import { auth } from "./auth";

export type AuthUser = { id: string; name: string; email: string };

export type AppEnv = {
  Variables: { user: AuthUser };
};

/** Resolve the session user without rejecting anonymous requests. */
export async function getSessionUser(headers: Headers): Promise<AuthUser | null> {
  const session = await auth.api.getSession({ headers });
  if (!session) return null;
  return {
    id: session.user.id,
    name: session.user.name,
    email: session.user.email,
  };
}

/** Middleware: rejects unauthenticated requests, exposes the user as c.get("user") */
export const requireAuth = createMiddleware<AppEnv>(async (c, next) => {
  const user = await getSessionUser(c.req.raw.headers);
  if (!user) {
    return c.json({ error: "Unauthorized" }, 401);
  }
  c.set("user", user);
  await next();
});
