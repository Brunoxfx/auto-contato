import { Cadastro } from "@/components/Cadastro";

export default async function Page({ params }: PageProps<"/prestadores/[id]">) {
  const { id } = await params;
  return <Cadastro key={id === "novo" ? "novo" : "editar"} id={id} />;
}
