import { prisma, json } from "../prisma";
import { notFound } from "../errors";
import { runAi, type AiActor } from "./gateway";
import { finalizeOutput, getTool, toolInputSchema } from "./tools";

export async function generate(actor: AiActor, toolKey: string, rawInput: unknown) {
  const tool = getTool(toolKey);
  if (!tool) throw notFound("Tool");
  const input = toolInputSchema(tool).parse(rawInput) as Record<string, string>;
  const output = finalizeOutput(tool.key, await runAi(actor, { feature: tool.key, quota: tool.quota ?? "ai", task: tool.task, input, schema: tool.schema }));
  return prisma.generation.create({
    data: { workspaceId: actor.workspace.id, userId: actor.user.id, tool: tool.key, platform: input.platform, title: (input.topic ?? input.text ?? tool.label).slice(0, 120), input: json(input), output: json(output) },
  });
}
