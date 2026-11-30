export type SnippetLanguage = "curl" | "python" | "javascript" | "nextjs" | "stream-js" | "stream-python";

export const snippetTabs: { value: SnippetLanguage; label: string; language: string }[] = [
  { value: "curl", label: "cURL", language: "bash" },
  { value: "python", label: "Python", language: "python" },
  { value: "javascript", label: "Node.js", language: "javascript" },
  { value: "nextjs", label: "Next.js", language: "typescript" },
  { value: "stream-js", label: "Streaming (JS)", language: "javascript" },
  { value: "stream-python", label: "Streaming (Python)", language: "python" },
];

export function apiBaseUrl(): string {
  return (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000").replace(/\/$/, "");
}

export function appBaseUrl(): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL;
  if (configured) return configured.replace(/\/$/, "");
  return typeof window === "undefined" ? "http://localhost:3000" : window.location.origin;
}

export function envFile(agentId: string, apiKey?: string): string {
  return `# .env — keep this file out of git
AUTORAG_API_URL=${apiBaseUrl()}
AUTORAG_AGENT_ID=${agentId}
AUTORAG_API_KEY=${apiKey ?? "ark_live_paste_your_key_here"}`;
}

export function buildSnippet(language: SnippetLanguage, agentId: string, apiKey?: string): string {
  const base = apiBaseUrl();
  const key = apiKey ?? "ark_live_paste_your_key_here";
  const url = `${base}/v1/agents/${agentId}/chat`;
  switch (language) {
    case "curl":
      return `curl -X POST "${url}" \\
  -H "Authorization: Bearer ${key}" \\
  -H "Content-Type: application/json" \\
  -d '{"message": "What is in my documents?", "stream": false}'`;
    case "python":
      return `# pip install requests
import os
import requests

API_URL = os.environ.get("AUTORAG_API_URL", "${base}")
AGENT_ID = os.environ.get("AUTORAG_AGENT_ID", "${agentId}")
API_KEY = os.environ["AUTORAG_API_KEY"]  # never hard-code keys in source


def ask(question: str, session_id: str | None = None) -> dict:
    response = requests.post(
        f"{API_URL}/v1/agents/{AGENT_ID}/chat",
        headers={"Authorization": f"Bearer {API_KEY}"},
        json={"message": question, "session_id": session_id, "stream": False},
        timeout=60,
    )
    response.raise_for_status()
    return response.json()


result = ask("What is in my documents?")
print(result["answer"])
for citation in result["citations"]:
    print(f"[{citation.get('index')}] {citation['document']} (page {citation.get('page')})")

# Pass result["session_id"] to the next call to keep the conversation going.`;
    case "javascript":
      return `// Node.js 18+ (built-in fetch). Run on your server, never in the browser.
const API_URL = process.env.AUTORAG_API_URL ?? "${base}";
const AGENT_ID = process.env.AUTORAG_AGENT_ID ?? "${agentId}";
const API_KEY = process.env.AUTORAG_API_KEY;

export async function ask(question, sessionId = null) {
  const response = await fetch(\`\${API_URL}/v1/agents/\${AGENT_ID}/chat\`, {
    method: "POST",
    headers: {
      Authorization: \`Bearer \${API_KEY}\`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ message: question, session_id: sessionId, stream: false }),
  });
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error?.error?.message ?? \`AutoRAG request failed: \${response.status}\`);
  }
  return response.json(); // { session_id, answer, citations, usage }
}

const result = await ask("What is in my documents?");
console.log(result.answer);`;
    case "nextjs":
      return `// app/api/ask/route.ts — your key stays on the server
export async function POST(request: Request) {
  const { message, sessionId } = await request.json();
  const response = await fetch(
    \`\${process.env.AUTORAG_API_URL}/v1/agents/\${process.env.AUTORAG_AGENT_ID}/chat\`,
    {
      method: "POST",
      headers: {
        Authorization: \`Bearer \${process.env.AUTORAG_API_KEY}\`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ message, session_id: sessionId ?? null, stream: false }),
    },
  );
  return new Response(response.body, {
    status: response.status,
    headers: { "Content-Type": "application/json" },
  });
}

// In any client component:
// const res = await fetch("/api/ask", {
//   method: "POST",
//   headers: { "Content-Type": "application/json" },
//   body: JSON.stringify({ message: "What is in my documents?" }),
// });
// const { answer, citations, session_id } = await res.json();`;
    case "stream-js":
      return `// Stream tokens as they are generated (Server-Sent Events).
const response = await fetch("${url}", {
  method: "POST",
  headers: {
    Authorization: \`Bearer \${process.env.AUTORAG_API_KEY}\`,
    "Content-Type": "application/json",
    Accept: "text/event-stream",
  },
  body: JSON.stringify({ message: "Summarize my documents", stream: true }),
});

const reader = response.body.getReader();
const decoder = new TextDecoder();
let buffer = "";
while (true) {
  const { value, done } = await reader.read();
  if (done) break;
  buffer += decoder.decode(value, { stream: true });
  const events = buffer.split("\\n\\n");
  buffer = events.pop();
  for (const raw of events) {
    const event = raw.match(/^event: (.*)$/m)?.[1];
    const data = JSON.parse(raw.match(/^data: (.*)$/m)?.[1] ?? "null");
    if (event === "token") process.stdout.write(data.text);
    if (event === "citations") console.log("\\nSources:", data);
    if (event === "error") throw new Error(data.detail ?? "Stream failed");
  }
}`;
    case "stream-python":
      return `# Stream tokens as they are generated (Server-Sent Events).
import json
import os
import requests

with requests.post(
    "${url}",
    headers={
        "Authorization": f"Bearer {os.environ['AUTORAG_API_KEY']}",
        "Accept": "text/event-stream",
    },
    json={"message": "Summarize my documents", "stream": True},
    stream=True,
    timeout=120,
) as response:
    response.raise_for_status()
    event = None
    for line in response.iter_lines(decode_unicode=True):
        if line.startswith("event:"):
            event = line[6:].strip()
        elif line.startswith("data:"):
            data = json.loads(line[5:].strip())
            if event == "token":
                print(data["text"], end="", flush=True)
            elif event == "citations":
                print("\\nSources:", [c["document"] for c in data])`;
  }
}

export const sampleResponse = `{
  "session_id": "6f1c2a9e-3b4d-4c55-9a8e-2d7f0b1c4e21",
  "answer": "New employees get **18 paid leave days** per year [1].",
  "citations": [
    {
      "index": 1,
      "document": "Employee-Handbook.pdf",
      "page": 12,
      "snippet": "All full-time employees are entitled to 18 days of paid leave…",
      "link": "https://…signed-url…"
    }
  ],
  "usage": { "input_tokens": 812, "output_tokens": 64, "total_tokens": 876, "estimated": true }
}`;

export function widgetSnippet(agentId: string): string {
  return `<script
  src="${appBaseUrl()}/widget.js"
  data-agent-id="${agentId}"
  async>
</script>`;
}
