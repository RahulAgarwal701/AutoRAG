import type { Metadata } from "next";

import { AgentSettings } from "@/components/dashboard/agent-settings";

export const metadata: Metadata = { title: "Agent settings" };

export default async function AgentSettingsPage({ params }: { params: Promise<{ agentId: string }> }) {
  const { agentId } = await params;
  return <AgentSettings agentId={agentId} />;
}
