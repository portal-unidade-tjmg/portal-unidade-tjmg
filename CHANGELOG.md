# Novidades do modelo

Cada linha diz o que mudou e se a unidade precisa fazer algo. **"Apps Script: sim"** significa que é preciso colar de novo os arquivos indicados de `apps-script/` e publicar uma nova versão do app da Web (o Claude faz isso pela skill).

## 2026-12-29 — versão 2.37

- **Dock sempre à vista:** no computador a dock aparece com o menu lateral aberto ou recolhido, centrada na área de conteúdo.
- **Botão "Novo":** as ações rápidas do Início (pedir assinatura, nova providência, enviar aviso, compromisso, agendar despacho, foto da comarca) passaram a um botão amarelo na ponta da dock, disponível em qualquer página. No celular e no tablet a fila de botões do Início continua.
- **Subabas na família da dock:** as abas do Plantão e de Providências ficaram sem contorno, com a mesma sombra e o mesmo canto da dock; a opção ativa em azul-marinho e a contagem em selo redondo.
- Apps Script: não. Planilhas: não.

## 2026-12-29 — versão 2.36

- **Números em grade:** a página Números passou a uma grade fixa de sete quadros (quatro colunas no computador, duas no tablet, uma no celular), só com dado que o portal já lê: acervo e pendentes líquidos com julgados por mês, conclusos para decisão e para julgamento, casos novos e baixados em linhas (com a tabela mês a mês recolhida), últimos 12 meses, suspensos e a fila de assinaturas (os assinados aparecem só para o magistrado). As abas de indicadores saíram; a comparação por período continua.
- **Selos na dock:** contagem em Assinaturas (fila, para o magistrado) e no Plantão (o que depende de quem entrou).
- Apps Script: não. Planilhas: não.

## 2026-12-29 — versão 2.35

- **Régua de letras:** uma família (Red Hat) em duas variantes, cinco tamanhos (40, 20, 16, 15, 13) e três pesos (400, 600, 700) no site todo. Os tamanhos e pesos dos estilos foram reescritos para a régua.
- **Menos "modelo pronto":** cabeçalho do Início sóbrio (data em texto, um título, resumo como subtítulo); botões com canto de 8 px e selos de 6 px no lugar das pílulas; uma elevação só nas caixas; abas do Plantão e de Providências em controle de opções; avisos de resultado sem moldura.
- **Processo como título:** nos pedidos de assinatura (Mesa e aba Assinaturas) o número do processo vem primeiro e, abaixo, "Servidor | ato". No celular o número fica inteiro na primeira linha.
- **Menu lateral recolhível:** a tecla M (ou o botão) recolhe e devolve o menu no computador; a página mantém a largura.
- **Dock de atalhos:** com o menu recolhido, uma barra no pé da tela leva a Início, Pauta, Assinaturas e Providências (e ao Plantão, se ligado). Só no computador.
- Apps Script: não. Planilhas: não.

## 2026-12-29 — versão 2.34

- **Plantão regional como seção própria:** grupo "Plantão" no menu e abas Mesa do plantão, Equipe, Passagem, Histórico, Planilha e Escala. A Mesa mostra só o que depende de quem entrou ("Depende de você"), o que a pessoa já resolveu e, em número, o que está com a equipe.
- **Assinatura com um toque:** botão único "Assinado" para o magistrado do expediente; grava "Em andamento" (quem finaliza é a equipe) e a hora na observação. As linhas seguem o desenho da aba Assinaturas.
- **Histórico do plantão:** gráfico de movimentação por dia (registrados, assinados, finalizados) e registro diário. As mudanças de situação feitas pelo portal são anotadas numa aba "Histórico" da planilha do plantão.
- **Gravação direta da situação:** o portal grava a situação e a observação direto na planilha do plantão quando a conta de serviço é editora dela; o Apps Script fica como reserva. Lançar expediente e alterar a escala continuam pelo `Plantao.gs`.
- **Apoio do juiz (opcional):** pessoas com o acesso do juiz ao Plantão, sem os atos de juiz.
- **Providências:** abas (Minha mesa, Eu pedi, Equipe, Por situação) no lugar dos três quadros, com o panorama do que depende de quem entrou.
- **Caixas e blocos sem corte:** ficam inteiros ou recolhidos pela seta do cabeçalho; saiu o estado "meio aberto". Links do Início para quadros da própria página abrem e rolam até o alvo.
- **Outros:** botão principal das telas em amarelo; a faixa "Críticos agora" saiu das páginas (a chamada fica no Início).
- **O que a unidade precisa fazer:** nada para as mudanças de tela. Para o Plantão: criar na planilha a aba `Histórico` (cabeçalho: Data e hora, Processo, Movimento, Situação anterior, Situação nova, Por, Origem); dar à conta de serviço do portal permissão de edição na planilha do plantão, se quiser a gravação direta; e, se houver apoio do juiz, a variável `PLANTAO_APOIO` com os nomes completos separados por ponto e vírgula. Apps Script: **não**.

## 2026-12-29 — versão 2.33

- **Plantão regional · espelho da planilha:** a visão "Planilha inteira" mostra dentro do portal todas as linhas da aba Expedientes, na ordem e com as colunas da planilha, só para leitura. As linhas da comarca da unidade ficam marcadas, as finalizadas ficam apagadas e a observação da equipe continua reservada ao designado e ao magistrado do expediente.
- **Plantão regional · "Assinei":** em cada expediente "Para assinatura", o magistrado do expediente dá a minuta como assinada com um toque. "Assinei" grava "Em andamento" (volta à equipe para cumprir); "Assinei e finalizou" grava "Finalizado". A observação ganha na frente a data e a hora da assinatura.
- **O que a unidade precisa fazer:** nada além do que a versão 2.32 já pede para ligar o Plantão. Apps Script: **não** (usa a mesma operação de atualizar que já existe no `Plantao.gs`).

## 2026-12-29 — versão 2.32

- **Plantão regional (opcional, desligado de fábrica):** para a unidade que controla os expedientes do plantão numa planilha do Google compartilhada entre comarcas. O portal espelha a planilha (consultas, filtros por comarca e setor, passagem do plantão) e a equipe da unidade lança e atualiza por ele; tudo é gravado na própria planilha, que continua sendo o lugar de todas as comarcas. Só aparece o número do processo, o tipo de urgência, a comarca, o setor e a situação.
- **Escala:** o juiz, a chefia de gabinete e a chefia de secretaria incluem e retiram servidores da unidade. A chefia de secretaria tem o botão "Cadastrar servidor no plantão" na própria tela. Quem não está na escala nem cuida dela não vê a página, o item de menu nem a linha no Início.
- **Formato da planilha:** aba "Expedientes" como tabela do Google, cabeçalho na linha 6 e dados a partir da 7, colunas A a J: Data de entrada, Processo (CNJ), Tipo de urgência, Comarca responsável, Magistrado, Setor, Servidor designado, Situação, Observação da equipe, Sistema. As listas das setas ficam nas colunas da tabela.
- **Destaques em amarelo:** a ação principal de cada tela, o traço acima do título, os selos de aviso, a linha de aniversário e a faixa de parabéns. O vermelho continua só para urgente e vencido.
- **O que a unidade precisa fazer:** para o amarelo, nada. Para ligar o Plantão: no site, as variáveis `PLANTAO_SHEET_ID` (ID da planilha), `PLANTAO_COMARCA` (nome da comarca como está na planilha) e, se quiser, `PLANTAO_NOME`; compartilhar a planilha com a conta de serviço do portal, como leitor. Apps Script: **sim, só para quem ligar o Plantão** — criar o arquivo `Plantao.gs`, acrescentar no `doPost` de `Despachos.gs` a linha `if (p.acao === 'plantao') return json_(plantao_(p));`, ativar o serviço avançado "Google Sheets API", criar as propriedades do script `PLANTAO_PLANILHA` e `PLANTAO_COMARCA`, publicar nova versão do app da Web e deixar a conta que publica como editora da planilha.

