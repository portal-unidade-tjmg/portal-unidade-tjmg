/**
 * PORTAL DA UNIDADE — instalação e dados da unidade.
 *
 * Este projeto do Apps Script fica DENTRO da planilha do portal
 * (Extensões › Apps Script). Ordem de uso:
 *   1. instalarPortal()      → cria todas as abas, a agenda de despachos, a chave secreta e os gatilhos.
 *   2. Preencha a aba "Unidade" (nome da vara, e-mail do juiz, agenda do gabinete…).
 *   3. Implantar › Nova implantação › App da Web (Executar como: eu; Acesso: Qualquer pessoa).
 *   4. registrarEndereco()   → grava o endereço do app da Web na aba Config (o portal lê de lá).
 *   5. conferirInstalacao()  → mostra no registro o que ainda falta.
 */

/** Campos da aba "Unidade": [campo, exemplo/ajuda]. O portal e este script leem pelo nome do campo. */
const UNIDADE_CAMPOS = [
  ['Nome da unidade', 'Ex.: Vara Única da Comarca de Exemplo'],
  ['Nome curto', 'Ex.: Vara Única de Exemplo'],
  ['Comarca', 'Ex.: Exemplo'],
  ['UF', 'MG'],
  ['Sigla (2 letras)', 'Ex.: EX (aparece no selo do portal)'],
  ['Tribunal', 'Tribunal de Justiça do Estado de Minas Gerais'],
  ['E-mail do juiz (avisos)', 'Conta que recebe os avisos de urgência'],
  ['Agenda do gabinete', 'E-mail ou ID da Google Agenda com as audiências'],
  ['Endereço do portal', 'Ex.: https://portal-exemplo.vercel.app'],
  ['Nome do fórum', 'Ex.: Fórum Desembargador Exemplo (aparece na ficha do Fórum da advocacia)'],
  ['Endereço do fórum', 'Ex.: Rua X, 100, Centro'],
  ['CEP', 'Ex.: 35000-000'],
  ['Horário de atendimento', 'Ex.: Segunda a sexta, das 12h às 18h'],
  ['Horário do CEJUSC', 'Ex.: Segunda a sexta, das 12h às 18h (vazio = não mostra)'],
  ['Telefones', 'Ex.: Secretaria: (31) 3000-0000; Gabinete: (31) 3000-0001'],
  ['E-mails', 'Ex.: Secretaria: exe1secretaria@tjmg.jus.br; Gabinete: gab@tjmg.jus.br'],
  ['Link de videoconferência do juiz', 'Sala fixa de videoconferência para os despachos'],
  ['Pasta de fotos (Drive)', 'Preenchido sozinho na primeira foto enviada'],
  ['Planilha de produtividade do gabinete', 'Link da planilha de controle de minutas (uma aba por mês). Vazio = painel desligado'],
  ['Publicam avisos sem validação (nomes)', 'Nomes, separados por vírgula (além de assessores e chefe de secretaria)'],
  ['Trabalham na mesa do juiz (e-mails)', 'E-mail da assessoria que vê e age na mesa do juiz, inclusive nas anotações dele (só não marca Assinado). Vazio = ninguém'],
  ['Comunicações da Rede (infância)', 'sim = liga a porta "Infância e Juventude" para os agentes da Rede de proteção que a unidade cadastrar. Vazio = desligado'],
  ['Aniversário do município (dd/mm)', 'Ex.: 12/12'],
  ['Plantões', 'Ex.: 29/01/2027 a 05/02/2027; 26/03/2027 a 02/04/2027'],
  ['Outros feriados municipais', 'Ex.: 15/08/2027 Padroeira; 08/12/2027 Imaculada Conceição'],
];

