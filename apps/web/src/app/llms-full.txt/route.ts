import { connection } from "next/server";
import { llmsResponse, renderLlms } from "@/lib/llms";

/** The long form of /llms.txt: every speciality, city, article and answer. */
export async function GET() {
  await connection();
  return llmsResponse(await renderLlms(true));
}
