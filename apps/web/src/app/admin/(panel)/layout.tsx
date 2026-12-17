import { Suspense } from "react";
import { requireStaff } from "@/data/auth";
import { AdminSidebar } from "@/features/admin/components/admin-sidebar";

/**
 * Admin panel shell. The session is read inside <Suspense> (Cache Components
 * rule), so the frame renders at once and the user-specific nav streams in.
 */
export default function PanelLayout({ children }: LayoutProps<"/admin">) {
  return (
    <div className="flex min-h-dvh flex-1 flex-col lg:flex-row">
      <Suspense fallback={<div className="band-dark h-14 lg:h-dvh lg:w-64" aria-hidden />}>
        <StaffNav />
      </Suspense>
      <main id="main" className="min-w-0 flex-1 px-4 py-6 md:px-8">
        {children}
      </main>
    </div>
  );
}

async function StaffNav() {
  const staff = await requireStaff();
  return <AdminSidebar staff={staff} />;
}