/** Abas e cabeçalhos criados pela instalação. */
const ABAS_PORTAL = {
  'Acessos': ['E-mail (conta Google)', 'Nome', 'Cargo'],
  'Pendentes': ['Recebido', 'Urgência', 'Sistema', 'Processo', 'Ato', 'Servidor', 'Observação', 'Assinado', 'E-mail'],
  'Assinados': ['Recebido', 'Urgência', 'Sistema', 'Processo', 'Ato', 'Servidor', 'Observação', 'Assinado em', 'Conferido'],
  'Avisos': ['Data', 'Título', 'Texto', 'Publicar', 'Categoria', 'Validade', 'Por', 'Situação', 'ID', 'E-mail', 'Decisão'],
  'Aniversariantes': ['Nome', 'Dia', 'Mês (1-12)', 'Setor'],
  'Férias': ['Nome', 'Início', 'Fim', 'Substituto(a)', 'Observação'],
  'Equipe': ['Setor', 'Subsetor', 'Nome', 'Cargo', 'Vínculo', 'Coordena', 'Atribuições', 'Ramal', 'E-mail', 'WhatsApp', 'Foto', 'Ordem',
    'Apelido', 'Dia', 'Mês', 'Na ausência', 'Perfil de acesso', 'Não exibir aniversário', 'Confirmado em', 'Mensagem personalizada', 'Mensagem aprovada em', 'ID', 'Observação', 'Substituto 1', 'Substituto 2'],
  'Contatos': ['Grupo', 'Nome', 'Telefone', 'E-mail', 'Observação'],
  'Modelos': ['Sigla', 'Nome', 'Descrição', 'Link da pasta no Drive'],
  'Advogados': ['E-mail (conta Google)', 'Nome', 'OAB', 'Incluído em'],
  'Respostas': ['Carimbo de data/hora', 'Nome do advogado(a)', 'Número da OAB', 'E-mail do advogado(a)']
    .concat([1, 2, 3].reduce(function (a, n) {
      return a.concat(['Processo ' + n + ' - número', 'Processo ' + n + ' - justificativa', 'Processo ' + n + ' - urgência',
        'Processo ' + n + ' - prioridades legais', 'Processo ' + n + ' - especifique']);
    }, [])),
};

const CONTATOS_BASE = [
  ['Sistema de justiça', 'Ministério Público — Promotoria de Justiça da comarca'],
  ['Sistema de justiça', 'Defensoria Pública'],
  ['Sistema de justiça', 'Delegacia de Polícia Civil'],
  ['Sistema de justiça', 'Polícia Militar'],
  ['Sistema de justiça', 'Unidade prisional'],
  ['Rede de proteção', 'Conselho Tutelar'],
  ['Rede de proteção', 'CREAS'],
  ['Rede de proteção', 'CRAS'],
  ['Unidade', 'CEJUSC'],
  ['Unidade', 'Central de Mandados / Oficiais de justiça'],
];

const MODELOS_BASE = [
  ['Cível', 'Modelos cíveis', 'Atos ordinatórios, citação, intimação, ofícios, alvarás, cumprimento de sentença'],
  ['Crime', 'Modelos criminais', 'Citação, intimação, mandados, cartas precatórias, ofícios à delegacia'],
  ['SEEU', 'Execução penal', 'Guias, ofícios ao presídio, intimações, certidões'],
  ['JG', 'Inquérito e Juiz das Garantias', 'ANPP, destinação de bens, ofícios'],
  ['Geral', 'Certidões e expedientes gerais', 'Certidões de decurso, de trânsito, de remessa; e-mails padrão'],
];

/** Lê a aba "Unidade" (com cache de 5 minutos). */
function UNI_() {
  if (UNI_.cache) return UNI_.cache;
  const cache = CacheService.getScriptCache();
  const guardado = cache.get('UNIDADE');
  if (guardado) { UNI_.cache = JSON.parse(guardado); return UNI_.cache; }
  const v = {};
  const aba = planilhaMural_().getSheetByName('Unidade');
  if (aba && aba.getLastRow() > 1) {
    aba.getRange(2, 1, aba.getLastRow() - 1, 2).getDisplayValues().forEach(function (r) {
      v[String(r[0]).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()] = String(r[1] || '').trim();
    });
  }
  const nome = v['nome da unidade'] || 'Unidade Judiciária';
  const u = {
    nome: nome,
    nomeCurto: v['nome curto'] || nome,
    comarca: v['comarca'] || '',
    emailJuiz: v['e-mail do juiz (avisos)'] || '',
    agenda: v['agenda do gabinete'] || '',
    portal: (v['endereco do portal'] || '').replace(/\/+$/, ''),
    endereco: v['endereco do forum'] || '',
    linkVideo: v['link de videoconferencia do juiz'] || '',
  };
  cache.put('UNIDADE', JSON.stringify(u), 300);
  UNI_.cache = u;
  return u;
}

function agendaGabinete_() {
  return UNI_().agenda || Session.getEffectiveUser().getEmail();
}

