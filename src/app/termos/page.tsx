import type { Metadata } from "next";
import { Prose } from "@/components/Prose";
import { SITE } from "@/lib/site";
import { AVULSO, DIAS_ARREPENDIMENTO, PLANOS, reais } from "@/lib/planos/catalogo";

export const metadata: Metadata = {
  title: "Termos de Uso",
  description: "Condições de uso do Lucavero Multiserviços.",
  alternates: { canonical: "/termos" },
};

export default function TermosPage() {
  return (
    <Prose title="Termos de Uso" updated="22 de dezembro de 2026">
      <p>
        Ao acessar e usar o <strong>{SITE.name}</strong> ({SITE.domain}), você
        concorda com estes Termos. Se não concordar, não utilize o site.
      </p>

      <h2>1. O serviço</h2>
      <p>
        O {SITE.name} oferece ferramentas online de utilidade prática
        (calculadoras, geradores, consultas e afins), mantidas por {SITE.owner}{" "}
        (CNPJ {SITE.cnpj}), com sede na {SITE.endereco}. A maior parte é gratuita; os serviços pagos têm as regras
        da seção 2.
      </p>

      <h2>2. Filmou, virou manual: planos e assinatura</h2>
      <p>
        O serviço transforma o vídeo de uma tarefa em um manual com texto e fotos.
        É pago, com um manual grátis para experimentar. Exige cadastro e se
        destina a maiores de 18 anos e a empresas.
      </p>
      <h3>Preços e limites</h3>
      <ul>
        {PLANOS.filter((p) => p.preco > 0).map((p) => (
          <li key={p.id}>
            <strong>{p.nome}:</strong> {reais(p.preco)} por mês, até {p.manuais} manuais por mês.
          </li>
        ))}
        <li>
          <strong>Pacote avulso:</strong> {reais(AVULSO.preco)}, pagamento único, {AVULSO.manuais} manuais
          que não vencem enquanto a conta existir.
        </li>
      </ul>
      <p>
        Os vídeos podem ter até 10 minutos. Os manuais do plano não acumulam para o
        mês seguinte. Se a geração falhar por erro nosso, o manual volta para o seu
        limite.
      </p>
      <h3>Pagamento e renovação</h3>
      <p>
        O pagamento é feito por Pix, boleto ou cartão na página do Asaas. A
        assinatura renova a cada mês, até você cancelar. O plano é liberado quando
        o Asaas confirma o pagamento. Em caso de atraso, o plano continua por 5
        dias; depois disso, a conta volta ao plano grátis até o pagamento. Mudanças
        de preço são avisadas por e-mail com pelo menos 30 dias de antecedência, e
        você pode cancelar antes que passem a valer.
      </p>
      <h3>Troca de plano</h3>
      <p>
        Ao aumentar, você paga a diferença entre os preços mensais e o novo limite
        vale a partir da confirmação do pagamento. Ao diminuir, a troca vale na
        próxima mensalidade.
      </p>
      <h3>Cancelamento</h3>
      <p>
        Você cancela quando quiser em <a href="/conta">Minha conta</a>, sem multa e
        sem precisar falar com ninguém. Não há novas cobranças, e o plano continua
        até o fim do período já pago.
      </p>
      <h3>Direito de arrependimento</h3>
      <p>
        Conforme o art. 49 do Código de Defesa do Consumidor, você pode desistir em
        até {DIAS_ARREPENDIMENTO} dias da contratação e receber de volta tudo o que
        pagou, em <a href="/conta">Minha conta</a>. Para o pacote avulso e para
        pagamentos por boleto, peça a devolução por{" "}
        <a href={`mailto:${SITE.email}`}>{SITE.email}</a> ou pelo WhatsApp{" "}
        {SITE.whatsappDisplay}.
      </p>
      <h3>Sua responsabilidade sobre o conteúdo</h3>
      <ul>
        <li>
          O manual é escrito por inteligência artificial e pode conter erros. Confira
          tudo antes de usar, principalmente medidas, tempos e cuidados de segurança.
        </li>
        <li>
          Ele não substitui o responsável técnico nem comprova, sozinho, o
          cumprimento de normas da vigilância sanitária ou de segurança do trabalho.
        </li>
        <li>Tenha a autorização das pessoas que aparecem ou falam no vídeo.</li>
        <li>Os manuais são seus. O {SITE.name} não guarda cópia: salve o PDF.</li>
      </ul>

      <h2>3. Caráter informativo</h2>
      <p>
        Todo o conteúdo e resultados têm finalidade informativa e educativa. São
        <strong> estimativas</strong> baseadas em fórmulas e dados públicos e{" "}
        <strong>não constituem</strong> aconselhamento jurídico, contábil,
        financeiro ou profissional. Decisões tomadas com base nas ferramentas são
        de sua exclusiva responsabilidade.
      </p>

      <h2>4. Uso adequado</h2>
      <ul>
        <li>Não utilize o site para fins ilícitos ou fraudulentos.</li>
        <li>
          Ferramentas para desenvolvedores (como geração de CPF/CNPJ) destinam-se
          a testes de sistemas; não as use para simular identidades reais ou
          fraudar terceiros.
        </li>
        <li>Não tente sobrecarregar, invadir ou comprometer a infraestrutura.</li>
      </ul>

      <h2>5. Disponibilidade</h2>
      <p>
        O serviço é fornecido &ldquo;no estado em que se encontra&rdquo;. Algumas
        ferramentas dependem de APIs públicas de terceiros e podem ficar
        temporariamente indisponíveis. Não garantimos funcionamento ininterrupto
        nem exatidão absoluta dos resultados.
      </p>

      <h2>6. Limitação de responsabilidade</h2>
      <p>
        Na máxima extensão permitida pela lei, {SITE.owner} não se responsabiliza
        por perdas ou danos decorrentes do uso ou da impossibilidade de uso do
        site ou de suas ferramentas.
      </p>

      <h2>7. Propriedade intelectual</h2>
      <p>
        A marca, o layout e o código do {SITE.name} são protegidos. Os documentos
        que você gera com nossas ferramentas são seus e você pode usá-los
        livremente.
      </p>

      <h2>8. Publicidade</h2>
      <p>
        As ferramentas gratuitas são sustentadas por anúncios. Não nos responsabilizamos pelo
        conteúdo de sites de terceiros anunciados ou vinculados.
      </p>

      <h2>9. Alterações e foro</h2>
      <p>
        Podemos alterar estes Termos. Mudanças que afetem assinantes são avisadas
        por e-mail com pelo menos 30 dias de antecedência. Aplica-se a legislação
        brasileira, ficando eleito o foro do domicílio do consumidor para dirimir
        controvérsias.
      </p>

      <h2>10. Contato</h2>
      <p>
        Dúvidas sobre estes Termos:{" "}
        <a href={`mailto:${SITE.email}`}>{SITE.email}</a>.
      </p>
    </Prose>
  );
}
