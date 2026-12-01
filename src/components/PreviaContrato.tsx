"use client";

import type { ReactNode } from "react";
import type { Prestador } from "@/lib/tipos";
import { dataPorExtenso, formatarEndereco, mascaraCpf } from "@/lib/validators";

/** Valor do contratado: destacado quando preenchido, traço quando vazio. */
function V({ children }: { children: string }) {
  return children.trim() ? (
    <mark className="rounded-[0.3em] bg-bronze-50 px-[0.25em] text-inherit ring-1 ring-bronze-200/70 transition-colors">
      {children}
    </mark>
  ) : (
    <span className="text-zinc-300">______________________</span>
  );
}

function Folha({ children, numero }: { children: ReactNode; numero: number }) {
  return (
    <div
      className="folha relative w-full overflow-hidden rounded-[0.4rem] bg-white bg-cover bg-top shadow-folha ring-1 ring-zinc-900/5"
      style={{ backgroundImage: "url(/papel-timbrado.jpg)" }}
    >
      <div className="folha-texto absolute inset-x-[12%] top-[14.5%] bottom-[13%] overflow-hidden text-justify text-black">
        {children}
      </div>
      <span className="absolute right-[5%] bottom-[2.5%] text-[1.5cqw] text-zinc-400">{numero}/2</span>
    </div>
  );
}

const T = ({ children }: { children: ReactNode }) => <p className="mt-[1.2em] font-bold">{children}</p>;
const P = ({ children }: { children: ReactNode }) => <p className="mt-[0.5em]">{children}</p>;

export function PreviaContrato({ p, dataIso }: { p: Prestador; dataIso: string }) {
  const servicos = p.servicos.filter((s) => s.trim());
  return (
    <div className="space-y-5">
      <Folha numero={1}>
        <p className="text-center font-bold">CONTRATO DE PRESTAÇÃO DE SERVIÇOS</p>
        <T>IDENTIFICAÇÃO DAS PARTES CONTRATANTES</T>
        <p className="mt-[0.6em] font-bold">CONTRATANTE</p>
        <p><b>Razão Social:</b> PRODUTIVA SERVIÇOS DE ENGENHARIA LTDA</p>
        <p><b>CNPJ:</b> 51.500.839.0001-20</p>
        <p className="text-left">
          <b>Endereço:</b> Av. Engenheiro Luís Carlos Berrini, 1748 – Sala 705 - Cidade Monções, São Paulo - SP, 04571-000
        </p>
        <p className="mt-[0.9em] font-bold">CONTRATADO</p>
        <p><b>NOME:</b> <V>{p.nome.toUpperCase()}</V></p>
        <p><b>CPF:</b> <V>{p.cpf ? mascaraCpf(p.cpf) : ""}</V></p>
        <p className="text-left"><b>ENDEREÇO:</b> <V>{formatarEndereco(p)}</V></p>
        <p><b>NATURALIDADE:</b> <V>{p.naturalidade}</V></p>
        <p><b>FUNÇÃO:</b> <V>{p.funcao}</V></p>
        <P>
          As partes acima identificadas têm, entre si, justo e acertado o presente Contrato de prestação de Serviços,
          que se regerá pelas cláusulas seguintes e pelas condições de preço, forma e termo de pagamento descritas no
          presente.
        </P>
        <T>DO OBJETO DO CONTRATO</T>
        <P><b>CLÁUSULA 1ª.</b> É objeto do presente contrato a prestação dos seguintes serviços:</P>
        <ul className="mt-[0.4em] space-y-[0.15em]">
          {(servicos.length ? servicos : [""]).map((s, i) => (
            <li key={i}>- <V>{s}</V></li>
          ))}
        </ul>
        <T>OBRIGAÇÕES DO CONTRATANTE</T>
        <P>
          <b>CLÁUSULA 2ª.</b> O CONTRATANTE deverá fornecer ao CONTRATADO todas as informações necessárias à
          realização do serviço, devendo especificar os detalhes necessários à perfeita consecução do mesmo, e a forma
          de como ele deve ser entregue.
        </P>
        <P><b>CLÁUSULA 3ª.</b> O CONTRATANTE deverá efetuar o pagamento na forma e condições estabelecidas na cláusula 6ª.</P>
        <T>OBRIGAÇÕES DO CONTRATADO</T>
        <P><b>CLÁUSULA 4ª.</b> O CONTRATADO deverá fornecer Nota Fiscal de Serviços, referente ao(s) pagamento(s) efetuado(s) pelo CONTRATANTE.</P>
      </Folha>

      <Folha numero={2}>
        <T>DO PREÇO E DAS CONDIÇÕES DE PAGAMENTO.</T>
        <P><b>CLÁUSULA 5ª.</b> O presente serviço será remunerado, conforme evolução de obra sendo pago dia 05 e 20 do mês.</P>
        <T>DA RESCISÃO IMOTIVADA</T>
        <P>
          <b>CLÁUSULA 6ª.</b> Poderá o presente instrumento ser rescindido por qualquer uma das partes, em qualquer
          momento, sem que haja qualquer tipo de motivo relevante, não obstante a outra parte deverá ser avisada
          previamente por escrito, no prazo de 10 dias.
        </P>
        <T>DO PRAZO</T>
        <P>
          <b>CLÁUSULA 9ª – DA ALTERIDADE E DA NATUREZA DA RELAÇÃO</b> As partes reconhecem que a presente contratação
          possui natureza exclusivamente civil e comercial, inexistindo qualquer vínculo empregatício entre a
          CONTRATANTE (Produtiva Serviços de Engenharia Ltda.) e o CONTRATADO. O CONTRATADO declara que exerce suas
          atividades de forma autônoma, assumindo integralmente os riscos e resultados de sua atividade profissional.
          Eventuais prejuízos, atrasos de pagamento ou inadimplência de clientes da CONTRATANTE não gerarão obrigação
          de repasse ou pagamento ao CONTRATADO.
        </P>
        <P>
          Fica expressamente reconhecido que não há subordinação jurídica, pessoalidade, habitualidade ou dependência
          econômica, cabendo ao CONTRATADO total liberdade na organização de sua execução de serviços, recursos e
          equipe.
        </P>
        <P>
          Fica ainda estabelecido que não há subordinação, habitualidade, pessoalidade ou dependência econômica,
          cabendo ao CONTRATADO gerir livremente sua equipe, meios e recursos necessários à execução dos serviços
          contratados.
        </P>
        <P>Por estarem assim justos e contratados, firmam o presente instrumento, em duas vias de igual teor.</P>
        <p className="mt-[1.5em] text-right font-bold">
          São Paulo, <V>{dataIso ? dataPorExtenso(dataIso) : ""}</V>.
        </p>
        <div className="mt-[4em] grid grid-cols-2 gap-[8%] text-center font-bold">
          <div className="border-t border-black pt-[0.3em]">CONTRATANTE</div>
          <div className="border-t border-black pt-[0.3em]">CONTRATADO</div>
        </div>
      </Folha>
    </div>
  );
}