## 2026-12-28 — versão 2.31

- **Novo desenho do portal (azul-marinho):** cores mais sóbrias em todas as páginas, inclusive na área da advocacia. No computador, a barra lateral fica sempre visível e a busca vai para o topo; no celular, continua o botão "Menu". O vermelho fica só para o que é urgente ou está vencido.
- **Início reorganizado:** a janela **Agora** reúne, uma linha por assunto, o que pede atenção (máxima urgência, pedido urgente parado há mais de 12 horas sem responsável, assinaturas, providências com você, para conferir, advocacia, pauta e preparo), com o atalho ao lado. Logo acima, as ações rápidas (pedir assinatura, nova providência, aviso, compromisso, despacho, foto).
- **Minha mesa dentro do Início,** em três faixas: Fazer agora, Acompanhar e Consultar. O endereço antigo da mesa leva ao Início.
- **Caixas semiabertas e recolhíveis:** Minha mesa, próximas quatro semanas, a unidade hoje, agenda, gabinete e notícias mostram o começo, abrem em "Ver tudo" e recolhem pela seta. Cada navegador lembra como a pessoa deixou.
- **Próximas quatro semanas e extrato da audiência:** tocar no dia mostra as audiências; cada uma abre um extrato com o preparo em cinco fases, a próxima providência por setor e os participantes pelo papel (sem nomes). Só o número do processo e o tipo do ato aparecem.
- **Providências em três visões:** "Me pediram", "Eu pedi" e "Pediram aos outros". A visão por situação, com as finalizadas, continua a um toque.
- **Aniversário:** os parabéns do dia sobem para o topo do Início e a janela Agora ganha uma linha quando algum colega faz aniversário (só no dia; quem pediu para não aparecer continua fora).
- **O que a unidade precisa fazer:** nada. Apps Script: **não**. A mudança de aparência é grande: vale avisar a equipe antes da atualização.

## 2026-12-17 — versão 2.30

- **Corrigido: máxima urgência entrava como "Urgente".** A planilha guardava o horário-limite como data, e o portal não o reconhecia: o pedido ficava sem a janela, sem a contagem regressiva e sem o cartão do Início. Agora as duas formas são aceitas, e os pedidos já gravados voltam a valer.
- **O que a unidade precisa fazer:** para a janela, basta atualizar o site. Apps Script: **sim** — colar de novo `Despachos.gs` e publicar uma nova versão do app da Web (Implantar → Gerenciar implantações → editar → Nova versão; o endereço não muda), para o horário ser gravado como texto e os e-mails seguintes trazerem "MÁXIMA URGÊNCIA".

## 2026-12-17 — versão 2.29

- **Corrigido: "Abrir a tarefa" da máxima urgência.** Com a página Providências (ou a Minha mesa) já aberta, o botão só fechava a janela, e a tarefa não aparecia. Agora ela abre também nesse caso, mesmo com busca ou filtro ligado.
- **O que a unidade precisa fazer:** nada. Apps Script: **não**.

## 2026-12-17 — versão 2.28

- **Infância e Juventude: comunicações da Rede (opcional, desligado de fábrica):** Conselho Tutelar, CREAS, serviço de acolhimento, saúde e educação avisam, pelo portal, que uma peça **já está nos autos**. Não há pedido avulso: o agente escolhe o tipo numa lista e informa o número do processo, o documento e a data. Não existe campo para texto, nome ou anexo.
- **Cadastro próprio:** só entra o agente que o juiz ou a Chefe de Secretaria incluir, na página **Infância e Juventude**. Ele vê as comunicações do próprio órgão e **não abre nenhuma página da equipe**.
- **Na equipe:** a Secretaria confere nos autos e dá o destino (gabinete, Secretaria cumpre, só ciência ou "não localizei nos autos", que volta ao agente). Veem o juiz, quem trabalha na mesa dele, as chefias e quem tem o perfil Servidor; juiz visitante, estagiários e colaboradores não veem. Há atalho na Minha mesa.
- **Alerta por e-mail** ao juiz e à Chefe de Secretaria em acolhimento emergencial, evasão ou retorno e descumprimento de medida. Nenhum e-mail traz o número do processo.
- **O que a unidade precisa fazer:** nada, se não for usar. Para usar: Apps Script: **sim** — colar de novo `Despachos.gs` e publicar uma nova versão do app da Web (Implantar → Gerenciar implantações → editar → Nova versão; o endereço não muda). Depois, acrescentar na aba **Unidade** uma linha com o campo **Comunicações da Rede (infância)** e o valor **sim** (vale em até 5 minutos) e incluir os agentes. As abas "Rede", "Rede – histórico" e "Rede – agentes" são criadas sozinhas no primeiro uso.

## 2026-12-16 — versão 2.27

- **"Despacho encerrado":** em Pedidos da advocacia, aba "Despachos marcados", o despacho já realizado ganha um segundo botão, ao lado de "Converter em prioridade". Serve para o que não deixou providência: o despacho sai da lista e vai para "Encerrados nos últimos 7 dias", com quem encerrou, a data e "Reabrir". Só o juiz e quem trabalha na mesa dele usam; a agenda não muda e o advogado não recebe aviso.
- **O que a unidade precisa fazer:** nada, se já estiver na versão 2.26. Apps Script: **não**.

## 2026-12-16 — versão 2.26

- **Máxima urgência no Início:** quem tem (ou acompanha) providência com máxima urgência vê, na primeira folha, um cartão com a contagem regressiva e o acesso direto ao pedido.
- **Despacho de advogado vira prioridade:** em Pedidos da advocacia, a nova aba "Despachos marcados" traz os próximos despachos e os já realizados há pouco. O juiz (e quem trabalha na mesa dele) toca em "Converter em prioridade", e o pedido entra na fila das prioridades, com aviso por e-mail ao gabinete.
- **Área da advocacia no desenho do portal:** continuam as folhas, agora três — Minha mesa, Despacho e prioridade, O Fórum —, cada uma em abas sobre a paisagem. As páginas internas ganharam o mesmo cabeçalho do portal da equipe.
- **Despachos na agenda do gabinete:** a cada 15 minutos, o portal copia para a agenda do gabinete os despachos futuros que não estiverem lá. Nada é apagado nem alterado.
- **O que a unidade precisa fazer:** Apps Script: **sim** — colar de novo `Codigo.gs` e `Despachos.gs` e publicar uma nova versão do app da Web (Implantar → Gerenciar implantações → editar → Nova versão; o endereço não muda). Faça isso antes de atualizar o site. Se a agenda do gabinete for de outra conta, ela precisa estar compartilhada com a conta dona do script com a permissão **"Fazer alterações em eventos"**; só com "Ver detalhes", os despachos não são copiados.

## 2026-12-16 — versão 2.25

