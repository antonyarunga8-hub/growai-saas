import test from "node:test";
import assert from "node:assert/strict";
import { cn } from "../lib/utils.ts";

test("cn merges class names properly", () => {
  const result = cn("text-white", "font-bold");
  assert.strictEqual(result, "text-white font-bold");
});

test("cn handles conditional class names", () => {
  const isActive = true;
  const isDisabled = false;
  const result = cn("btn", isActive && "btn-active", isDisabled && "btn-disabled");
  assert.strictEqual(result, "btn btn-active");
});

test("cn resolves conflicting Tailwind utility classes", () => {
  const result = cn("px-2 py-1", "px-4");
  assert.strictEqual(result, "py-1 px-4");
});
