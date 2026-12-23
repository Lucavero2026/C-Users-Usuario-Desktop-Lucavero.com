import type { Metadata } from "next";
import { Prose } from "@/components/Prose";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: "Política de Privacidade",
  description:
    "Como o Lucavero Multiserviços trata seus dados, conforme a LGPD.",
  alternates: { canonical: "/privacidade" },
};

export default function PrivacidadePage() {
  return (
    <Prose title="Política de Privacidade" updated="23 de dezembro de 2026">
      <p>
        Esta Política descreve como o <strong>{SITE.name}</strong> ({SITE.domain}),
        mantido por {SITE.owner} (CNPJ {SITE.cnpj}), trata dados pessoais, em
        conformidade com a Lei Geral de Proteção de Dados (Lei nº 13.709/2018 —
        LGPD).
      </p>

      <h2>1. Dados que coletamos</h2>
      <p>
        A maioria das nossas ferramentas funciona inteiramente no seu navegador e
        <strong> não envia seus dados para nossos servidores</strong>. Podemos
        tratar dados nas seguintes situações:
      </p>
      <ul>
        <li>
          <strong>Dados de uso e navegação:</strong> coletados automaticamente por
          cookies e serviços de análise e publicidade (ver seção 4).
        </li>
        <li>
          <strong>Dados fornecidos por você:</strong> quando entra em contato pelo
          formulário ou por e-mail (nome, e-mail e mensagem).
        </li>
        <li>
          <strong>Consultas a APIs públicas:</strong> ao usar ferramentas de
          consulta (CEP, CNPJ, cotações), o dado digitado é enviado ao serviço
          público correspondente apenas para retornar o resultado.
        </li>
        <li>
          <strong>Manual a partir de vídeo:</strong> o vídeo é lido no seu
          aparelho e não é enviado. O áudio e algumas imagens dele são enviados à
          OpenAI (transcrição) e à Anthropic (redação) apenas para gerar o manual.
          O {SITE.name} não guarda esse material.
        </li>
        <li>
          <strong>Conta e assinatura:</strong> guardamos seu e-mail, o plano, a
          quantidade de manuais feitos e o histórico de pagamentos. A senha fica
          protegida por criptografia e não temos acesso a ela. Nome e CPF ou CNPJ
          são enviados ao Asaas para emitir a cobrança; os dados do cartão são
          digitados na página do Asaas e não passam por nós.
        </li>
      </ul>

      <h2>2. Para que usamos</h2>
      <ul>
        <li>Fornecer e melhorar as ferramentas e a experiência do site.</li>
        <li>Criar sua conta, cobrar a assinatura e controlar o limite do plano (execução do contrato).</li>
        <li>Responder às suas mensagens de contato.</li>
        <li>Exibir publicidade e medir audiência de forma agregada.</li>
        <li>Cumprir obrigações legais.</li>
      </ul>

      <h2>3. Compartilhamento</h2>
      <p>
        Não vendemos seus dados. Podemos compartilhá-los com provedores que nos
        ajudam a operar o site, como Google (AdSense e Analytics), Supabase (cadastro
        e banco de dados), Asaas (pagamentos), Vercel (hospedagem), OpenAI e
        Anthropic (inteligência artificial) e as APIs
        públicas consultadas por você, sempre no limite necessário.
        Alguns desses provedores ficam fora do Brasil, e o envio segue as regras da
        LGPD para transferência internacional.
      </p>

      <h2>4. Cookies e publicidade</h2>
      <p>
        Utilizamos cookies próprios e de terceiros. O Google, como fornecedor
        terceirizado, utiliza cookies para exibir anúncios com base em visitas
        anteriores a este e outros sites. Você pode desativar a publicidade
        personalizada nas{" "}
        <a
          href="https://www.google.com/settings/ads"
          target="_blank"
          rel="noopener noreferrer"
        >
          Configurações de anúncios do Google
        </a>
        . Veja também nossa <a href="/cookies">Política de Cookies</a>.
      </p>

      <h2>5. Seus direitos (LGPD)</h2>
      <p>
        Você pode solicitar acesso, correção, exclusão, portabilidade ou informação
        sobre o tratamento dos seus dados, além de revogar consentimentos. Para
        apagar sua conta no {SITE.name}, use o botão em <a href="/conta">Minha conta</a>.
        O e-mail e a senha servem também para outros sites nossos, como o Redadito;
        por isso, esse botão não apaga o login nem os dados desses sites. Para apagar
        também o login, ou para os demais pedidos, escreva para <a href={`mailto:${SITE.email}`}>{SITE.email}</a>.
      </p>

      <h2>6. Segurança e retenção</h2>
      <p>
        Adotamos medidas técnicas e organizacionais razoáveis para proteger os
        dados e os mantemos apenas pelo tempo necessário às finalidades descritas
        ou exigido por lei. Ao apagar a conta, o plano, os manuais
        contados e o histórico de pagamentos saem do nosso banco. Ficam o login e, se
        você já usou o manual grátis, essa informação, para que ele não seja usado de
        novo. Os registros de pagamento continuam no Asaas pelo prazo que a lei exige.
      </p>

      <h2>7. Alterações</h2>
      <p>
        Esta Política pode ser atualizada. A data de revisão sempre constará no
        topo. Mudanças relevantes serão sinalizadas no site.
      </p>

      <h2>8. Contato do controlador</h2>
      <p>
        {SITE.owner} — CNPJ {SITE.cnpj} — {" "}
        <a href={`mailto:${SITE.email}`}>{SITE.email}</a>.
      </p>
    </Prose>
  );
}