- **Máxima urgência nas providências:** quem pede escolhe "Máxima urgência" e informa até que horas, hoje, precisa estar pronta. O responsável, os apoios e, se ninguém assumiu, o setor inteiro recebem e-mail e uma janela em qualquer página do portal, com contagem regressiva. A pessoa responde "Vou fazer agora" ou "Não consigo agora", e quem pediu é avisado. O juiz (e quem trabalha na mesa dele) vê todas as que estão em aberto, inclusive as que ele mesmo pediu, e pode fechar a janela. "Urgente" continua como antes, sem janela.
- **"Já pedi a assinatura" passou a se chamar "Já está na fila de assinaturas"** e confere: só marca se o pedido estiver na fila, na conferência ou entre os assinados. Antes, o botão só registrava, e uma minuta podia parecer enviada sem estar na fila do juiz.
- **O que a unidade precisa fazer:** Apps Script: **sim** — colar de novo `Despachos.gs` e publicar uma nova versão do app da Web (Implantar → Gerenciar implantações → editar → Nova versão; o endereço não muda). A coluna T "Limite" da aba Providências é criada sozinha no primeiro uso. Até essa atualização, a providência marcada com máxima urgência é gravada só como "Urgente", sem a janela.

## 2026-12-16 — versão 2.24

- **Folha Agenda do Início:** calendário e lista no mesmo quadro. A lista traz os próximos dias (compromissos do juiz, feriados, plantão, férias e aniversários); tocar num dia mostra só o que há nele, e os filtros valem para os dois lados. Plantões e feriados do município continuam vindo da aba **Unidade**.
- **Folha Gabinete em três abas:** Avisos (texto inteiro ao lado dos títulos), Fotos (inteiras, com miniaturas e tela cheia) e Quem está na unidade (férias e aniversários).
- **A assessoria na mesa do juiz (opcional, desligado de fábrica):** quem o juiz indicar alterna entre "Minha mesa" e "Mesa do juiz". Vê tudo e age: confere, finaliza, reabre, atribui, cancela e edita providências, valida avisos e encerra eventos, com o próprio nome no histórico. **Só o juiz marca "Assinado".** **Atenção:** a pessoa também lê, marca e apaga as **anotações pessoais do juiz**, e elas não registram quem mexeu.
- **Corrigido:** o acento das maiúsculas aparecia cortado nos títulos do Início; a folha seguinte podia cobrir a atual quando o conteúdo encolhia.
- **O que a unidade precisa fazer:** nada para as folhas. Para ligar a mesa do juiz, acrescente na aba **Unidade** da planilha uma linha com o campo **Trabalham na mesa do juiz (e-mails)** e, ao lado, o e-mail da pessoa como está na aba Acessos (mais de um, separados por vírgula). Vale em até 5 minutos; para desligar, apague o valor. Se houver mais de um juiz pleno na aba Acessos, a variável `MAGISTRADO_EMAILS` precisa dizer quem é o titular. Apps Script: **não**.

## 2026-12-16 — versão 2.23

- **Editar a providência antes de alguém assumir:** quem escreveu (e esqueceu algo) agora corrige o próprio pedido. No pedido a um **setor**, até alguém assumir; o setor de destino não muda e todos dele recebem o e-mail "Providência alterada". No pedido a uma **pessoa**, enquanto estiver pendente. O juiz continua podendo editar o que está em aberto. Depois disso, use "Responder".
- O histórico registra quem editou e quais campos mudaram.
- **Corrigido:** ao editar, a mudança do sistema (PJe, eproc…) não era gravada.
- **O que a unidade precisa fazer:** Apps Script: **sim** — colar de novo `Despachos.gs` e publicar uma nova versão do app da Web (Implantar → Gerenciar implantações → editar → Nova versão; o endereço não muda). Faça isso antes de atualizar o site.

## 2026-12-16 — versão 2.22

- **Todas as páginas em abas sobre a paisagem:** Assinaturas, Compromissos, Pedidos da advocacia, Números, Produtividade, Equipe e Magistrado seguem o desenho da Minha mesa. A Pauta ganhou o cabeçalho novo.
- **Lista de providências no desenho da fila de assinaturas:** etiquetas em cima, o pedido em destaque, pessoas e processo embaixo. O que espera conferência traz **"Deslize: conferida"**, que finaliza sem abrir.
- **Anotações** com layout novo e prazo em um toque (Hoje, Amanhã, Outro dia).
- **Grande evento** com tela própria (andamento, equipe e tudo o que foi pedido para ele) e botão **Encerrar**.
- **Juiz vê o que está em conferência** com a chefia, na página Assinaturas; a Produtividade mostra a projeção do mês corrente.
- **Corrigido — zero que não era zero:** quando o Google recusava a leitura da planilha (limite de 60 por minuto), as abas mostravam "0". Agora o portal usa a última leitura boa, com aviso da hora, e, sem ela, mostra "–". As leituras são divididas por todos durante 30 segundos; o que é gravado pelo portal aparece na hora, e o que é mudado direto na planilha, em até 30 segundos.
- **Corrigido — Preparo das audiências:** marcar um item durante uma falha de leitura podia gravar um checklist em branco por cima do existente. Agora, sem leitura, nada é gravado.
- **O que a unidade precisa fazer:** nada. Apps Script: **não**.

## 2026-12-16 — versão 2.21

- **Páginas em abas sobre a paisagem:** Minha mesa, Providências e a folha "Hoje" do Início mostram a quantidade, o que vem primeiro e o que está urgente em cada aba; um clique abre os detalhes logo abaixo. No celular, as abas viram uma lista. As folhas do Início e da área da advocacia continuam como eram. Para trocar a imagem, substitua `public/abas-serra.svg` (ou ajuste o nome do arquivo em `app/paisagem.css`).
- **E-mail automático das providências, completo:** quem recebe, assume, é posto como apoio, recebe por transferência, tem a tarefa reaberta ou cancelada é avisado com o texto inteiro (processo, sistema, prazo, urgência e quem pediu). Se o nome não tem e-mail na aba Acessos, vale o da ficha na aba Equipe. O link leva à Minha mesa, mesmo para quem ainda não entrou no portal. O remetente passa a ser "Portal da Unidade".
- **Busca e filtros em Providências** por processo, pessoa ou assunto, e caixa "Tarefas cumpridas" na mesa do servidor, com confirmação ao concluir.
- **Números do TJMG:** indicadores dos últimos 12 meses, com a comparação com o período anterior.
- **O que a unidade precisa fazer:** Apps Script: **sim** — colar de novo `Despachos.gs` e publicar uma nova versão do app da Web (Implantar → Gerenciar implantações → editar → Nova versão; o endereço não muda).

## 2026-12-15 — versão 2.20

- **Da providência para a assinatura:** a providência de minuta (comando "Elaborar minuta", "Sentenciar" ou parecido, ou marcada "Depois de pronta, vai para a assinatura do juiz") ganha o botão **Encaminhar para assinatura**. Se o pedido já traz o ato, a urgência, o sistema e o processo, é um botão só; se não, abre a janela apenas com o que falta. O documento entra na fila do juiz (ou na conferência da chefia) e a providência fica cumprida. O formulário da providência abre esses campos ao escolher um comando de minuta. Na mesa do servidor, a caixa "Documentos prontos" mostra o que falta encaminhar.
- **Assinou, finalizou:** quando o juiz marca "Assinado", a providência que pediu aquele documento é finalizada sozinha. As demais continuam esperando o Finalizar.
- **Assessor do juiz vê a unidade inteira:** quem tem o perfil Assessor no setor Gabinete, sem subsetor, vê na Minha mesa e em Providências tudo o que está em aberto na unidade. Vê e responde; finalizar, atribuir e cancelar seguem com o juiz e com quem pediu.
- **O que a unidade precisa fazer:** nada. Apps Script: **não**.

