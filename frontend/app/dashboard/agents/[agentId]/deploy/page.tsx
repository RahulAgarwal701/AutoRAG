import type { Metadata } from "next";

import { DeployGuide } from "@/components/dashboard/deploy-guide";
import { PageHeader } from "@/components/dashboard/page-header";

export const metadata: Metadata = { title: "Deploy & API" };

export default async function DeployPage({ params }: { params: Promise<{ agentId: string }> }) {
  const { agentId } = await params;
  return (
    <>
      <PageHeader title="Deploy & API" description="Connect this agent to your product: call it from your backend with an API key, or add the chat widget to your website." />
      <DeployGuide agentId={agentId} />
    </>
  );
}
