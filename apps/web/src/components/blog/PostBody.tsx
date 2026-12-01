import { renderMarkdown } from "@/lib/blog";

// Typografia treści wpisu bez wtyczki „prose”: tylko tokeny (text-*, kolory), styl dla elementów Markdown.
export const prose = [
  "flex flex-col text-md text-ink",
  "[&_h2]:mt-8 [&_h2]:text-lg [&_h2]:font-bold [&_h2]:text-ink [&_h2]:sm:text-xl",
  "[&_h3]:mt-6 [&_h3]:text-md [&_h3]:font-semibold",
  "[&_p]:mt-3 [&_ul]:mt-3 [&_ol]:mt-3 [&_ul]:list-disc [&_ol]:list-decimal [&_ul]:pl-5 [&_ol]:pl-5 [&_li]:mt-2",
  "[&_a]:text-accent [&_a]:underline [&_a]:underline-offset-2 [&_a:hover]:opacity-80",
  "[&_strong]:font-semibold [&_hr]:my-8 [&_hr]:border-line",
  "[&_blockquote]:mt-3 [&_blockquote]:border-l-2 [&_blockquote]:border-line [&_blockquote]:pl-4 [&_blockquote]:text-muted",
  "[&>*:first-child]:mt-0 [overflow-wrap:anywhere]",
].join(" ");

/** Treść wpisu z Markdown (surowy HTML wyłączony, obrazy pominięte — patrz lib/blog.ts). */
export function PostBody({ body }: { body: string }) {
  return <div className={prose} dangerouslySetInnerHTML={{ __html: renderMarkdown(body) }} />;
}
