import { run } from "@openai/agents";
import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { appProjects, db } from "@/db";
import { currentAppUser } from "@/lib/cloudhike-auth";
import { getScreenAgent } from "@/lib/openai-agent";

export const runtime = "nodejs";

type AgentRequest = {
  action?: "plan" | "revise" | "generate";
  message?: string;
  plan?: string;
  screen?: { name?: string; purpose?: string; order?: number };
  previousScreens?: string[];
};

function eventLine(value: Record<string, unknown>) {
  return new TextEncoder().encode(`${JSON.stringify(value)}\n`);
}

export async function POST(request: Request, context: { params: Promise<{ projectId: string }> }) {
  const user = await currentAppUser();
  if (!user) return NextResponse.json({ error: "Sign in to work with your project." }, { status: 401 });

  const { projectId: rawProjectId } = await context.params;
  const projectId = Number(rawProjectId);
  if (!Number.isSafeInteger(projectId) || projectId < 1) return NextResponse.json({ error: "Project not found." }, { status: 404 });

  const [project] = await db.select().from(appProjects)
    .where(and(eq(appProjects.id, projectId), eq(appProjects.userId, user.id)))
    .limit(1);
  if (!project) return NextResponse.json({ error: "Project not found." }, { status: 404 });

  let body: AgentRequest;
  try {
    body = await request.json() as AgentRequest;
  } catch {
    return NextResponse.json({ error: "The agent request was invalid." }, { status: 400 });
  }

  const action = body.action;
  if (action !== "plan" && action !== "revise" && action !== "generate") {
    return NextResponse.json({ error: "Choose a valid agent action." }, { status: 400 });
  }
  if (body.message && body.message.length > 8000) {
    return NextResponse.json({ error: "Keep your message under 8,000 characters." }, { status: 400 });
  }
  if (action === "revise" && (!body.message?.trim() || body.message.length > 8000 || !body.plan?.trim())) {
    return NextResponse.json({ error: "Add your requested change and the current plan." }, { status: 400 });
  }
  if (action === "generate" && (!body.plan?.trim() || !body.screen?.name?.trim() || !body.screen.purpose?.trim())) {
    return NextResponse.json({ error: "The approved plan and screen details are required." }, { status: 400 });
  }

  const input = action === "plan"
    ? `Create an app development plan for this user's request.\n\nUser request:\n${project.prompt}${body.message?.trim() ? `\n\nAdditional user direction:\n${body.message.slice(0, 8000)}` : ""}`
    : action === "revise"
      ? `Revise the current app development plan based on the user's feedback. Return the complete updated plan, not just the changes.\n\nOriginal request:\n${project.prompt}\n\nCurrent plan:\n${body.plan}\n\nUser feedback:\n${body.message}`
      : `Create the implementation brief for screen ${body.screen!.order ?? 1} of the approved app plan.\n\nOriginal request:\n${project.prompt}\n\nApproved plan:\n${body.plan}\n\nScreen to generate now:\n${body.screen!.name} - ${body.screen!.purpose}\n\nBriefs already generated for earlier screens:\n${(body.previousScreens ?? []).join("\n\n") || "None. This is the first screen."}`;

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (value: Record<string, unknown>) => controller.enqueue(eventLine(value));
      try {
        send({ type: "status", text: action === "plan" ? "Reading your request and identifying the app's core flow…" : action === "revise" ? "Applying your feedback to the full screen plan…" : `Designing screen ${body.screen!.order ?? 1}: ${body.screen!.name}…` });
        const agentRun = await run(getScreenAgent(), input, { stream: true, maxTurns: 4 });
        send({ type: "status", text: action === "generate" ? `Working through the layout and interactions for ${body.screen!.name}…` : "Drafting the detailed app plan…" });
        let text = "";
        for await (const fragment of agentRun.toTextStream()) {
          text += fragment;
          send({ type: "delta", text: fragment });
        }
        await agentRun.completed;
        if (agentRun.cancelled || !text.trim()) throw new Error("The agent did not return a complete response. Please try again.");
        send({ type: "complete", text });
      } catch (error) {
        const detail = error && typeof error === "object" ? error as { name?: string; status?: number; code?: string; type?: string } : {};
        console.error("[app-agent] Agent run failed", {
          name: detail.name ?? "UnknownError",
          status: detail.status,
          code: detail.code,
          type: detail.type,
        });
        const message = error instanceof Error && error.message.includes("OPENAI_API_KEY")
          ? "The AI agent is not configured. Add OPENAI_API_KEY to the server environment and restart the app."
          : detail.code === "credit_balance_exhausted" || detail.type === "insufficient_quota"
            ? "The OpenAI project has no API credits remaining. Add credits or use a funded API project, then retry this step."
          : detail.status === 401
            ? "OpenAI rejected the API key. Check OPENAI_API_KEY in .env and restart the development server."
            : detail.status === 403
              ? "This OpenAI project cannot use the configured model. Check its API permissions."
              : detail.status === 404
                ? "The configured OpenAI model is unavailable. Set OPENAI_MODEL to a model enabled for your project."
                : detail.status === 429
                  ? "OpenAI rate limits or project quota prevented this run. Check the project's usage and try again."
                  : detail.name === "APIConnectionError"
                    ? "The server could not connect to OpenAI. Check the network and try again."
                    : "The AI agent could not finish this step. Please try again.";
        send({ type: "error", text: message });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "content-type": "application/x-ndjson; charset=utf-8",
      "cache-control": "no-cache, no-transform",
      "x-content-type-options": "nosniff",
    },
  });
}