## 2026-12-15 — versão 2.19

- **Providências na mesa do juiz:** a aba "Canal" da Minha mesa do juiz virou **"Providências"**: botão Nova providência e quatro caixas — **Com você** (o que pediram ao juiz ou ao setor "Juiz"), **Para conferir**, **Pedidas por você** e **Demais providências da unidade** (o antigo canal, com os mesmos agrupamentos).
- **Corrigido — pedido dirigido ao juiz:** o formulário oferecia o nome do juiz, mas a gravação recusava ("Colaborador não encontrado na equipe"). Agora aceita; o juiz vem primeiro na lista, também no formulário da Chefia.
- **Quem pediu confere:** quando o pedido é cumprido, quem pediu tem os botões Finalizar e Reabrir para ajuste (o juiz continua podendo em todos).
- **Finalizada ou cancelada sai da mesa** de todos os envolvidos, inclusive da caixa do evento (segue na contagem e no histórico, em Providências). A Minha mesa e Providências se atualizam sozinhas ao voltar para a aba e a cada 2 minutos, sem interromper quem digita.
- **O que a unidade precisa fazer:** nada. Apps Script: **não**.

## 2026-12-15 — versão 2.18

- **Prioridade legal com alerta da urgência concreta:** ao escolher a hipótese, o advogado vê que a prioridade legal não passa o processo à frente de todos — entre as prioridades vale a ordem cronológica (art. 12, § 3º, do CPC) — e que, para ser analisado antes, precisa demonstrar a urgência concreta (art. 12, § 2º, IX). O campo passa a ser "Qual a urgência concreta do caso?" (mínimo de 30 caracteres); a folha Despacho repete o aviso.
- **Na equipe (Prioridades), para o pedido de prioridade legal:** "Tem urgência concreta" (selo vermelho; o pedido segue aberto e o advogado vê "Em apreciação") e "Segue a ordem das prioridades" (encerra; o advogado vê, em azul, que o processo seguirá a ordem cronológica de conclusão das demais prioridades legais, art. 12, § 3º).
- **O que a unidade precisa fazer:** nada. Apps Script: **não**.

## 2026-12-15 — versão 2.17

- **Assinadas por você:** na página Assinaturas, só para o juiz, uma janela abaixo da fila com o que saiu da fila nos últimos 7 dias, por dia (hoje aberto): hora, ato, urgência, processo, sistema e quem pediu (lido da aba Assinados).
- **Substitutos na Minha mesa:** cada servidor pode ter dois substitutos, em ordem; a Minha mesa ganha a seção "Como substituto", sempre visível, com as providências em aberto de quem a pessoa substitui — o substituto pode pôr em andamento e concluir mesmo com o titular presente, e o histórico registra "substituindo Fulano". Enquanto ninguém tiver substituto, a seção diz "Funcionalidade disponível em breve".
- **Celular sem tremida** na troca de folha do Início (a barra do navegador não refaz mais o desenho; as folhas não são movidas por script durante a rolagem).
- Aba Assinar da Minha mesa do juiz sem a frase de instrução.
- **O que a unidade precisa fazer:** para usar os substitutos, acrescentar na aba **Equipe** as colunas **X "Substituto 1"** e **Y "Substituto 2"** (logo depois de "Observação") e escrever o nome de cada substituto como está nas fichas. Apps Script: **não** (o `Unidade.gs` só ganhou as duas colunas para as instalações novas).

## 2026-12-14 — versão 2.16

- **Área da advocacia sem menção a cadastro:** quem não está na aba Advogados vê três folhas (Minha mesa, Despacho, O Fórum) e nada da indicação mensal; a folha **Prioridades do mês**, o atalho e o item do menu só aparecem para os advogados cadastrados.
- **Prioridade legal na folha Despacho:** "Vai despachar para pedir prioridade? O pedido de prioridade legal é encaminhado direto ao gabinete…", com as hipóteses em pílulas. Os textos ficam direto na folha, sem caixa.
- **Agendar despacho passo a passo:** uma etapa por vez — O que você precisa? (despachar ou pedir prioridade legal) → hipótese legal → quer também despachar? → modalidade → dia → horário → seus dados. Mesmos campos e mesmo envio.
- **O que a unidade precisa fazer:** nada. Apps Script: **não**.

## 2026-12-14 — versão 2.15

- **Painel do Advogado em folhas, como o Início:** topo escuro com a imagem e quatro folhas — **01 Minha mesa** (o despacho marcado numa faixa, com entrar na videoconferência e cancelar; os pedidos de prioridade com a trilha Na fila → Em apreciação → Concluído), **02 Despacho**, **03 Prioridades do mês** (com o quadro "Prioridade legal") e **04 O Fórum** (endereço, horário, telefones e e-mails).
- **"Não é prioridade legal":** na página de Prioridades da equipe, cada pedido ganha esse botão; com a confirmação, o pedido fecha na situação "Sem prioridade legal" (conta como finalizado) e o advogado vê na Minha mesa: "o pedido foi analisado e não configura prioridade legal; o processo seguirá o fluxo do art. 12 do CPC".
- As páginas de agendar despacho e de prioridades passam para o vidro claro; o advogado não vê mais a duração do despacho nem a faixa de horário; o dia escolhido no agendamento volta a aparecer em destaque (também na tela da equipe).
- **O que a unidade precisa fazer:** na aba **Unidade** da planilha, acrescentar as linhas **Nome do fórum**, **CEP**, **Horário de atendimento**, **Horário do CEJUSC**, **Telefones** e **E-mails** (estes dois no formato "Secretaria: …; Gabinete: …"); o que ficar vazio aparece como "a confirmar". Apps Script: **não** (o `Unidade.gs` novo só muda a lista de campos das instalações novas).

## 2026-12-14 — versão 2.14

- **Site uniforme:** nenhuma caixa ou pastilha tem mais a linha no topo (o modelo é Compromissos, Números e Produtividade); a cor da situação fica no número; uma faixa fina à esquerda só nas caixas urgentes ou em risco (verde na audiência pronta); as pastilhas de número viram vidro.
- **Fundo no celular:** a imagem de fundo passa para uma camada fixa atrás do conteúdo, que aparece também no Safari do iPhone.
- **Início no celular:** quando a primeira seção é mais alta que a tela (com as janelas "Críticos agora" e "Hoje"), ela rola até o fim antes de a seguinte subir; as janelas ficam acessíveis.
- **O que a unidade precisa fazer:** nada. Apps Script: **não**.

## 2026-12-14 — versão 2.13.1

- **Minha mesa do juiz:** sai da aba "Agora" a frase "Tudo o que espera a sua decisão, na ordem…", que ficava sobre a borda da caixa; a lista começa logo abaixo das abas.
- **O que a unidade precisa fazer:** nada. Apps Script: **não**.

## 2026-12-14 — versão 2.13

