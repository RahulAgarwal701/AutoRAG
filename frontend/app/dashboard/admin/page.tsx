import type { Metadata } from "next";

import { AdminConsole } from "@/components/dashboard/admin-console";

export const metadata: Metadata = { title: "Admin console" };

export default function AdminPage() {
  return <AdminConsole />;
}
