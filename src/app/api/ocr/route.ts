import { lerDocumento } from "@/lib/ocr/extract";

const LIMITE = 20 * 1024 * 1024;

export async function POST(req: Request) {
  const form = await req.formData();
  const arquivo = form.get("arquivo");
  if (!(arquivo instanceof File)) return Response.json({ erro: "Envie um arquivo" }, { status: 400 });
  if (arquivo.size > LIMITE) return Response.json({ erro: "Arquivo maior que 20 MB" }, { status: 413 });
  if (/heic|heif/i.test(arquivo.type) || /\.hei[cf]$/i.test(arquivo.name)) {
    return Response.json(
      { erro: "Foto HEIC do iPhone: envie em JPG (Ajustes › Câmera › Formatos › Mais Compatível)" },
      { status: 415 },
    );
  }
  if (!/^image\/|application\/pdf/.test(arquivo.type)) {
    return Response.json({ erro: "Use JPG, PNG, WEBP ou PDF" }, { status: 415 });
  }

  try {
    const { tipo, campos, texto } = await lerDocumento(Buffer.from(await arquivo.arrayBuffer()), arquivo.type);
    return Response.json({ tipo, campos, texto });
  } catch (e) {
    console.error("OCR falhou:", e);
    return Response.json({ erro: "Não consegui abrir este arquivo. Tente outra foto ou PDF" }, { status: 500 });
  }
}
