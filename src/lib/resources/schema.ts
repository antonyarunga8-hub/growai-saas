import { z } from "zod";
import type { Field, ResourceDef } from "./definitions";
import { httpUrl } from "../http";

const blank = (v: unknown) => (typeof v === "string" && v.trim() === "" ? null : v);

function base(f: Field): z.ZodType {
  switch (f.type) {
    case "text": return z.string().trim().max(f.max ?? 300);
    case "long": return z.string().trim().max(f.max ?? 10_000);
    case "email": return z.email().max(320).transform((v) => v.toLowerCase());
    case "url": return httpUrl;
    case "number": case "money": return z.number().int().min(f.min ?? 0).max(f.max ?? 2_147_483_647);
    case "date": return z.union([z.iso.datetime({ offset: true }), z.iso.date()]).transform((v) => new Date(v));
    case "select": return z.enum(f.options as [string, ...string[]]);
    case "tags": return z.array(z.string().trim().min(1).max(60)).max(30).transform((t) => [...new Set(t)]);
    case "bool": return z.boolean();
    case "relation": return z.string().max(60);
  }
}

/** Unknown and read-only keys are rejected, so workspaceId and friends can never be set by a client. */
export function resourceSchema(def: ResourceDef, mode: "create" | "update") {
  const shape: Record<string, z.ZodType> = {};
  for (const f of def.fields) {
    if (f.readOnly) continue;
    const hasDefault = f.default !== undefined;
    let type = base(f);
    if (f.required) type = f.type === "text" || f.type === "long" ? (type as z.ZodString).min(1, "Required") : type;
    else if (!hasDefault) type = z.preprocess(blank, type.nullable());
    shape[f.name] = mode === "update" ? type.optional() : f.required ? type : hasDefault ? type.default(f.default as never) : type.optional();
  }
  return z.strictObject(shape);
}