- **Preparo das audiências refeito:** as audiências da unidade (agenda do gabinete) dos próximos **60 dias**, cada uma com a **régua de marcos** (D−45 triagem, D−35 expedição, D−20 laudo, D−15 conferência preventiva, D−10 perito, D−5 mandados, D−3 comprovantes, D conferência final) e a **checklist de 40 itens em seis fases** — Ao receber, Expedição, Conferência, Mandados e comprovantes, Véspera, Depois da audiência —, com o artigo do CPC de cada item nas audiências cíveis.
- **Perfil da audiência** (perícia, testemunha fora da comarca, outro estado, Defensoria, MP, réu preso, servidor ou militar, autoridade do art. 454, intérprete ou curador): o que não se aplica sai da lista sozinho. A audiência criminal já nasce com "MP".
- **Quem marcou:** cada item mostra o nome e a hora de quem marcou; o histórico registra cada marcação, dispensa, desmarcação, mudança de perfil e a conferência final. Qualquer pessoa da equipe marca um item como feito; **"não se aplica" só quem é do setor da tarefa** (Secretaria; "Modalidade" e "Gravação no PJe Mídias" são do Gabinete) e o juiz; o perfil fica com a Secretaria e o juiz. "Marcar como pronta" só com tudo conferido.
- **Minha mesa:** cada marco de hoje ou atrasado das audiências da pessoa entra no "Agora — na ordem".
- Participantes, observações e "risco de redesignação" continuam, num bloco recolhido. A checklist antiga de 8 itens não é aproveitada. Prazos vencidos antes de 14/12/2026 não contam como atraso.
- **O que a unidade precisa fazer:** em `apps-script/Codigo.gs`, a pauta passa a ser copiada **60 dias** à frente (`PAUTA_DIAS = 60`). Basta colar o `Codigo.gs` (ou trocar o 21 por 60) e salvar; **não** precisa de nova versão do app da Web. Apps Script: **sim** (só o `Codigo.gs`).

## 2026-12-13 — versão 2.12

- **Início claro com caixas de vidro:** as quatro seções do Início ganham a imagem de fundo clareada e caixas de vidro branco. A primeira seção vira **"A unidade hoje"**, igual para todos: o primeiro número é a **Minha mesa** (quantas coisas estão com a pessoa; o juiz soma assinaturas, providências para conferir e as pedidas a ele) e saem de lá a fila de assinaturas e as providências, que ficam na Minha mesa. O cartão "Hoje" do topo mostra a mesma contagem.
- **"Críticos agora" em janela de vidro** no topo do Início (só para quem vê o Raio-X); no Início a faixa some. Sai o botão "Ver tudo, de cima a baixo"; as escolhas e as janelas não se sobrepõem em nenhuma largura.
- **Entrada em duas colunas:** boas-vindas, "Entrar como" Equipe da unidade ou Advocacia e um botão só, "Continuar com Google" (a advocacia entra sem cadastro); a imagem de fundo à direita, que some no celular.
- **Vidro no site todo:** a imagem de fundo clareada fica fixa atrás de todas as páginas e as caixas viram vidro; as linhas coloridas de urgência e situação continuam; a Produtividade tem vidro mais opaco; caixas e títulos com a mesma curva.
- A imagem de fundo é `public/inicio-serra.svg` (neutra). Para usar uma foto da comarca, troque esse arquivo ou o nome dele em `app/tema-redhat.css`.
- **O que a unidade precisa fazer:** nada. Apps Script: **não**.

## 2026-12-13 — versão 2.11

- **Visual novo (Red Hat):** fontes Red Hat Display (títulos), Red Hat Text (texto) e Red Hat Mono (números) em todo o site, inclusive no painel do Raio-X. Títulos de página com etiqueta e duas linhas (a segunda apagada), botões em pílula escura.
- **Cabeçalho discreto e menu circular:** a barra de menu sai. Fica uma linha só: **Menu** à esquerda; à direita "TJMG · comarca" e o nome (cargo) com **Sair**. O menu abre pelo botão ou pela tecla **M**: um círculo com as seções, "Mais" com o que o papel da pessoa permite, e a **busca ao vivo** (processos da fila e das providências, pessoas, avisos, páginas e orientações aparecem enquanto se digita; nova rota `/api/busca`). A área da advocacia ganhou o mesmo cabeçalho ("Painel do Advogado") e a entrada mostra só "TJMG · comarca".
- **Início em camadas:** topo escuro em tela cheia com a saudação, as ações rápidas e as escolhas Hoje · Agenda · Gabinete · Notícias (cartão que passa sozinho); cada seção sobe por cima da anterior, com uma folga entre elas; no fim, o nome da comarca gigante no rodapé. O fundo do topo é um desenho neutro (`public/inicio-serra.svg`): troque por uma foto da comarca, deitada e escura, se quiser. Nas providências em aberto, só o tíquete do catálogo.
- **Minha mesa do juiz em abas:** Agora · Assinar · Canal · Unidade · Números. Na aba Assinar, **deslizar até o fim** marca o pedido como assinado; na aba Números, gráfico do painel do TJMG com métrica e período.
- **Entrada com duas portas:** só "Painel da equipe" e "Painel da advocacia", botão "G Acessar".
- **Celular:** números de processo longos não cortam mais os cartões.
- **O que a unidade precisa fazer:** nada. Apps Script: **não**.

## 2026-12-12 — versão 2.10

- **Movimento do portal auditável:** todo número do painel abre, no topo, a lista exata dos pedidos que o compõem (pedido em · tipo · processo · quem pediu · quem atendeu · situação · concluído em · dias). **Busca por processo** mostra a linha do tempo do processo em todas as frentes do portal. **Baixar planilha** (CSV para o Excel) do recorte aberto ou do ano.
- **Por servidor só para o juiz:** o quadro e o detalhe por pessoa (também na planilha) aparecem só para o magistrado.
- **O que a unidade precisa fazer:** nada. Apps Script: **não**.

## 2026-12-12 — versão 2.9

- **Movimento do portal na Produtividade:** aba nova (juiz, chefias e assessor) com os números da OAB e das interações entre os servidores, a partir dos históricos que o portal já grava — cartões de resumo com tendência; **movimento por mês** (indicações da OAB, pedidos avulsos, despachos marcados, assinaturas pedidas/assinadas, audiências prontas, providências criadas/cumpridas); **advocacia** (quem mais pediu, o que mais pede, tempo médio do pedido à conclusão das prioridades, cancelamentos); **por servidor** (assinaturas pedidas, audiências preparadas, providências pedidas/cumpridas, prioridades finalizadas).
- **Histórico permanente dos despachos:** cada agendamento de despacho vira uma linha na aba nova **"Despachos marcados"**.
- **O que a unidade precisa fazer:** colar `apps-script/Despachos.gs` no editor, publicar **nova versão** do app da Web e rodar **uma vez** `migrarDespachosMarcados` (leva ao histórico os despachos que já estão na agenda). Apps Script: **sim**.

## 2026-12-12 — versão 2.8

- **Atribuir em todas as assunções:** o botão **"Atribuir a um servidor"** (só o juiz) chegou às **Prioridades da OAB** (mensais e avulsas — o escolhido passa a responsável, situação "Em andamento", aviso por e-mail; finalizado pede reabertura) e ao **Preparo de audiências** (na audiência sem responsável — a conferência vai para o escolhido, com e-mail e movimento "Atribuída a X pelo juiz" no histórico). Com as providências (2.6–2.7), toda assunção de competência tem o atribuir do juiz.
- **O que a unidade precisa fazer:** colar `apps-script/Despachos.gs` no editor e publicar **nova versão** do app da Web. Sem migração. Apps Script: **sim**.

## 2026-12-12 — versão 2.7

