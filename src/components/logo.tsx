import { cn } from "@/lib/utils";
import { logoBox, mark, wordmark } from "../../assets/brand/shapes.json";

const Symbol = ({ plain }: { plain?: boolean }) => <g className={plain ? undefined : "text-violet-600 dark:text-violet-400"}><path d={mark.ring} fill="none" stroke="currentColor" strokeWidth={mark.stroke} strokeLinecap="round" strokeLinejoin="round" /><circle {...mark.dot} fill="currentColor" /></g>;
/** The official logo. Colours follow the theme. Inside a link, the link takes its name from it. */
export const Logo = ({ className }: { className?: string }) => <svg viewBox={logoBox.join(" ")} role="img" aria-label="GrowAI" className={cn("block h-7 w-auto text-zinc-50", className)}><Symbol /><path d={wordmark} fill="currentColor" /></svg>;
/** The symbol alone, where the name is already on the screen. `plain` takes the colour of the text around it. */
export const LogoMark = ({ className, plain }: { className?: string; plain?: boolean }) => <svg viewBox="7.5 7.5 49 49" aria-hidden className={cn("block h-7 w-7", className)}><Symbol plain={plain} /></svg>;
