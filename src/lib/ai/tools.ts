import { z } from "zod";
import { PLATFORMS } from "../platforms";

export interface ToolInput { name: string; label: string; type: "text" | "long" | "select"; options?: readonly string[]; required?: boolean; placeholder?: string }
export interface Tool {
  key: string; label: string; description: string; group: "Write" | "Plan" | "Video" | "Refine";
  inputs: ToolInput[]; task: string; schema: z.ZodObject; quota?: "strategy";
}

const s = z.string();
const list = z.array(s);
const o = z.strictObject;
const TONES = ["Conversational", "Inspirational", "Funny", "Bold", "Professional", "Storytelling", "Educational"] as const;

const topic = (label = "Topic", placeholder = "e.g. meal prep for night-shift nurses"): ToolInput => ({ name: "topic", label, type: "text", required: true, placeholder });
const platform: ToolInput = { name: "platform", label: "Platform", type: "select", options: PLATFORMS };
const tone: ToolInput = { name: "tone", label: "Tone", type: "select", options: TONES };
const goal: ToolInput = { name: "goal", label: "What should this achieve?", type: "text", placeholder: "e.g. newsletter sign-ups" };
const source = (label = "Your text"): ToolInput => ({ name: "text", label, type: "long", required: true });

export const TOOLS: Tool[] = [
  { key: "caption", label: "Caption", group: "Write", description: "Hook, body, call to action and hashtags.", inputs: [topic(), platform, tone, goal],
    task: "Write one post caption for the platform and topic. Keep it within the platform's length norms.", schema: o({ hook: s, caption: s, callToAction: s, hashtags: list }) },
  { key: "hooks", label: "Hooks", group: "Write", description: "Opening lines, each with the technique behind it.", inputs: [topic(), platform, tone],
    task: "Write 8 distinct opening hooks. For each, name the technique and explain in one sentence why it may hold attention.", schema: o({ hooks: z.array(o({ text: s, technique: s, why: s })) }) },
  { key: "ideas", label: "Content ideas", group: "Plan", description: "Ten ideas with a format and a purpose.", inputs: [topic("Niche or topic"), platform, goal],
    task: "Propose 10 distinct content ideas. Give each a format native to the platform and the audience need it serves.", schema: o({ ideas: z.array(o({ title: s, description: s, format: s, purpose: s })) }) },
  { key: "hashtags", label: "Hashtags", group: "Plan", description: "Grouped by reach, with ones to avoid.", inputs: [topic(), platform],
    task: "Recommend hashtags in three groups: broad, niche, community. List any to avoid and why. In 'note', say these are relevance suggestions, not live volume data.", schema: o({ broad: list, niche: list, community: list, avoid: z.array(o({ tag: s, reason: s })), note: s }) },
  { key: "linkedin", label: "LinkedIn post", group: "Write", description: "A post built around one clear point.", inputs: [topic(), tone, { name: "experience", label: "Your experience with it", type: "long", placeholder: "Facts and stories you want included" }],
    task: "Write a LinkedIn post around one clear point, short paragraphs, no engagement bait.", schema: o({ post: s, hashtags: list, firstComment: s }) },
  { key: "thread", label: "X thread", group: "Write", description: "Numbered posts, each under 280 characters.", inputs: [topic(), tone, { name: "points", label: "Points to cover", type: "long" }],
    task: "Write a thread of 5 to 9 posts. Every post must be at most 270 characters and stand on its own.", schema: o({ posts: z.array(s.refine((v) => v.length <= 280, "each post must be 280 characters or fewer")) }) },
  { key: "carousel", label: "Carousel", group: "Write", description: "Slide-by-slide copy with visual direction.", inputs: [topic(), platform, goal],
    task: "Write a 6 to 9 slide carousel: cover, one idea per slide, closing action. Include visual direction.", schema: o({ slides: z.array(o({ headline: s, body: s, visual: s })), caption: s }) },
  { key: "story", label: "Story sequence", group: "Write", description: "Frames with interaction prompts.", inputs: [topic(), goal],
    task: "Write a 4 to 6 frame story sequence. Suggest an interaction (poll, question, slider, link) only where it helps.", schema: o({ frames: z.array(o({ text: s, visual: s, interaction: s })) }) },
  { key: "video-script", label: "Video script", group: "Video", description: "Timed scenes with voiceover and on-screen text.", inputs: [topic(), platform, { name: "length", label: "Length", type: "select", options: ["30 seconds", "60 seconds", "3 minutes", "8 minutes"] }, tone],
    task: "Write a timed video script of the requested length.", schema: o({ title: s, scenes: z.array(o({ time: s, visual: s, voiceover: s, onScreenText: s })), callToAction: s }) },
  { key: "short-video", label: "Short-form concepts", group: "Video", description: "Five filmable concepts with a shot list.", inputs: [topic(), platform, { name: "resources", label: "What you can film with", type: "text", placeholder: "e.g. phone, home kitchen, no crew" }],
    task: "Propose 5 short-form video concepts that are realistic for the stated resources, with shot lists.", schema: o({ concepts: z.array(o({ title: s, hook: s, shots: list, whyItFits: s })) }) },
  { key: "youtube", label: "YouTube title & description", group: "Video", description: "Titles, description, tags and thumbnail text.", inputs: [topic("What the video covers"), { name: "outline", label: "Outline or transcript", type: "long" }],
    task: "Write 6 accurate title options under 70 characters, a searchable description, tags, and 3 thumbnail text options. Do not mislead about the content.", schema: o({ titles: list, description: s, tags: list, thumbnailText: list }) },
  { key: "seo", label: "Search & discovery", group: "Refine", description: "Titles, keywords and alt text that help people find it.", inputs: [source("Content to optimise"), platform],
    task: "Improve discoverability for the platform's own search: titles, description, keywords, alt text. In 'note', state that keyword suggestions are based on relevance, not measured search volume.", schema: o({ titles: list, description: s, keywords: list, altText: s, note: s }) },
  { key: "repurpose", label: "Repurpose", group: "Refine", description: "One piece turned into several formats.", inputs: [source("Original content"), goal],
    task: "Turn the content into 5 different formats across suitable platforms. Keep claims faithful to the original.", schema: o({ versions: z.array(o({ platform: s, format: s, text: s })) }) },
  { key: "adapt", label: "Adapt for each platform", group: "Refine", description: "The same message, native to each network.", inputs: [source("Original post")],
    task: "Rewrite the post natively for Instagram, TikTok, Facebook, LinkedIn, X and Threads. Respect each length limit and note what changed.", schema: o({ versions: z.array(o({ platform: s, text: s, whatChanged: s })) }) },
  { key: "rewrite", label: "Rewrite", group: "Refine", description: "Change the tone, keep the meaning.", inputs: [source(), tone, { name: "instruction", label: "Anything specific?", type: "text" }],
    task: "Rewrite the text in the requested tone without changing its facts. List the main changes.", schema: o({ rewritten: s, changes: list }) },
  { key: "polish", label: "Grammar & readability", group: "Refine", description: "Corrections you can check one by one.", inputs: [source()],
    task: "Correct grammar and improve readability while keeping the author's voice. List every correction with its reason.", schema: o({ corrected: s, corrections: z.array(o({ before: s, after: s, reason: s })) }) },
  { key: "cta", label: "Calls to action", group: "Refine", description: "Options matched to a goal, with a way to measure each.", inputs: [topic("Post or offer"), goal, platform],
    task: "Suggest 6 honest calls to action with no false urgency. For each give placement and the metric that would show whether it worked.", schema: o({ options: z.array(o({ text: s, placement: s, measureBy: s })) }) },
  { key: "score", label: "Content score", group: "Refine", description: "Six visible criteria, each with a reason and a fix.", inputs: [source("Content to score"), platform, goal],
    task: "Score the content 0 to 10 on exactly these criteria in this order: Hook, Clarity, Audience relevance, Originality, Call to action, Platform fit. Give a reason that quotes or refers to the text, and one concrete improvement for each.",
    schema: o({ criteria: z.array(o({ name: s, score: z.number().refine((n) => n >= 0 && n <= 10, "scores run from 0 to 10"), reason: s, improvement: s })) }) },
  { key: "replies", label: "Reply templates", group: "Write", description: "Five replies in different tones.", inputs: [topic("Scenario", "e.g. someone asks for the price in comments"), platform],
    task: "Write 5 authentic reply templates for the scenario, varied in tone. They are for one-to-one replies, not mass messaging.", schema: o({ templates: z.array(o({ reply: s, tone: s })) }) },
  { key: "growth-strategy", label: "Growth strategy", group: "Plan", quota: "strategy", description: "Milestones, content mix and a weekly plan.",
    inputs: [topic("Niche"), platform, { name: "followers", label: "Current followers", type: "text", placeholder: "e.g. 1,200" }, { ...goal, required: true }],
    task: "Create a growth strategy. Milestones describe work and leading indicators, not promised follower numbers. Each milestone needs a measurable check. Label any timing advice as a starting hypothesis to test.",
    schema: o({ strategy: o({
      milestones: z.array(o({ target: s, timeline: s, actions: list, measureBy: s })),
      contentStrategy: o({ postingFrequency: s, timesToTest: list, contentMix: z.array(o({ type: s, percentage: z.number() })) }),
      hashtagStrategy: o({ primary: list, secondary: list, avoid: list }), engagementTips: list, weeklyPlan: z.array(o({ day: s, task: s })),
    }) }) },
];
export const getTool = (key: string) => TOOLS.find((t) => t.key === key);

export function toolInputSchema(tool: Tool) {
  return z.strictObject(Object.fromEntries(tool.inputs.map((i) => {
    const base = i.type === "select" ? z.enum(i.options as [string, ...string[]]) : z.string().trim().max(i.type === "long" ? 12_000 : 400);
    return [i.name, i.required ? (base as z.ZodString).min(1, "Required") : z.preprocess((v) => (v === "" ? undefined : v), base.optional())];
  })));
}
/** Metadata only, for clients. */
export const publicTools = () => TOOLS.map(({ key, label, description, group, inputs }) => ({ key, label, description, group, inputs }));

/** The overall score is arithmetic we do, not a number the model picks. */
export function finalizeOutput(tool: string, output: Record<string, unknown>) {
  if (tool !== "score") return output;
  const criteria = output.criteria as { score: number }[];
  return { overall: Math.round((criteria.reduce((sum, c) => sum + c.score, 0) / Math.max(1, criteria.length)) * 10), howItIsCalculated: "Average of the criteria below, out of 100. A writing check, not a prediction of performance.", ...output };
}
