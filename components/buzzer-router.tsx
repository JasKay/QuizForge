"use client";
import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { authLink, needsAccount, routeKind } from "@/lib/app-routes";
import BuzzerApp from "./buzzer-app";
import { TriviaClanLogo } from "./buzzer-shell";
import Workspace from "./workspace";
import { useAppViewport } from "./viewport-pages";

export default function BuzzerRouter() {
  useAppViewport();
  const path = usePathname();
  const router = useRouter();
  const { data: session, isPending } = authClient.useSession();
  const user = session?.user;
  const signUpRequired = !user && needsAccount(path);
  const signedInWelcome = !!user && (path === "/" || path === "/welcome");

  useEffect(() => {
    if (isPending) return;
    if (signUpRequired) router.replace(authLink("/onboarding", path + window.location.search + window.location.hash));
    if (signedInWelcome) router.replace("/home");
  }, [isPending, signUpRequired, signedInWelcome, path, router]);

  if (isPending || signUpRequired || signedInWelcome)
    return (
      <div className="buzzer-app bz-loading" role="status">
        <TriviaClanLogo />
        <p>{signUpRequired && !isPending ? "Create an account to continue…" : "Getting things ready…"}</p>
      </div>
    );

  return routeKind(path) === "game" ? <Workspace /> : <BuzzerApp />;
}
