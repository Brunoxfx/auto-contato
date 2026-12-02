import { connection } from "next/server";
import { motorPdf } from "@/lib/contrato";

export async function GET() {
  await connection();
  const motor = await motorPdf();
  return Response.json({ pdf: motor !== null, motor });
}
