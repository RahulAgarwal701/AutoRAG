import { authenticate } from "@/lib/server/backend";

export async function POST(request: Request): Promise<Response> {
  return authenticate("google", await request.json().catch(() => ({})));
}
