import { NextRequest } from "next/server";
import { buscarPrestador } from "@/lib/db";
import { converterParaPdf, gerarDocx, nomeArquivo } from "@/lib/contrato";

const TIPOS = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
};

export async function GET(req: NextRequest, ctx: RouteContext<"/api/prestadores/[id]/contrato">) {
  const p = buscarPrestador(Number((await ctx.params).id));
  if (!p) return Response.json({ erro: "Não encontrado" }, { status: 404 });

  const data = req.nextUrl.searchParams.get("data");
  const docx = gerarDocx(p, data && /^\d{4}-\d{2}-\d{2}$/.test(data) ? data : undefined);

  let formato = req.nextUrl.searchParams.get("formato") === "docx" ? "docx" : "pdf";
  let arquivo: Buffer = docx;
  if (formato === "pdf") {
    try {
      const pdf = await converterParaPdf(docx);
      if (pdf) arquivo = pdf;
      else formato = "docx"; // sem Word nem LibreOffice: entrega o .docx
    } catch (e) {
      console.error("[pdf] conversão falhou, entregando DOCX:", e);
      formato = "docx";
    }
  }

  return new Response(new Uint8Array(arquivo), {
    headers: {
      "Content-Type": TIPOS[formato as "pdf" | "docx"],
      "Content-Disposition": `attachment; filename="${nomeArquivo(p, formato as "pdf" | "docx")}"`,
      "X-Formato": formato,
    },
  });
}
