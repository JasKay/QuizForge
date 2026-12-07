import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { ArrowRight, ChevronRight } from "lucide-react";

export function AppPageTitle({ title, description }: { title: string; description: string }) {
  return <header className="tc-page-heading"><h1>{title}</h1><p>{description}</p></header>;
}

export function AppFeature({ title, description, href, action }: { title: string; description: string; href: string; action: string }) {
  return (
    <div className="tc-page-feature">
      <div><h2>{title}</h2><p>{description}</p></div>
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