- **Conserto — atribuir e vincular na Minha mesa:** os botões **"Atribuir a um servidor"** e **"Vincular apoio"** (versão 2.6) apareciam só na página Providências; no painel consolidado da Minha mesa e na caixa do evento, a lista de servidores não chegava ao cartão e os botões não nasciam. Agora a mesa do juiz também mostra os dois.
- **O que a unidade precisa fazer:** nada. Apps Script: **não**.

## 2026-12-12 — versão 2.6

- **O juiz distribui a tarefa:** no cartão da providência, só para o juiz: **"Atribuir a um servidor"** (providência de setor na fila — escolhe o servidor, ela sai da fila, vai para a mesa dele, com e-mail; se alguém já assumiu, o portal pede a devolução antes) e **"Vincular apoio"** (em qualquer providência em aberto — o escolhido vê tudo, comenta e recebe e-mail; a conclusão segue com o responsável). Movimentos "atribuída" e "apoio" no histórico.
- **O que a unidade precisa fazer:** colar `apps-script/Despachos.gs` no editor e publicar **nova versão** do app da Web. Sem migração. Apps Script: **sim**.

## 2026-12-12 — versão 2.5

- **Apoios na providência (um responsável + apoios):** no destino "Uma pessoa", dá para marcar **apoios** — servidores que veem tudo e comentam, enquanto a conclusão segue com o responsável. Pastilha "+N apoios"/"você em apoio" na linha, "Apoio de …" no cartão aberto, caixa "Em apoio — a conclusão é do colega" na mesa do servidor e e-mail "você é apoio" a cada apoio.
- **Dia sem atendimento (nem videoconferência):** além do "só videoconferência", o juiz pode marcar um dia **sem atendimento nenhum** — para a advocacia o dia simplesmente não aparece nas opções, sem mensagem de indisponibilidade. Seção do Magistrado virou "Dias com restrição de despacho", com o alcance e etiqueta por dia.
- **Catálogo:** comando **"Cumprir mandado"** na semente inicial (13 comandos) e função `incluirComandoCumprirMandado` para instalações existentes.
- **O que a unidade precisa fazer:** colar `apps-script/Despachos.gs` no editor, publicar **nova versão** do app da Web e rodar **uma vez** `migrarApoiosProvidencias` (coluna S "Apoios") e, se quiser o comando novo, `incluirComandoCumprirMandado`. A coluna "Alcance" da aba Sem presencial se cria sozinha. Apps Script: **sim**.

## 2026-12-11 — versão 2.4

- **Despacho do advogado na agenda do gabinete:** quando o advogado agenda (ou um servidor agenda para ele), o despacho ganha um **espelho na agenda Google do gabinete** (a da aba Unidade); cancelou, o espelho some. A cópia da pauta ignora o espelho (tag `espelhoDespacho`), então nada aparece duplicado no portal.
- **"Seus pedidos de prioridade" na área da advocacia:** o advogado logado vê a situação de cada pedido seu — **na fila · em apreciação · concluído** — sem dados internos da unidade (setor e responsável não aparecem).
- **"Em qual justiça está" na providência:** campo opcional (eproc · PJe · SEEU · SEI · BNMP · Depox) no formulário, pastilha azul na linha e novo agrupamento **"Justiça"** na página de Providências.
- **O que a unidade precisa fazer:** colar `apps-script/Despachos.gs` e `apps-script/Codigo.gs` no editor, publicar **nova versão** do app da Web e rodar **uma vez** a função `migrarSistemaProvidencias` (cria o cabeçalho "Sistema" na coluna R da aba Providências; se uma rodada anterior o deixou em outra coluna, ela corrige). Apps Script: **sim**.

## 2026-12-11 — versão 2.3

- **Consertos do celular:** a pauta do Início no modo estreito ainda esperava a coluna "Processo" (removida na 2.1) e desarrumava o bloco — agora cada compromisso é um bloco limpo, com uma barra só no próximo; e a coluna lateral da Minha mesa (Pauta de hoje, Despachos com advogados) não sai mais do limite da tela.
- **O que a unidade precisa fazer:** nada. Apps Script: **não**.

## 2026-12-11 — versão 2.2

- **Botões de ação no Início:** Aviso · Assinatura · Providência · Compromisso · Despacho · Foto da comarca — atalhos de criação logo abaixo da saudação; no celular, empilham e facilitam muito o uso.
- **Apresentação do texto das providências** (`lib/texto.ts`): quem escreve EM CAIXA ALTA aparece com inicial maiúscula e ponto final, com siglas preservadas (INSS, BNMP, DEPOL, PJe…) — só na exibição; o texto gravado na planilha não muda. Limitação conhecida: nome próprio escrito em caixa alta fica em minúsculas.
- **O que a unidade precisa fazer:** nada. Apps Script: **não**.

## 2026-12-11 — versão 2.1

- **Botão do grande evento virou alternador:** aperte e a tela mostra só o que é do evento — na Minha mesa abre a **caixa do evento**; em Providências filtra tudo e mostra a **régua da equipe**; aperte de novo e desfaz (o botão fica claro, com ✕).
- **Arquivar evento:** na régua da equipe, quem gerencia (criador, chefia ou juiz) arquiva com dois cliques. Nada se apaga: o evento sai da faixa e fica em **"Eventos passados e arquivados"** no fim de Providências; evento com a data vencida sai da faixa sozinho.
- **Pessoas mais leve:** a linha escura fica só no topo da lista; cada ficha é uma linha simples.
- **"Juiz visitante" no cadastro:** opção disponível em Usuários e na ficha única de Pessoas.
- **Início:** a pauta perdeu a coluna "Processo" — o número já vai no título do compromisso.
- **O que a unidade precisa fazer:** nada. Apps Script: **não** (o arquivar usa a ação `evento` da versão 2.0).

## 2026-12-11 — versão 2.0

- **Providências 3.0 — comandos, eventos e linhas fechadinhas.** A maior mudança desde a 1.0; por isso vira 2.0.
- **Comando do catálogo:** ao pedir uma providência, escolhe-se um comando padronizado (Expedir ofício, Intimar, Certificar…) além do texto livre — padroniza pedido e resposta. O catálogo fica na aba **Comandos** da planilha e o juiz administrador inclui/retira comandos direto na área do Magistrado (retirar não apaga o histórico).
- **Eventos:** a providência pode ser ligada a um **evento** (ex.: "Júri 15/12" — aba **Eventos**). Grandes eventos viram botão no topo da mesa e da página de Providências, com barra "feitas de N". **Equipe do evento:** quem cria atrela servidores; quem recebe providência do evento entra sozinho; quem participa vê TODAS as providências do evento (inclusive entre colegas) e quem não participa pode "pedir para acompanhar" (criador, chefia ou juiz aprovam).
- **Linhas fechadinhas:** as providências aparecem como linhas compactas que abrem num clique (como os avisos), em todas as filas; **agrupamentos** por evento, processo, setor, pessoa ou situação na página de Providências e no Canal consolidado do juiz.
- **Situação nova "Aguardando terceiro":** para quando a conclusão depende de alguém de fora (empresa, presídio, outro órgão).
- **Painel "Unidade — quem está com o quê":** na mesa do juiz, um quadro recolhível com todos os setores, pessoa a pessoa (carga, comando corrente e quem está livre). Só o juiz (e o juiz visitante, em leitura).
- **O que a unidade precisa fazer:** Apps Script: **sim** — colar de novo `Despachos.gs`, publicar **nova versão** do app da Web e **rodar uma vez a função `migrarProvidencias3`** no editor (cria as colunas Comando/Evento na aba Providências e as abas Eventos e Comandos com um catálogo inicial de 12 comandos — edite à vontade).

