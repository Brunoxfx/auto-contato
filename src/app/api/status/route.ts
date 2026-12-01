import { connection } from "next/server";
import { caminhoSoffice } from "@/lib/contrato";

export async function GET() {
  await connection();
  return Response.json({ libreoffice: Boolean(caminhoSoffice()) });
}
