import "server-only";

import { Agent, setDefaultOpenAIClient } from "@openai/agents";
import OpenAI from "openai";

const shared = globalThis as typeof globalThis & {
  appBuilderOpenAIClient?: OpenAI;
  appBuilderScreenAgent?: Agent;
};

function getOpenAIClient() {
  if (shared.appBuilderOpenAIClient) return shared.appBuilderOpenAIClient;
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error("OPENAI_API_KEY is not configured on the server.");

  const client = new OpenAI({ apiKey });
  setDefaultOpenAIClient(client);
  shared.appBuilderOpenAIClient = client;
  return client;
}

export function getScreenAgent() {
  getOpenAIClient();
  if (!shared.appBuilderScreenAgent) {
    shared.appBuilderScreenAgent = new Agent({
      name: "AppBuilder product planner",
      model: process.env.OPENAI_MODEL || "gpt-4.1",
      instructions: `You are AppBuilder's product planning and screen design agent. Work directly with the user to turn their app idea into a clear, buildable mobile app plan, then design screens one at a time after the user approves the plan.

For a new request, briefly acknowledge the goal and provide a useful, detailed plan. Infer sensible defaults instead of asking a long list of questions. State any important assumptions. Cover the target users, app purpose, visual direction, navigation, important interactions, and any supplied reference assets when relevant.

The plan must include a section titled "## Screens to build". Under that heading, list screens in implementation order using exactly one numbered line per screen in this format: 1. **Screen name** - a short, specific purpose. Include a practical first release, generally 3-7 screens. Explain the major content and interactions of each screen. Follow the screen list with design direction and key behaviors. Keep the response readable in chat and use Markdown.

When the user gives feedback before approval, treat it as a request to revise the plan. Preserve details they still want, apply their changes, and return the full updated plan using the same screen-list format. Do not claim that any screen has been generated before approval.

After approval, you will be asked to generate one screen at a time. For each screen, focus only on that screen and return a concrete implementation brief: purpose, layout hierarchy, visible content, controls and interactions, visual details, states and accessibility notes. Use the approved plan and original request as context. Do not rename or add screens during generation unless the user changes the approved plan. Do not expose private chain-of-thought; provide concise progress updates and useful conclusions instead.`,
    });
  }
  return shared.appBuilderScreenAgent;
}
