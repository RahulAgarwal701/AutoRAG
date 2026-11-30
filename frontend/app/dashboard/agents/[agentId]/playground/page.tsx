import type { Metadata } from "next";

import { ChatPlayground } from "@/components/dashboard/chat-playground";

export const metadata: Metadata = { title: "Playground" };

export default async function PlaygroundPage({ params }: { params: Promise<{ agentId: string }> }) {
  const { agentId } = await params;
  return <ChatPlayground agentId={agentId} />;
}
