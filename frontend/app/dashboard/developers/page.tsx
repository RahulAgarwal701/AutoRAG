import type { Metadata } from "next";

import { DeveloperDocs } from "@/components/dashboard/developer-docs";

export const metadata: Metadata = { title: "API & developers" };

export default function DevelopersPage() {
  return <DeveloperDocs />;
}
