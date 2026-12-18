"use client";

import type { MessageKey } from "@docbook/i18n";
import { useT } from "./locale-provider";

/**
 * Renders a message whose key phrases are wrapped in `**` markers so each
 * locale can choose which words carry weight.
 */
export function TranslatedEmphasis({
  id,
  strongClassName = "font-semibold",
}: {
  id: MessageKey;
  strongClassName?: string;
}) {
  const t = useT();
  const parts = t(id).split("**");
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <strong key={i} className={strongClassName}>
        {part}
      </strong>
    ) : (
      <span key={i}>{part}</span>
    ),
  );
}
