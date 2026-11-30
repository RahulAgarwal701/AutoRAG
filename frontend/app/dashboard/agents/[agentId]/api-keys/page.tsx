import { redirect } from "next/navigation";

export default async function ApiKeysPage({ params }: { params: Promise<{ agentId: string }> }) {
  const { agentId } = await params;
  redirect(`/dashboard/agents/${agentId}/deploy`);
}
