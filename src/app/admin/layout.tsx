import type { ReactNode } from "react";
import { Suspense } from "react";
import { AdminShell } from "@/components/admin/admin-shell";
import { AdminAccessLoading } from "@/components/admin/admin-loading";
import { getAdminContext } from "@/lib/admin/server";
import "./admin.css";

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<AdminAccessLoading />}>
      <AuthenticatedAdminLayout>{children}</AuthenticatedAdminLayout>
    </Suspense>
  );
}

async function AuthenticatedAdminLayout({ children }: { children: ReactNode }) {
  const context = await getAdminContext();
  return (
    <AdminShell
      displayName={context.displayName}
      username={context.username}
      userId={context.user.id}
      role={context.membership.role}
      permissions={context.membership.permissions}
    >
      {children}
    </AdminShell>
  );
}
