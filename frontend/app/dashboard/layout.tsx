import type { ReactNode } from "react";

import { Sidebar } from "@/components/dashboard/sidebar";
import { WorkspaceProvider } from "@/components/dashboard/user-context";

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <WorkspaceProvider>
      <div className="min-h-screen">
        <Sidebar />
        <main className="min-h-screen px-4 pb-12 pt-24 transition-[margin] duration-200 sm:px-6 lg:ml-[var(--sidebar-width,17rem)] lg:px-10 lg:pt-10">
          <div className="mx-auto max-w-7xl animate-fade-up">{children}</div>
        </main>
      </div>
    </WorkspaceProvider>
  );
}
