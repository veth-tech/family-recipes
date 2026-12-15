import { QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import type { LinksFunction } from "react-router";
import {
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
} from "react-router";

import "./global.css";
import { PixelClouds } from "./components/pixel-clouds";
import { useSession } from "./lib/auth-client";
import { queryClient } from "./lib/query-client";

export const links: LinksFunction = () => [
  {
    rel: "icon",
    type: "image/svg+xml",
    href: "/favicon.svg",
  },
  {
    rel: "preconnect",
    href: "https://fonts.googleapis.com",
  },
  {
    rel: "preconnect",
    href: "https://fonts.gstatic.com",
    crossOrigin: "anonymous",
  },
  {
    rel: "stylesheet",
    href: "https://fonts.googleapis.com/css2?family=DM+Sans:opsz,wght@9..40,100..1000&family=Source+Sans+3:opsz,wght@8..60,400..700&display=swap",
  },
];

export function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        {/* Private site — keep it out of search engines */}
        <meta name="robots" content="noindex, nofollow" />
        <Meta />
        <Links />
      </head>
      <body>
        {/* Clouds are the bottom layer; content and footer stack above it so
            nothing (sticky headers, dropdowns, cards) can fall underneath. */}
        <PixelClouds />
        <div className="relative z-10">{children}</div>
        <footer className="relative z-10 mt-12 border-t-2 border-border px-4 py-6 text-center text-xs text-foreground/60">
          <p>
            Made with <span aria-label="love">❤️</span> and <span aria-label="robots">🤖</span> in Montana
          </p>
          <p className="mt-1">
            A private recipe library for our friends &amp; family — not a
            public site.
          </p>
        </footer>
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

/**
 * Recipe responses depend on whether a session cookie is present (source URLs
 * are private). Drop cached data when the signed-in user changes so one auth
 * state never reuses another state's response.
 */
function AuthCacheBoundary({ children }: { children: React.ReactNode }) {
  const { data: session, isPending } = useSession();
  const userId = session?.user.id ?? null;
  const previousUserId = useRef<string | null | undefined>(undefined);

  useEffect(() => {
    // Wait for the session to settle so the first load never clears a query
    // that is still fetching.
    if (isPending) return;
    if (previousUserId.current !== undefined && previousUserId.current !== userId) {
      // Refetch active queries under the new auth state instead of clearing
      // them outright, so observers update immediately.
      void queryClient.invalidateQueries();
    }
    previousUserId.current = userId;
  }, [isPending, userId]);

  return <>{children}</>;
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthCacheBoundary>
        <Outlet />
      </AuthCacheBoundary>
    </QueryClientProvider>
  );
}