## 2026-12-10 — versão 1.9

- **Juiz visitante (papel de leitura):** na aba **Acessos**, um juiz cadastrado com o setor **"Juiz visitante"** passa a ver tudo do dia a dia — a Minha mesa do magistrado (com o aviso "Visão de leitura do juiz visitante"), as filas, o Canal consolidado, a pauta, o Raio-X, a Produtividade e os Números — **sem poder alterar nada**: os botões somem e todas as ações de escrita (providências, pedidos de assinatura, despachos com advogados, compromissos, avisos, fotos, preparo de pauta, parabéns, prioridades) respondem "Juiz visitante tem acesso somente de leitura". Ele também não vê as telas de administrador (Pessoas, Usuários, Aniversários). Rótulo no topo: "Juiz visitante · leitura". Já o setor **"Juiz"** segue sendo o juiz pleno. Para testar em demonstração: `DEMO_VISITANTE=1`.
- **Quadros de carga por prefixo de setor:** o quadro "quem está com o quê" da chefia soma os setores que começam com o prefixo (ex.: "Secretaria" cobre "Secretaria Cível" e "Secretaria Criminal"), para unidades que preferem setores achatados em vez de subsetores.
- **Se a sua planilha valida a coluna C de Acessos por lista:** acrescente "Juiz visitante" à lista de valores permitidos.
- **O que a unidade precisa fazer:** nada além do acima. Apps Script: **não**.

## 2026-12-10 — versão 1.8

- **Despachos com advogados na Minha mesa do magistrado:** cartão na coluna lateral com os próximos 6 agendamentos da advocacia (nome, processo, "hoje 14:05" / "sáb., 12/12…"), além do despacho do dia que já aparecia no "Agora".
- **Providências para juízes:** o destino "Um servidor" virou **"Uma pessoa"**, com os grupos *Servidores* e *Juízes* (juízes = cargo com "Juiz" na aba Acessos); e o destino por setor ganhou **"Juiz (qualquer juiz da unidade)"**, que cai na fila de todos os juízes. Na mesa do juiz, o que é pedido a ele entra no "Agora" com os botões e a pastilha "comigo"; a fila do setor Juiz aparece no Canal consolidado com o botão Assumir.
- **Prazos e anotações pessoais (o diário de cada um), na mesa de todos:** cada um cria notas com prazo opcional (vencido/hoje em vermelho), marca feita, reabre, apaga; feitas ficam recolhidas. **Só o dono vê e mexe nas próprias** (e-mail da sessão, conferido também no Apps Script). A aba "Notas pessoais" da planilha é criada sozinha no primeiro uso.
- **Fila de assinaturas no layout da agenda:** em `/assinaturas` e na área do Magistrado, a tabela virou a lista no estilo da pauta — hora em destaque à esquerda, ato em negrito com processo e "Pedido por", pastilhas de sistema e urgência à direita e o botão Assinado (só para o juiz); réu preso / alvará e liminar com fundo avermelhado, no topo.
- **Correção da assinatura com campos longos:** o site não corta mais Processo/Ato longos (limites 400/500) e, se o pedido não for achado por Processo+Ato, o horário de recebimento desempata — sem isso, um pedido com dois processos no mesmo campo não marcava ("Pedido não encontrado").
- **O que a unidade precisa fazer:** Apps Script: **sim** — colar de novo `Despachos.gs` e publicar uma nova versão do app da Web (ação `nota` + desempate do `assinado_`).

## 2026-12-10 — versão 1.7.1

- **Correção visual:** nos cartões que são `<section class="painel">` (Início, aniversários, produtividade), a faixa azul do título agora preenche todo o topo do cartão — a regra das seções em caixa branca criava um acolchoado e deixava branco em volta da faixa. Também casou o raio da faixa com o canto do cartão e sumiu um fio branco de 2px acima das faixas. Só `app/tema-rede.css`.
- **O que a unidade precisa fazer:** nada. Apps Script: **não**.

## 2026-12-10 — versão 1.7

- **Títulos na faixa azul e seções em caixa branca, no site todo:** os cabeçalhos de caixa e os títulos de seção ganham a faixa azul clara (texto azul escuro, link de ação em azul) e o conteúdo de cada seção entra numa caixa branca com a faixa acoplada no topo — área do magistrado, fila de assinaturas, Chefia, Compromissos, Pauta, Preparo, Enviar aviso e o agendamento interno. Minha mesa e Providências continuam com os itens em cartões soltos. Tudo em `app/tema-rede.css`.
- **Fila de assinaturas da Minha mesa numa caixa só:** na mesa do magistrado, os pedidos pendentes viram linhas compactas numa única caixa branca (urgência, ato, quem pediu e o botão Assinado), em vez de um cartão por pedido.
- **Canal — painel consolidado na mesa do magistrado** (no lugar do feed corrido): cada pedido do canal vira um fio de conversa com as respostas vinculadas (assumiu, comentou, cumpriu com a resposta, reabertura com o motivo), **agrupado por quem está com ele** — "Fila do setor X — sem responsável", "Com Fulana — Setor" —, um painel consolidado dos painéis dos servidores. Pendentes de finalização sempre visíveis (a cumprida aguardando conferência aparece ali com os botões Finalizar/Reabrir); encerradas dos últimos 7 dias recolhidas no fim. O "Agora" do magistrado fica com assinaturas, despacho do dia e avisos.
- **O que a unidade precisa fazer:** nada. Apps Script: **não**.

## 2026-12-10 — versão 1.6

- **Página de Providências no visual das caixas** (o mesmo da Minha mesa): contadores em pastilhas com a linha colorida — agora também para o servidor (fila do setor / para mim / pedidas por mim) —, cada providência num cartão branco com a linha do topo seguindo a situação (urgente em vermelho, cumprida aguardando conferência em verde), e o feed "Últimas interações" e o formulário "Nova providência" em caixas. Só visual: botões, filtros e funções exatamente como antes.
- **O que a unidade precisa fazer:** nada. Apps Script: **não**.

## 2026-12-10 — versão 1.5

- **Minha mesa** (`/mesa`, segundo item do menu): o dia de cada um numa página, por papel. Servidor: contadores em pastilhas, **"Agora — na ordem"** (as providências dele e as audiências que prepara, urgente e prazo vencido primeiro), a fila do setor e, na lateral, a "Minha semana" (prazos dos próximos 7 dias) e os pedidos que fez. Chefe de Secretaria: o mesmo, mais a **conferência antes da assinatura com os botões** e o quadro **"quem está com o quê"** (fila sem responsável e carga por pessoa — só a chefia e o juiz veem); a chefia da Contadoria (cargo "Chefe de Contadoria" na ficha) ganha o quadro do setor dela. Magistrado: tudo o que espera a decisão dele, na ordem — assinaturas por prioridade (réu preso primeiro, com o botão Assinado), providências cumpridas para conferir, despacho com advogado do dia, avisos a validar, a pauta de hoje e o feed do canal.
- Tudo só leitura, composto do que o portal já tem; as ações (Assumir, Responder, Marcar cumprida, Conferido, Assinado) são as mesmas das páginas de origem.
- **O que a unidade precisa fazer:** nada. Apps Script: **não**. (Vale conferir na página Pessoas se cada servidor tem o Setor preenchido — é ele que alimenta a fila do setor na mesa.)

