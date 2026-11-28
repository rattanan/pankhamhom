"use server";

import { randomUUID } from "node:crypto";
import { AiInputPolicyError } from "../../lib/ai/safety-policy";
import { OpenAiCompatibleClient } from "../../lib/ai/openai-compatible-client";
import { auditAuth, currentPkhAccount } from "../../lib/pankhamhom/auth";
import { answerWorkspaceQuestion, assistantRequest, buildWorkspaceContext, WORKSPACE_ASSISTANT_PROMPT_VERSION } from "../../lib/pankhamhom/assistant";
import { loadDataset } from "../../lib/pankhamhom/data";

const requestCooldown = new Map<string, number>();

export async function askPankhamhomAssistant(query: Record<string, string>, question: string, conversation: unknown) {
  const account = await currentPkhAccount();
  if (!account) return { status: 401 };

  const parsed = assistantRequest.safeParse({ query, question, conversation });
  if (!parsed.success) return { status: 400 };

  const apiUrl = process.env.OPENAI_API_URL?.trim();
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  const model = process.env.OPENAI_MODEL?.trim();
  if (!apiUrl || !apiKey || !model) return { status: 503 };

  const now = Date.now();
  for (const [actor, until] of requestCooldown) {
    if (until <= now) requestCooldown.delete(actor);
  }
  if (requestCooldown.has(account.id)) return { status: 429 };

  const dataset = loadDataset();
  if (!dataset) return { status: 503 };
  const context = buildWorkspaceContext(dataset, account, parsed.data.query);
  if (!context) return { status: 403 };

  requestCooldown.set(account.id, Infinity);
  const auditAction = "ai.pankhamhom-page-assistant.ask";
  const auditContext = {
    correlationId: randomUUID(),
    view: context.view,
    model,
    promptVersion: WORKSPACE_ASSISTANT_PROMPT_VERSION,
  };
  try {
    auditAuth(auditAction, account.id, "REQUESTED", auditContext);
    const client = new OpenAiCompatibleClient({ apiUrl, apiKey, model, timeoutMs: 15_000 });
    const answer = await answerWorkspaceQuestion(client, {
      question: parsed.data.question,
      conversation: parsed.data.conversation,
      context,
    });
    auditAuth(auditAction, account.id, "SUCCESS", auditContext);
    return { answer };
  } catch (error) {
    try {
      auditAuth(auditAction, account.id, "FAILURE", auditContext);
    } catch {
      // Keep the response sanitized if the private audit file is unavailable.
    }
    return { status: error instanceof AiInputPolicyError ? 400 : 503 };
  } finally {
    requestCooldown.set(account.id, Date.now() + 3_000);
  }
}