/** Rode uma vez, com a planilha do portal aberta. Pode rodar de novo: não apaga nada. */
function instalarPortal() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error('Abra este Apps Script pela planilha do portal (Extensões › Apps Script).');
  ss.setSpreadsheetTimeZone('America/Sao_Paulo');
  const props = PropertiesService.getScriptProperties();
  props.setProperty('PLANILHA_ID', ss.getId());

  const un = ss.getSheetByName('Unidade') || ss.insertSheet('Unidade', 0);
  if (un.getLastRow() < 2) {
    un.getRange(1, 1, 1, 3).setValues([['Campo', 'Valor', 'Ajuda']]);
    un.getRange(2, 1, UNIDADE_CAMPOS.length, 1).setValues(UNIDADE_CAMPOS.map(function (c) { return [c[0]]; }));
    un.getRange(2, 3, UNIDADE_CAMPOS.length, 1).setValues(UNIDADE_CAMPOS.map(function (c) { return [c[1]]; })).setFontColor('#777777');
    const juiz = Session.getEffectiveUser().getEmail();
    un.getRange(2 + UNIDADE_CAMPOS.findIndex(function (c) { return c[0] === 'E-mail do juiz (avisos)'; }), 2).setValue(juiz);
    un.getRange(2 + UNIDADE_CAMPOS.findIndex(function (c) { return c[0] === 'Agenda do gabinete'; }), 2).setValue(juiz);
    un.getRange(2 + UNIDADE_CAMPOS.findIndex(function (c) { return c[0] === 'UF'; }), 2).setValue('MG');
    un.getRange(2 + UNIDADE_CAMPOS.findIndex(function (c) { return c[0] === 'Tribunal'; }), 2).setValue('Tribunal de Justiça do Estado de Minas Gerais');
    estilo_(un, 3);
    un.setColumnWidth(1, 260); un.setColumnWidth(2, 380); un.setColumnWidth(3, 420);
  }

  Object.keys(ABAS_PORTAL).forEach(function (nome) {
    const cab = ABAS_PORTAL[nome];
    const sh = ss.getSheetByName(nome) || ss.insertSheet(nome);
    if (sh.getLastRow() === 0) { sh.getRange(1, 1, 1, cab.length).setValues([cab]); estilo_(sh, cab.length); }
  });
  const pend = ss.getSheetByName('Pendentes');
  if (pend.getMaxRows() > 1) pend.getRange('H2:H').insertCheckboxes();
  const con = ss.getSheetByName('Contatos');
  if (con.getLastRow() === 1) con.getRange(2, 1, CONTATOS_BASE.length, 2).setValues(CONTATOS_BASE);
  const mod = ss.getSheetByName('Modelos');
  if (mod.getLastRow() === 1) mod.getRange(2, 1, MODELOS_BASE.length, 3).setValues(MODELOS_BASE);
  const ac = ss.getSheetByName('Acessos');
  if (ac.getLastRow() === 1) ac.getRange(2, 1, 1, 3).setValues([[Session.getEffectiveUser().getEmail(), 'Juiz(a) — troque pelo seu nome', 'Juiz']]);

  // abas que as próprias funções criam quando faltam
  [abaCompromissos_, abaAvisos_, abaProv_, abaPreparo_, histPreparo_, abaFotos_, abaSemPresencial_, abaConferencia_, abaNumeros_]
    .forEach(function (f) { try { f(); } catch (e) { Logger.log('Aviso: ' + f.name + ': ' + e); } });
  ss.getSheets().forEach(function (sh) { if (/^(Página|Sheet|Planilha)\d+$/.test(sh.getName()) && sh.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(sh); });

  instalarDespachos();
  ['copiarPauta', 'alertaPreparo'].forEach(function (fn) {
    ScriptApp.getProjectTriggers().filter(function (t) { return t.getHandlerFunction() === fn; }).forEach(function (t) { ScriptApp.deleteTrigger(t); });
  });
  ScriptApp.newTrigger('copiarPauta').timeBased().everyMinutes(15).create();
  ScriptApp.newTrigger('alertaPreparo').timeBased().atHour(7).everyDays(1).create();
  CacheService.getScriptCache().remove('UNIDADE');
  Logger.log('Pronto. Agora preencha a aba "Unidade" e publique o app da Web (Implantar › Nova implantação).');
}

