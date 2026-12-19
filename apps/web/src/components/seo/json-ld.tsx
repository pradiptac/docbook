import { jsonLdHtml, type JsonLd } from "@/lib/structured-data";

/** schema.org data for search engines ("<" escaped as \u003c). */
export function JsonLdScript({ data }: { data: JsonLd | JsonLd[] }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdHtml(data) }} />;
}
