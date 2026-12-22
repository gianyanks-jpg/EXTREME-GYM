import { PortalShell } from "@/components/portal/PortalShell";

export default function CoachLayout({ children }: { children: React.ReactNode }) {
  return <PortalShell role="coach">{children}</PortalShell>;
}