/** Depois de publicar o app da Web: grava o endereço dele na aba Config (o portal lê de lá). */
function registrarEndereco() {
  const url = ScriptApp.getService().getUrl();
  if (!url) throw new Error('O app da Web ainda não foi publicado (Implantar › Nova implantação › App da Web).');
  const cfg = planilhaMural_().getSheetByName('Config');
  cfg.getRange('A2:B2').setValues([['Endereço do app da Web', url]]);
  Logger.log('Endereço gravado: ' + url);
}

/** Mostra no registro o que ainda falta. */
function conferirInstalacao() {
  CacheService.getScriptCache().remove('UNIDADE'); UNI_.cache = null;
  const u = UNI_();
  const falta = [];
  if (u.nome === 'Unidade Judiciária') falta.push('aba Unidade: Nome da unidade');
  if (!u.emailJuiz) falta.push('aba Unidade: E-mail do juiz (avisos)');
  if (!u.portal) falta.push('aba Unidade: Endereço do portal');
  if (!CalendarApp.getCalendarById(agendaGabinete_())) falta.push('agenda do gabinete não encontrada: ' + agendaGabinete_());
  const cfg = planilhaMural_().getSheetByName('Config');
  if (!cfg || !cfg.getRange('B2').getValue()) falta.push('rodar registrarEndereco() depois de publicar o app da Web');
  Logger.log(falta.length ? 'FALTA:\n- ' + falta.join('\n- ') : 'Tudo certo.');
  return falta;
}

function estilo_(sh, n) {
  sh.getRange(1, 1, 1, n).setFontWeight('bold').setBackground('#2F5D4C').setFontColor('#ffffff');
  sh.setFrozenRows(1);
}

/* ================= pedidos de assinatura e indicações da OAB (sem formulário do Google) ================= */

const URGENTE_AVISA = /preso|alvar|liminar|tutela|cgj|cnj|prazo hoje/i;

/** Pedido de assinatura vindo do portal → aba "Pendentes". Urgência grave avisa o juiz por e-mail. */
function pedido_(p) {
  if (!p.processo || !p.ato) return { erro: 'Pedido incompleto.' };
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const aba = planilhaMural_().getSheetByName('Pendentes');
    const agora = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm:ss');
    aba.appendRow([agora, String(p.urgencia || 'Normal'), String(p.sistema || ''), String(p.processo), String(p.ato), String(p.nome || ''), String(p.obs || ''), false, String(p.email || '')]);
    aba.getRange(aba.getLastRow(), 8).insertCheckboxes();
  } finally {
    lock.releaseLock();
  }
  const u = UNI_();
  if (u.emailJuiz && URGENTE_AVISA.test(String(p.urgencia || ''))) {
    try {
      MailApp.sendEmail({
        to: u.emailJuiz,
        subject: 'URGENTE – assinatura: ' + p.ato + ' – ' + p.processo,
        body: 'Pedido urgente de assinatura.\n\nAto: ' + p.ato + '\nSistema: ' + (p.sistema || '') + '\nProcesso: ' + p.processo +
          '\nUrgência: ' + String(p.urgencia || '').replace(/^[^A-Za-zÀ-ú0-9]+/, '') + '\nServidor(a): ' + (p.nome || '') +
          (p.obs ? '\nObservação: ' + p.obs : '') + (u.portal ? '\n\nFila: ' + u.portal + '/assinaturas' : ''),
        name: u.nomeCurto,
      });
    } catch (e) { Logger.log('E-mail não enviado: ' + e); }
  }
  return { ok: true };
}

/** Indicação mensal de prioridades da advocacia → aba "Respostas". */
function oab_(p) {
  const dia = Number(Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'd'));
  if (dia > 9) return { erro: 'O prazo deste mês terminou no dia 9.' };
  const procs = (p.processos || []).slice(0, 3);
  if (!p.email || !procs.length) return { erro: 'Envio incompleto.' };
  const linha = [new Date(), String(p.nome || ''), String(p.oab || ''), String(p.email || '')];
  for (let i = 0; i < 3; i++) {
    const x = procs[i] || {};
    linha.push(String(x.numero || ''), String(x.justificativa || ''), String(x.urgencia || ''), String(x.legais || ''), String(x.outro || ''));
  }
  const aba = planilhaMural_().getSheetByName('Respostas');
  aba.appendRow(linha);
  aba.getRange(aba.getLastRow(), 1).setNumberFormat('dd/MM/yyyy HH:mm:ss');
  return { ok: true };
}
