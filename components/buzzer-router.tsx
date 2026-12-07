"use client";
import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { authDestination, authLink, needsAccount, routeKind } from "@/lib/app-routes";
import BuzzerApp from "./buzzer-app";
import { TriviaClanLogo } from "./buzzer-shell";
import Workspace from "./workspace";
import { useAppViewport } from "./viewport-pages";

export default function BuzzerRouter() {
  useAppViewport();
  const path = usePathname();
  const router = useRouter();
  const { data: session, error, isPending, isRefetching, refetch } = authClient.useSession();
  const user = session?.user;
  const mustSignIn = !user && needsAccount(path);
  const entry = useRef<{ path: string; hasSession: boolean | null }>({ path, hasSession: null });
  if (entry.current.path !== path) entry.current = { path, hasSession: null };
  if (!isPending && !isRefetching && !error && entry.current.hasSession === null) {
    entry.current.hasSession = !!user;
  }
  const signedInEntry = !!user && (
    path === "/" || path === "/welcome" ||
    (entry.current.hasSession && ["/login", "/signup", "/onboarding"].includes(path))
  );
  const checking = isPending || (isRefetching && !user);

  useEffect(() => {
    if (checking) return;
    if (signedInEntry) {
      router.replace(authDestination(new URLSearchParams(window.location.search).get("next")));
    }
    if (mustSignIn && !error) {
      router.replace(authLink("/login", path + window.location.search + window.location.hash));
    }
  }, [checking, mustSignIn, signedInEntry, error, path, router]);

  if (mustSignIn && error && !checking) return (
    <main className="tc-not-found">
      <TriviaClanLogo />
      <h1>Couldn’t check your sign-in</h1>
      <p>Your account hasn’t changed. Try again to reopen this page.</p>
      <button type="button" className="tr-button tr-button-ink" onClick={() => void refetch()}>Try again</button>
    </main>
  );
  if (checking || mustSignIn || signedInEntry)
    return (
      <div className="buzzer-app bz-loading" role="status">
        <TriviaClanLogo />
        <p>{mustSignIn && !checking ? "Opening sign in…" : "Getting things ready…"}</p>
      </div>
    );

  return routeKind(path) === "game" ? <Workspace /> : <BuzzerApp />;
}
