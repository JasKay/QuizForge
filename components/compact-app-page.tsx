import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { ArrowLeft, ArrowRight, ChevronRight } from "lucide-react";

export function AppPageTitle({ title, description }: { title: string; description?: string }) {
  return <header className="tc-page-heading"><h1>{title}</h1>{description && <p>{description}</p>}</header>;
}

export function AppFeature({ title, description, href, action, icon: Icon, tone }: { title: string; description: string; href: string; action: string; icon?: LucideIcon; tone?: "arcade" | "quest" | "spotlight" }) {
  return (
    <div className="tc-page-feature" data-tone={tone}>
      <div className="tc-game-feature-copy">{Icon && <span className="tc-game-emblem"><Icon size={22} aria-hidden="true" /></span>}<div><h2>{title}</h2><p>{description}</p></div></div>
      <Link href={href} className="tc-page-action">{action}<ArrowRight size={16} aria-hidden="true" /></Link>
    </div>
  );
}

export function AppOption({ title, description, href, icon: Icon }: { title: string; description: string; href: string; icon: LucideIcon }) {
  return (
    <li><Link href={href} className="tc-page-option">
      <span className="tc-page-option-icon"><Icon size={17} aria-hidden="true" /></span>
      <span><strong>{title}</strong><small>{description}</small></span>
      <ChevronRight size={15} aria-hidden="true" />
    </Link></li>
  );
}

export function AppTrail({ href, children }: { href: string; children: React.ReactNode }) {
  return <Link className="tc-app-trail" href={href}><ArrowLeft size={15} aria-hidden="true" />{children}</Link>;
}
