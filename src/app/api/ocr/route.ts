import { extrairTexto } from "@/lib/ocr/extract";
import { interpretar } from "@/lib/ocr/detect";

const LIMITE = 15 * 1024 * 1024;

export async function POST(req: Request) {
  const form = await req.formData();
  const arquivo = form.get("arquivo");
  if (!(arquivo instanceof File)) return Response.json({ erro: "Envie um arquivo" }, { status: 400 });
  if (arquivo.size > LIMITE) return Response.json({ erro: "Arquivo maior que 15 MB" }, { status: 413 });
  if (!/^image\/|application\/pdf/.test(arquivo.type)) {
    return Response.json({ erro: "Use JPG, PNG, WEBP ou PDF" }, { status: 415 });
  }

  try {
    const { texto, confianca } = await extrairTexto(Buffer.from(await arquivo.arrayBuffer()), arquivo.type);
    return Response.json(interpretar(texto, confianca));
  } catch (e) {
    console.error("OCR falhou:", e);
    return Response.json({ erro: "Não consegui ler este arquivo" }, { status: 500 });
  }
}
