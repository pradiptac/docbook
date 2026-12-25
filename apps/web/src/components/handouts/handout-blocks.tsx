import { Check } from "lucide-react";
import type { HandoutBlock } from "@docbook/business-logic/handout-library";

/** Renders the light handout format (headings, bullets, paragraphs). Server- and client-safe. */
export function HandoutBlocks({
  blocks,
  lang,
}: {
  blocks: HandoutBlock[];
  lang: "en" | "hi";
}) {
  const out: React.ReactNode[] = [];
  let list: HandoutBlock[] = [];
  const flush = (k: number) => {
    if (!list.length) return;
    out.push(
      <ul key={`l${k}`} className="flex flex-col gap-1.5">
        {list.map((b, i) => (
          <li key={i} className="flex items-start gap-2.5">
            <Check
              className="mt-1 size-3.5 shrink-0 text-hue-teal print:text-black"
              aria-hidden
            />
            <span>{b.text}</span>
          </li>
        ))}
      </ul>,
    );
    list = [];
  };
  blocks.forEach((b, i) => {
    if (b.kind === "li") {
      list.push(b);
      return;
    }
    flush(i);
    out.push(
      b.kind === "h" ? (
        <h3
          key={i}
          className="mt-2 font-heading text-base font-semibold text-hue-teal print:text-black"
        >
          {b.text}
        </h3>
      ) : (
        <p key={i}>{b.text}</p>
      ),
    );
  });
  flush(blocks.length);
  return (
    <div
      lang={lang}
      className={`flex flex-col gap-2 text-[15px] leading-relaxed ${lang === "hi" ? "leading-loose" : ""}`}
    >
      {out}
    </div>
  );
}
