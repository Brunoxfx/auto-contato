import { atualizarPrestador, buscarPorCpf, buscarPrestador, excluirPrestador } from "@/lib/db";
import { validarPrestador } from "@/lib/validar";

export async function GET(_req: Request, ctx: RouteContext<"/api/prestadores/[id]">) {
  const p = buscarPrestador(Number((await ctx.params).id));
  return p ? Response.json(p) : Response.json({ erro: "Não encontrado" }, { status: 404 });
}

export async function PUT(req: Request, ctx: RouteContext<"/api/prestadores/[id]">) {
  const id = Number((await ctx.params).id);
  const { prestador, erros } = validarPrestador(await req.json());
  if (Object.keys(erros).length) return Response.json({ erros }, { status: 422 });
  const existente = buscarPorCpf(prestador.cpf);
  if (existente && existente.id !== id) {
    return Response.json({ erros: { cpf: "CPF já cadastrado" }, existente }, { status: 409 });
  }
  const p = atualizarPrestador(id, prestador);
  return p ? Response.json(p) : Response.json({ erro: "Não encontrado" }, { status: 404 });
}

export async function DELETE(_req: Request, ctx: RouteContext<"/api/prestadores/[id]">) {
  excluirPrestador(Number((await ctx.params).id));
  return new Response(null, { status: 204 });
}
