# Portal da Unidade TJMG — guia para quem vai instalar

Este guia é para você, magistrado(a) ou servidor(a), que quer o portal na sua unidade. Você não precisa saber programar: o Claude faz quase tudo pelo navegador do aplicativo dele e para nos pontos em que só você pode agir (entrar nas contas, aprovar permissões, colar chaves secretas).

**Tempo total:** cerca de 2 horas, que podem ser divididas em dias diferentes.
**Custo:** nenhum. Tudo roda em planos gratuitos (Google, GitHub e Vercel Hobby).

## O que o portal faz

- **Pedidos de assinatura em fila única**, com urgência (réu preso, liminar, prazo do dia) e aviso por e-mail ao juiz. Opção de conferência pela chefia antes da assinatura.
- **Pauta** das próximas semanas, lida da Google Agenda do gabinete, e **preparo das audiências**.
- **Avisos**, **providências** pedidas pelo juiz à equipe, **compromissos**, **equipe**, **fotos**, **números** da comarca.
- **Área da advocacia:** agendamento de despacho (presencial ou por vídeo) e indicação mensal de processos prioritários.
- **Infância e Juventude (opcional):** a Rede de proteção avisa que uma peça já está nos autos, e a Secretaria confere e encaminha.
- Acesso só para quem a unidade cadastra, com login pela conta Google.

## Antes de começar

1. **Converse com a TI do TJMG** sobre o uso de contas externas (Google, GitHub, Vercel) para o portal da unidade.
2. **Sigilo:** o portal guarda só número de processo e tipo de ato. Nunca peças, documentos ou dados de partes.
3. Tenha um **computador** com o **aplicativo Claude para desktop** instalado: é nele que o Claude usa o navegador por você.

## O que você vai precisar informar ao Claude

Separe antes; o Claude vai pedir tudo de uma vez:

| Informação | Exemplo |
|---|---|
| Nome completo e nome curto da unidade | 2ª Vara Cível da Comarca de Itabira / 2ª Vara Cível de Itabira |
| Comarca e sigla de 2 letras | Itabira / IT |
| Conta Google da unidade (será a dona de tudo) | gabinete.itabira@gmail.com |
| E-mail do juiz para avisos de urgência | juiz@... |
| Google Agenda das audiências | a agenda do gabinete |
| Endereço do fórum | Rua X, 100, Centro |
| Ficha do Fórum para a advocacia: nome do fórum, CEP, horário de atendimento, telefones e e-mails | Secretaria: (31) 3000-0000; Gabinete: … |
| Link fixo de videoconferência do juiz | link da sala |
| Equipe: nome, e-mail Google e cargo de cada um | planilha ou lista |
| (opcional) aniversário do município, plantões, telefones úteis, pastas de modelos no Drive | |

**Dica:** use uma conta Google da unidade, não a sua pessoal. Assim o portal continua com a unidade quando houver remoção ou promoção.

## O que só você faz (o Claude avisa na hora)

- Entrar nas contas Google, GitHub e Vercel (e digitar códigos por SMS, se pedidos).
- Clicar em **Permitir** quando o Google pedir autorização para o script da planilha.
- Baixar o arquivo de chave da conta de serviço e **colar o conteúdo** na Vercel, sem enviar ao Claude.
- Colar a **chave secreta do login** na Vercel.

## Como pedir ao Claude

1. Instale o **aplicativo Claude para desktop** (claude.ai/download) e entre na sua conta.
2. Abra uma conversa nova e cole esta frase:

> Leia o roteiro em https://raw.githubusercontent.com/portal-unidade-tjmg/portal-unidade-tjmg/main/docs/ROTEIRO-DO-AGENTE.md e me conduza, passo a passo, na instalação do Portal da Unidade TJMG na minha vara.

Pronto: o Claude lê o roteiro sempre na versão mais nova e conduz o resto. Não é preciso criar projeto nem instalar nada além do aplicativo.

*Opcional:* quem quiser pode adicionar a skill `portal-unidade-tjmg` (pasta `skill/` deste repositório) em Configurações › Capacidades › Skills; aí basta dizer "quero instalar o Portal da Unidade TJMG".

## Depois que estiver no ar

- **Cadastrar e tirar acesso:** página **Pessoas** do portal (só o juiz). Ela reúne, numa ficha por pessoa, acesso, aniversário, setor, atribuições, quem assume na ausência, ramal e WhatsApp, e tem uma aba para cadastrar os **advogados** locais. A aba Acessos da planilha é mantida em sincronia.
- **Parabéns:** no dia do aniversário, a pessoa vê uma faixa de parabéns e os colegas podem deixar mensagens. Só aparece para quem tem e-mail na ficha e foi confirmado pelo juiz na tela **Aniversários** (área do Magistrado), onde ele também pode vetar mensagens.
- **Produtividade:** para ligar o painel do gabinete, informe na aba **Unidade** o campo **Planilha de produtividade do gabinete** (planilha de controle de minutas, uma aba por mês). O painel só aparece para o juiz e o assessor do juiz.
- **Infância e Juventude:** para ligar, escreva **sim** no campo **Comunicações da Rede (infância)** da aba **Unidade** e inclua os agentes na página **Infância e Juventude** do portal. Cada agente entra com a conta Google cadastrada e só vê o que o órgão dele comunicou.
- **Dados da unidade, contatos, modelos, equipe, férias, aniversários:** abas da planilha. O portal atualiza em até 5 minutos.
- **Atualizações:** chegam sozinhas toda semana, vindas do modelo mantido no TJMG. Você não precisa fazer nada, salvo quando o aviso de atualização pedir para atualizar o Apps Script (o Claude faz isso por você).