## 2026-12-10 — versão 1.4

- **Providências 2.0 — canal da unidade:** qualquer servidor logado pode pedir uma providência, a um colaborador **ou a um setor inteiro** (os setores vêm das fichas da página Pessoas, aba Equipe: "Setor" e "Setor/Subsetor"). A providência de setor aparece na **"Fila do meu setor"** de todos os servidores daquele setor, que recebem e-mail; qualquer um pode **Assumir** (trava a dupla execução — quem tentar depois vê "Já assumida por…"), **Responder** (comentário no histórico, a conversa da providência) ou **Devolver ao setor**. O magistrado vê contadores (em aberto, sem responsável, urgentes, para conferir), todas as providências e o feed **"Últimas interações no canal"**. Quem pediu confere a cumprida (antes só o juiz conferia).
- **Agendar despacho em nome de um advogado:** nova página `/despachos/agendar` ("Agendar despacho (advocacia)" no menu Mais, com link na área do Magistrado). Para quando o advogado pede pelo balcão, telefone ou e-mail: a equipe escolhe um horário livre, a modalidade e informa os dados e o e-mail do advogado, que **recebe a confirmação por e-mail**; valem as mesmas regras da área da advocacia (um despacho por advogado, dias sem presencial).
- **O que a unidade precisa fazer:**
  - Apps Script: **sim** — colar de novo `Despachos.gs` e publicar uma nova versão do app da Web (ação `agendarInterno`; ops `assumir`, `comentar` e `devolver` e pedido a setor na ação `providencia`).
  - Instalação feita antes desta versão: rodar **uma vez** a função `migrarProvidencias2026` (acrescenta as colunas "Setor destino" e "Responsável" na aba Providências). Instalação nova não precisa.
  - Conferir na página **Pessoas** se cada servidor tem o **Setor** preenchido na ficha — sem setor, a pessoa não vê a fila do setor nem recebe os e-mails do setor.

## 2026-12-09 — versão 1.3

- **Visual novo ("rede social"):** fundo creme, terracota para ação e urgência, verde para o que está feito e **azul claro para informação** (pauta, compromissos, sistemas, dia escolhido do calendário); títulos em Bricolage Grotesque e texto em Figtree; cartões brancos de cantos largos com **linha escura no topo**; botões em pílula; selo da unidade em terracota. **Menu no topo em todas as larguras.** O calendário de feriados mantém as cores próprias. Tela de entrada, área da advocacia e painel do Raio-X no mesmo visual. Nenhuma função muda. (Por baixo fica a camada gov.br, `tema-gov.css`; para voltar a ela, basta tirar `import "./tema-rede.css"` de `app/layout.tsx`.)
- **Início reorganizado:** anel do preparo das audiências no topo da coluna lateral e notícias dos tribunais na largura toda, no fim da página.
- **Raio-X da Comarca** (atalho "Raio-X" no menu): lê a rodada (arquivo JSON de diagnóstico da unidade) e mostra, nesta ordem, as questões críticas (recolhíveis), o painel da rodada com gráficos (andamento das frentes, quem age, com quem está o acervo), **Infância e Juventude**, **Violência doméstica**, poder público, ações coletivas, diagnóstico por unidade, as frentes de trabalho e a lista de processos com filtros. Toda barra e todo indicador abrem a lista filtrada; marcam-se processos e **atribui-se a um servidor** (uma providência por processo e um só e-mail).
- Com o menu no topo, o atalho **Pessoas** (só o juiz administrador) fica ao lado de Raio-X, Produtividade e Magistrado.
- **Faixa "Críticos agora"** no topo de todas as páginas, em uma linha, para quem vê o Raio-X.
- **Quem vê o Raio-X:** todos os juízes (MAGISTRADO_EMAILS ou cargo "Juiz" na aba Acessos), o assessor do juiz e a Chefe de Secretaria. Atribuem: os juízes e a Chefe de Secretaria. Enviam a rodada: o juiz administrador e a Chefe de Secretaria.
- Sigilo: nos painéis de Infância e Violência doméstica, só número, tipo, datas e ato; nunca nome ou dado de criança, adolescente, vítima, agressor ou família.
- **O que a unidade precisa fazer:**
  - Apps Script: **sim** — colar de novo `Despachos.gs` e publicar uma nova versão do app da Web (ação `raiox`; as abas Raio-X, Raio-X feitos e Raio-X atribuídos e a pasta privada "Raio-X da comarca (portal)" são criadas no primeiro uso).
  - O Raio-X só aparece com dados depois que a unidade enviar a primeira rodada em `/raio-x`. O modelo ainda não traz a ferramenta que gera a rodada.

## 2026-12-08 — versão 1.2

- **Painel de produtividade mais visual:** faixa de meses para escolher o período (ou o ano inteiro), indicadores com minigráfico de tendência e ritmo por dia útil, barras empilhadas por mês (decisão, despacho, sentença), composição por tipo, sistema e justiça, ranking por servidor, mapa de calor servidor × mês e conferência dos dados em etiquetas. Cada gráfico tem "Ver em tabela". Paleta conferida para daltonismo.
- O mapa de calor mostra só a equipe do **Gabinete** (setor na página Pessoas, mesmo sem minutas) e quem lançou minuta; ninguém mais.
- Texto do painel: "só o juiz e a assessoria veem esta página".
- **O que a unidade precisa fazer:** nada. Apps Script: **não**.

## 2026-12-08 — versão 1.1

- **Pessoas** (menu, só o juiz): ficha única por pessoa na aba **Equipe** (acesso, aniversário, setor, cargo, vínculo, atribuições, quem assume na ausência, ramal, WhatsApp, foto, observação), com as férias da aba Férias; a aba **Acessos** é mantida em sincronia. Aba **Advogados** para cadastrar, editar e remover advogados locais. A página Equipe passa a ler a ficha (e não mostra mais e-mails).
- **Parabéns:** faixa para quem faz aniversário, cartão "Dar parabéns" para os colegas e tela **Aniversários** na área do Magistrado (confirmar cada pessoa, aprovar texto personalizado, vetar mensagens, escolher a moderação). Só aparece para quem tem e-mail na ficha e foi confirmado.
- **Produtividade** (menu, só para quem vê): painel do gabinete para o juiz e o assessor do juiz, com totais por mês, tipo de documento, sistema, justiça e servidor e a conferência dos dados. Painéis da Secretaria e dos oficiais de justiça reservados (em preparação).
- **O que a unidade precisa fazer:**
  - Apps Script: **sim** — colar de novo `Despachos.gs` e `Unidade.gs` e publicar uma nova versão do app da Web.
  - Na aba **Unidade**, acrescentar a linha **Planilha de produtividade do gabinete** (link da planilha de minutas), se quiser o painel. A planilha precisa estar acessível à conta dona do Apps Script.
  - Cadastrar os aniversários e completar as fichas na página **Pessoas** (a aba Aniversariantes continua valendo para a lista do mês enquanto a ficha não tiver datas).

## 2026-12-08 — versão 1.0

- Primeira versão pública.
- Dados da unidade na aba **Unidade** da planilha; pedidos de assinatura e indicações da OAB gravados direto na planilha (sem formulário do Google).
- Apps Script: instalação nova (`Codigo.gs`, `Despachos.gs`, `Unidade.gs`).
