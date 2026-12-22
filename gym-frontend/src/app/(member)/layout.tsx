import { PortalShell } from "@/components/portal/PortalShell";

export default function MemberLayout({ children }: { children: React.ReactNode }) {
  return <PortalShell role="member">{children}</PortalShell>;
}
