import { connection } from "next/server";
import { llmsResponse, renderLlms } from "@/lib/llms";

/** A Markdown map of the site for AI assistants (llmstxt.org). */
export async function GET() {
  await connection();
  return llmsResponse(await renderLlms(false));
}
