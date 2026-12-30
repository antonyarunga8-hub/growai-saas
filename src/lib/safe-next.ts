/** Only ever return to a path on this site. Parsed as a browser would, because "/<tab>/evil.test" also leads elsewhere. */
export function safeNext(v: string | null | undefined, otherwise = "/dashboard") {
  const here = "https://here.invalid";
  if (!v?.startsWith("/") || !URL.canParse(v, here)) return otherwise;
  const u = new URL(v, here);
  return u.origin === here && !u.pathname.startsWith("//") ? u.pathname + u.search + u.hash : otherwise;
}
