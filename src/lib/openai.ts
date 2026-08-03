import OpenAI from "openai";
export const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
export const PLAN_LIMITS = {
  FREE: { captions: 5, ideas: 5, bio: 1, growth: 2, scheduler: 5, replies: 3 },
  PRO: { captions: Infinity, ideas: Infinity, bio: Infinity, growth: Infinity, scheduler: Infinity, replies: Infinity },
  AGENCY: { captions: Infinity, ideas: Infinity, bio: Infinity, growth: Infinity, scheduler: Infinity, replies: Infinity },
};

