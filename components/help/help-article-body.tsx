import type { HelpArticleBlock } from "@/lib/help-articles";

export function HelpArticleBody({ blocks }: { blocks: HelpArticleBlock[] }) {
  return (
    <div className="space-y-5 text-sm leading-7 text-muted-foreground md:text-base md:leading-8">
      {blocks.map((block, i) => {
        if (block.type === "h2") {
          return (
            <h2 key={i} className="pt-2 text-lg font-semibold text-foreground md:text-xl">
              {block.text}
            </h2>
          );
        }
        if (block.type === "ul") {
          return (
            <ul key={i} className="list-disc space-y-2 pl-5">
              {block.items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          );
        }
        return <p key={i}>{block.text}</p>;
      })}
    </div>
  );
}
