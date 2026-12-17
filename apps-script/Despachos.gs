/**
 * DESPACHOS COM ADVOGADOS — agenda online pelo portal.
 *
 * instalarDespachos() → rode UMA vez: cria a agenda "Despachos – Advocacia",
 *                       a aba "Config" (chave secreta lida pelo portal) e
 *                       mostra o que falta para publicar o app da Web.
 * doPost(e)           → recebe os pedidos do portal: "horarios" (lista os horários
 *                       livres), "agendar" (grava o despacho e manda o e-mail) e
 *                       "agendarInterno" (a secretaria agenda em nome do advogado,
 *                       que recebe a confirmação por e-mail).
 */
const DESP = {
  NOME_AGENDA: 'Despachos – Advocacia',
  DIAS_SEMANA: [1, 2, 3, 4, 5],   // segunda a sexta
  INICIO: '13:00',
  FIM: '17:00',
  MINUTOS: 10,
  DIAS_A_FRENTE: 14,              // oferece horários das próximas 2 semanas
  ANTECEDENCIA_HORAS: 18,         // não oferece horário com menos de 18h de antecedência
  TZ: 'America/Sao_Paulo',
  // evento de dia inteiro cujo título contenha uma destas palavras bloqueia o dia todo
  BLOQUEIA_DIA: /recesso|feriado|f[ée]rias|j[úu]ri|plant[ãa]o|ponto facultativo|dia da justi|licen[çc]a|afastamento|curso|sem expediente|despachos? suspens/i,
};

function calDespachos_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('DESPACHOS_AGENDA');
  if (id) { const c = CalendarApp.getCalendarById(id); if (c) return c; }
  const c = CalendarApp.createCalendar(DESP.NOME_AGENDA, { timeZone: DESP.TZ, color: CalendarApp.Color.GRAY });
  props.setProperty('DESPACHOS_AGENDA', c.getId());
  return c;
}

function instalarDespachos() {
  const cal = calDespachos_();
  const props = PropertiesService.getScriptProperties();
  let chave = props.getProperty('DESPACHOS_CHAVE');
  if (!chave) { chave = Utilities.getUuid() + Utilities.getUuid(); props.setProperty('DESPACHOS_CHAVE', chave); }
  const ss = planilhaMural_();
  const cfg = ss.getSheetByName('Config') || ss.insertSheet('Config');
  cfg.getRange('A1:B1').setValues([['Chave dos despachos (não compartilhe)', chave]]);
  if (!cfg.getRange('A2').getValue()) cfg.getRange('A2:B2').setValues([['Endereço do app da Web', '']]);
  cfg.hideSheet();
  Logger.log('AGENDA_DESPACHOS=' + cal.getId());
  Logger.log('Agora: Implantar > Nova implantação > App da Web (Executar como: eu; Acesso: Qualquer pessoa) e cole o endereço em Config!B2.');
}

function doPost(e) {
  let p = {};
  try { p = JSON.parse(e.postData.contents); } catch (err) { return json_({ erro: 'pedido inválido' }); }
  const chave = PropertiesService.getScriptProperties().getProperty('DESPACHOS_CHAVE');
  if (!chave || p.chave !== chave) return json_({ erro: 'não autorizado' });
  if (p.acao === 'horarios') return json_({ horarios: horariosLivres_() });
  if (p.acao === 'agendar') return json_(agendar_(p));
  if (p.acao === 'agendarInterno') { p.interno = true; return json_(agendar_(p)); }
  if (p.acao === 'priorizar') return json_(priorizar_(p));
  if (p.acao === 'tarefa') return json_(tarefa_(p));
  if (p.acao === 'numeros') return json_(numeros_(p));
  if (p.acao === 'compromisso') return json_(compromisso_(p));
  if (p.acao === 'aviso') return json_(aviso_(p));
  if (p.acao === 'assinado') return json_(assinado_(p));
  if (p.acao === 'providencia') return json_(providencia_(p));
  if (p.acao === 'evento') return json_(evento_(p));
  if (p.acao === 'comando') return json_(comando_(p));
  if (p.acao === 'despachos') return json_(listaDespachos_(p));
  if (p.acao === 'cancelarDespacho') return json_(cancelarDespacho_(p));
  if (p.acao === 'reagir') return json_(reagir_(p));
  if (p.acao === 'preparo') return json_(preparo_(p));
  if (p.acao === 'foto') return json_(foto_(p));
  if (p.acao === 'fotosPasta') return json_(fotosPasta_());
  if (p.acao === 'semPresencial') return json_(semPresencial_(p));
  if (p.acao === 'acesso') return json_(acesso_(p));
  if (p.acao === 'conferencia') return json_(conferencia_(p));
  if (p.acao === 'pedido') return json_(pedido_(p));
  if (p.acao === 'oab') return json_(oab_(p));
  if (p.acao === 'parabens') return json_(parabens_(p));
  if (p.acao === 'pessoa') return json_(pessoa_(p));
  if (p.acao === 'advogado') return json_(advogado_(p));
  if (p.acao === 'raiox') return json_(raiox_(p));
  if (p.acao === 'produtividade') return json_(produtividade_(p));
  if (p.acao === 'nota') return json_(nota_(p));
  if (p.acao === 'rede') return json_(rede_(p));
  return json_({ erro: 'ação desconhecida' });
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function hm_(s) { const x = s.split(':'); return Number(x[0]) * 60 + Number(x[1]); }

/** Horários livres: janela de despacho menos tudo que já está nas duas agendas. */
function horariosLivres_() {
  const agora = new Date();
  const ini = new Date(agora.getTime());
  ini.setHours(0, 0, 0, 0);
  const fim = new Date(ini.getTime() + (DESP.DIAS_A_FRENTE + 1) * 86400000);
  const gab = CalendarApp.getCalendarById(agendaGabinete_());
  let eventos = (gab ? gab.getEvents(ini, fim) : []).concat(calDespachos_().getEvents(ini, fim));
  try { eventos = eventos.concat(calCompromissos_().getEvents(ini, fim)); } catch (err) { /* sem agenda de compromissos */ }
  const ocupado = [];
  const diasBloqueados = {};
  eventos.forEach(function (ev) {
    if (ev.isAllDayEvent()) {
      // etiquetas de dia inteiro (CRIMINAL, CÍVEL...) não bloqueiam; só recesso, feriado, férias, júri etc.
      if (!DESP.BLOQUEIA_DIA.test(ev.getTitle())) return;
      for (let d = new Date(ev.getAllDayStartDate()); d < ev.getAllDayEndDate(); d = new Date(d.getTime() + 86400000)) {
        diasBloqueados[Utilities.formatDate(d, DESP.TZ, 'yyyy-MM-dd')] = true;
      }
    } else {
      ocupado.push([ev.getStartTime().getTime(), ev.getEndTime().getTime()]);
    }
  });
  const limite = agora.getTime() + DESP.ANTECEDENCIA_HORAS * 3600000;
  diasSemAtendimento_().forEach(function (d) { diasBloqueados[d] = true; }); // v31: dia sem atendimento some das opções
  const lista = [];
  for (let i = 0; i <= DESP.DIAS_A_FRENTE; i++) {
    const dia = new Date(ini.getTime() + i * 86400000 + 12 * 3600000); // meio-dia, evita erro de fuso
    const ymd = Utilities.formatDate(dia, DESP.TZ, 'yyyy-MM-dd');
    const dow = Number(Utilities.formatDate(dia, DESP.TZ, 'u')) % 7; // 1=seg ... 7=dom -> 0
    if (DESP.DIAS_SEMANA.indexOf(dow) < 0 || diasBloqueados[ymd]) continue;
    for (let m = hm_(DESP.INICIO); m + DESP.MINUTOS <= hm_(DESP.FIM); m += DESP.MINUTOS) {
      const hh = ('0' + Math.floor(m / 60)).slice(-2) + ':' + ('0' + (m % 60)).slice(-2);
      const t0 = Utilities.parseDate(ymd + ' ' + hh, DESP.TZ, 'yyyy-MM-dd HH:mm').getTime();
      const t1 = t0 + DESP.MINUTOS * 60000;
      if (t0 < limite) continue;
      const choca = ocupado.some(function (o) { return t0 < o[1] && t1 > o[0]; });
      if (!choca) lista.push(new Date(t0).toISOString());
    }
  }
  return lista;
}

function agendar_(p) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const ini = new Date(p.inicio);
    if (isNaN(ini.getTime())) return { erro: 'Horário inválido.' };
    if (horariosLivres_().indexOf(ini.toISOString()) < 0) return { erro: 'Esse horário acabou de ser ocupado. Escolha outro.' };
    const email = String(p.email || '').trim().toLowerCase();
    const interno = !!p.interno; // agendado pela secretaria em nome do advogado
    const cal = calDespachos_();
    const futuros = cal.getEvents(new Date(), new Date(Date.now() + 60 * 86400000))
      .filter(function (ev) { return (ev.getTag('email') || '') === email; });
    if (futuros.length) {
      return { erro: (interno ? 'O advogado já tem um despacho marcado para ' : 'Você já tem um despacho marcado para ') +
        Utilities.formatDate(futuros[0].getStartTime(), DESP.TZ, "dd/MM 'às' HH:mm") + '. Só é possível ter um despacho agendado por vez.' };
    }
    const fim = new Date(ini.getTime() + DESP.MINUTOS * 60000);
    const presencial = p.modalidade === 'presencial';
    if (presencial && diasSemPresencial_().indexOf(Utilities.formatDate(ini, DESP.TZ, 'yyyy-MM-dd')) >= 0) {
      return { erro: 'Neste dia o despacho é só por videoconferência. Escolha a videoconferência ou outro dia.' };
    }
    const LOCAL_FORUM = UNI_().endereco || 'Gabinete do juiz, no fórum';
    const titulo = (presencial ? 'Despacho presencial – ' : 'Despacho – ') + p.nome + ' (OAB ' + p.oab + ')';
    const desc = [
      interno
        ? 'Despacho agendado pela secretaria em nome do advogado' + (p.porServidor ? ' (' + p.porServidor + ')' : '') + '.'
        : 'Despacho agendado pelo portal da advocacia.',
      'Modalidade: ' + (presencial ? 'PRESENCIAL (gabinete)' : 'videoconferência'),
      'Advogado(a): ' + p.nome + ' – OAB ' + p.oab,
      'E-mail: ' + email + (p.telefone ? ' – Telefone: ' + p.telefone : ''),
      'Processo: ' + p.processo,
      'Assunto: ' + p.assunto,
      '',
      presencial ? 'Local: ' + LOCAL_FORUM : 'Link: ' + UNI_().linkVideo,
    ].join('\n');
    const ev = cal.createEvent(titulo, ini, fim, { description: desc, location: presencial ? LOCAL_FORUM : UNI_().linkVideo });
    ev.setTag('email', email);
    ev.setTag('processo', String(p.processo || ''));

    // Histórico permanente (alimenta a aba Produtividade › Movimento do portal).
    try {
      abaDespachosMarcados_().appendRow([
        Utilities.formatDate(new Date(), DESP.TZ, 'dd/MM/yyyy HH:mm'),
        Utilities.formatDate(ini, DESP.TZ, 'dd/MM/yyyy HH:mm'),
        String(p.nome || ''), String(p.oab || ''), email,
        presencial ? 'presencial' : 'videoconferência',
        String(p.processo || ''),
        p.interno ? 'secretaria' + (p.porServidor ? ' (' + p.porServidor + ')' : '') : 'advocacia',
      ]);
    } catch (err) { console.log('Histórico do despacho não gravado: ' + err); }

    // Também na agenda do gabinete (pedido do juiz, 11/12/2026). O espelho leva a tag
    // espelhoDespacho, que o copiarPauta usa para não listar o mesmo despacho duas vezes.
    try {
      const gab = CalendarApp.getCalendarById(agendaGabinete_());
      if (gab) {
        const ev2 = gab.createEvent(titulo, ini, fim, { description: desc, location: presencial ? LOCAL_FORUM : DESP.LINK });
        ev2.setTag('espelhoDespacho', '1');
        ev2.setTag('email', email);
      }
    } catch (err) { console.log('Espelho na agenda do gabinete não criado: ' + err); }

    // confirmação ao advogado por e-mail (falha no envio não desfaz o agendamento)
    try {
      const dia = Utilities.formatDate(ini, DESP.TZ, "EEEE, dd/MM/yyyy").replace(/^Monday/, 'segunda-feira').replace(/^Tuesday/, 'terça-feira').replace(/^Wednesday/, 'quarta-feira').replace(/^Thursday/, 'quinta-feira').replace(/^Friday/, 'sexta-feira');
      const hora = Utilities.formatDate(ini, DESP.TZ, 'HH:mm') + ' às ' + Utilities.formatDate(fim, DESP.TZ, 'HH:mm');
      MailApp.sendEmail({
        to: email,
        subject: 'Despacho confirmado – ' + Utilities.formatDate(ini, DESP.TZ, "dd/MM 'às' HH:mm") + ' – ' + UNI_().nomeCurto + '',
        body: 'Prezado(a) Dr(a). ' + p.nome + ',\n\n' +
          (interno
            ? 'A secretaria da ' + UNI_().nomeCurto + ' agendou para você um despacho com o Juízo.\n\n'
            : 'Seu despacho com o Juízo da ' + UNI_().nomeCurto + ' está confirmado.\n\n') +
          'Data: ' + dia + '\n' +
          'Horário: ' + hora + ' (' + DESP.MINUTOS + ' minutos)\n' +
          'Modalidade: ' + (presencial ? 'presencial' : 'videoconferência') + '\n' +
          'Processo: ' + p.processo + '\n' +
          'Assunto: ' + p.assunto + '\n\n' +
          (presencial
            ? 'O despacho é presencial, no gabinete do juiz. No horário marcado, compareça ao Fórum e procure a secretaria:\n' + LOCAL_FORUM + '\n\n'
            : 'O despacho é por videoconferência. Entre na sala no horário marcado:\n' + UNI_().linkVideo + '\n\n') +
          'Se não puder comparecer, avise a secretaria respondendo a este e-mail.\n\n' +
          '' + UNI_().nome + ' – TJMG',
        replyTo: UNI_().emailJuiz || agendaGabinete_(),
        name: UNI_().nomeCurto,
      });
    } catch (err) { console.log('E-mail de confirmação não enviado: ' + err); }
    return { ok: true, inicio: ini.toISOString(), fim: fim.toISOString(), link: UNI_().linkVideo, modalidade: presencial ? 'presencial' : 'video' };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Pedido de prioridade feito pela área de despacho (fora da janela do dia 1º ao 9).
 * Grava na aba "Pedidos de prioridade" da planilha do mural (o portal mostra no painel "OAB")
 * e avisa o gabinete por e-mail. O advogado vê a confirmação na tela do portal.
 */
function priorizar_(p) {
  const email = String(p.email || '').trim().toLowerCase();
  if (!p.nome || !p.processo || !p.assunto) return { erro: 'Dados incompletos.' };
  const ss = planilhaMural_();
  let aba = ss.getSheetByName('Pedidos de prioridade');
  if (!aba) {
    aba = ss.insertSheet('Pedidos de prioridade');
    aba.appendRow(['Recebido em', 'Advogado(a)', 'OAB', 'E-mail', 'Telefone', 'Processo', 'Motivo', 'Despacho marcado']);
    aba.setFrozenRows(1);
  }
  const quando = p.despacho ? Utilities.formatDate(new Date(p.despacho), DESP.TZ, 'dd/MM/yyyy HH:mm') : 'não';
  aba.appendRow([Utilities.formatDate(new Date(), DESP.TZ, 'dd/MM/yyyy HH:mm:ss'), p.nome, p.oab, email, p.telefone || '', p.processo, p.assunto, quando]);
  const recebido = aba.getRange(aba.getLastRow(), 1).getDisplayValue().slice(0, 16); // parte da chave do pedido no portal

  MailApp.sendEmail({
    to: UNI_().emailJuiz || agendaGabinete_(),
    subject: (p.por ? 'Despacho convertido em prioridade – ' : 'Pedido de prioridade – ') + p.processo,
    body: (p.por ? p.por + ' converteu em pedido de prioridade um despacho da advocacia.' : 'Pedido de prioridade recebido pelo portal da advocacia.') + '\n\n' +
      'Advogado(a): ' + p.nome + ' – OAB ' + p.oab + '\n' +
      'E-mail: ' + email + (p.telefone ? ' – Telefone: ' + p.telefone : '') + '\n' +
      'Processo: ' + p.processo + '\n' +
      'Motivo: ' + p.assunto + '\n' +
      'Despacho marcado: ' + quando + '\n',
    replyTo: email,
    name: 'Portal da advocacia',
  });
  return { ok: true, recebido: recebido };
}

/** Movimentação das prioridades da OAB pelo painel da equipe (só acrescenta linhas). */
function tarefa_(p) {
  if (!p.tarefa) return { erro: 'Processo não identificado.' };
  const ss = planilhaMural_();
  let aba = ss.getSheetByName('Tarefas OAB');
  if (!aba) {
    aba = ss.insertSheet('Tarefas OAB');
    aba.appendRow(['Chave', 'Mês', 'Processo', 'Setor', 'Responsável', 'Situação', 'Alterado por', 'Alterado em']);
    aba.setFrozenRows(1);
    aba.getRange('A:B').setNumberFormat('@');
  }
  aba.appendRow([p.tarefa, p.mes || '', p.processo || '', p.setor || '', p.responsavel || '', p.situacao || 'pendente', p.por || '',
    Utilities.formatDate(new Date(), DESP.TZ, 'dd/MM/yyyy HH:mm:ss')]);
  // Atribuição pelo juiz: avisa o servidor escolhido por e-mail.
  if (p.avisar && p.responsavel) {
    const emails = emailsDe_(p.responsavel);
    if (emails.length) {
      try {
        MailApp.sendEmail({
          to: emails.join(','),
          subject: 'Prioridade da OAB atribuída a você' + (p.processo ? ' – ' + p.processo : ''),
          body: (p.por || 'O juiz') + ' atribuiu a você o acompanhamento' + (p.processo ? ' do processo ' + p.processo : ' de um processo') +
            ' nas prioridades da OAB. A situação foi marcada como "Em andamento".\n\nPara ver: ' + UNI_().portal + '/prioridades',
          name: REMETENTE,
        });
      } catch (err) { /* sem e-mail não trava a gravação */ }
    }
  }
  return { ok: true };
}

/** NÚMEROS DO TJMG (painel "Estatísticas da 1ª Instância", comarca), um registro por mês. */
const NUM_COLS = ['Mês', 'Casos novos', 'Julgados', 'Baixados', 'Pendentes', 'Suspensos e arq. prov.', 'Pendentes líquidos', 'Conclusos p/ decisão', 'Conclusos p/ julgamento', 'Coletado em'];
const NUM_CHAVES = ['casosNovos', 'julgados', 'baixados', 'pendentes', 'suspensos', 'pendentesLiquidos', 'conclusosDecisao', 'conclusosJulgamento'];

function abaNumeros_() {
  const ss = planilhaMural_();
  let aba = ss.getSheetByName('Números TJMG');
  if (!aba) {
    aba = ss.insertSheet('Números TJMG');
    aba.appendRow(NUM_COLS);
    aba.setFrozenRows(1);
    aba.getRange('A:A').setNumberFormat('@');
  }
  return aba;
}

/** Grava (ou atualiza) os números de um mês. p.mes = 'aaaa-mm'. */
function numeros_(p) {
  const mes = String(p.mes || '');
  if (!/^\d{4}-\d{2}$/.test(mes)) return { erro: 'Mês inválido.' };
  const vals = NUM_CHAVES.map(function (k) { const n = Number(p[k]); return isFinite(n) ? n : ''; });
  if (vals.some(function (x) { return x === ''; })) return { erro: 'Faltam números.' };
  const aba = abaNumeros_();
  const linha = [mes].concat(vals, [Utilities.formatDate(new Date(), DESP.TZ, 'dd/MM/yyyy HH:mm')]);
  const meses = aba.getLastRow() > 1 ? aba.getRange(2, 1, aba.getLastRow() - 1, 1).getDisplayValues().map(function (r) { return r[0]; }) : [];
  const i = meses.indexOf(mes);
  if (i >= 0) aba.getRange(i + 2, 1, 1, linha.length).setValues([linha]);
  else aba.appendRow(linha);
  const n = aba.getLastRow() - 1;
  if (n > 1) aba.getRange(2, 1, n, NUM_COLS.length).sort(1);
  return { ok: true, mes: mes, atualizado: i >= 0 };
}

/* =====================================================================
 * COMPROMISSOS INSTITUCIONAIS, AVISOS DA EQUIPE E ASSINATURAS (portal)
 * ===================================================================== */
const COMP_COLS = ['ID', 'Tipo', 'Título', 'Data', 'Início', 'Fim', 'Local/link', 'Providência', 'Processo', 'Registrado por', 'Registrado em', 'Situação', 'Evento', 'Alterado por', 'Alterado em', 'E-mail'];
const COMP_TIPOS = { turma: 'Sessão da Turma Recursal', despacho: 'Despacho por telefone', visita: 'Visita', externo: 'Compromisso externo', reuniao: 'Reunião', outro: 'Compromisso' };

function planilhaMural_() {
  const id = PropertiesService.getScriptProperties().getProperty('PLANILHA_ID');
  return id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActiveSpreadsheet();
}
function agoraTxt_() { return Utilities.formatDate(new Date(), DESP.TZ, 'dd/MM/yyyy HH:mm'); }

function abaCompromissos_() {
  const ss = planilhaMural_();
  let aba = ss.getSheetByName('Compromissos');
  if (!aba) {
    aba = ss.insertSheet('Compromissos');
    aba.appendRow(COMP_COLS);
    aba.setFrozenRows(1);
    aba.getRange('A:F').setNumberFormat('@');
    aba.getRange(1, 1, 1, COMP_COLS.length).setFontWeight('bold');
  }
  return aba;
}

/** Agenda onde entram os compromissos com horário: a do gabinete; se não puder escrever nela, a de despachos. */
/** Agenda própria dos compromissos institucionais (criada na 1ª vez, na conta do juiz). */
function calCompromissos_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('COMPROMISSOS_AGENDA');
  if (id) { const c = CalendarApp.getCalendarById(id); if (c) return c; }
  const c = CalendarApp.createCalendar('Compromissos institucionais', { timeZone: DESP.TZ, color: CalendarApp.Color.PURPLE });
  props.setProperty('COMPROMISSOS_AGENDA', c.getId());
  return c;
}
function agendaCompromisso_(evRef) {
  if (evRef && evRef.indexOf('c:') === 0) return calCompromissos_();
  if (evRef && evRef.indexOf('d:') === 0) return calDespachos_();
  if (evRef && evRef.indexOf('g:') === 0) return CalendarApp.getCalendarById(agendaGabinete_());
  return null;
}
function apagarEvento_(evRef) {
  if (!evRef) return;
  try {
    const cal = agendaCompromisso_(evRef);
    const ev = cal && cal.getEventById(evRef.slice(2));
    if (ev) ev.deleteEvent();
  } catch (err) { /* evento já apagado */ }
}
/** Cria ou atualiza o evento; devolve a referência ('g:id' ou 'd:id'). */
function sincronizarEvento_(c, evRef) {
  if (!c.inicio || c.situacao === 'cancelado') { apagarEvento_(evRef); return ''; }
  const ini = Utilities.parseDate(c.data + ' ' + c.inicio, DESP.TZ, 'yyyy-MM-dd HH:mm');
  const fim = c.fim ? Utilities.parseDate(c.data + ' ' + c.fim, DESP.TZ, 'yyyy-MM-dd HH:mm')
    : new Date(ini.getTime() + (c.tipo === 'despacho' ? DESP.MINUTOS : 60) * 60000);
  const titulo = (COMP_TIPOS[c.tipo] || 'Compromisso') + ' – ' + c.titulo;
  const desc = [
    c.providencia ? 'Providência: ' + c.providencia : '',
    c.processo ? 'Processo: ' + c.processo : '',
    c.local ? (c.tipo === 'despacho' ? 'Telefone: ' : 'Local: ') + c.local : '',
    'Registrado no portal por ' + (c.por || '—') + '.',
  ].filter(String).join('\n');
  if (evRef) {
    try {
      const ev = agendaCompromisso_(evRef).getEventById(evRef.slice(2));
      if (ev) {
        ev.setTitle(titulo); ev.setTime(ini, fim); ev.setDescription(desc); ev.setLocation(c.local || '');
        return evRef;
      }
    } catch (err) { /* recria abaixo */ }
  }
  try {
    const gab = CalendarApp.getCalendarById(agendaGabinete_());
    const ev = gab.createEvent(titulo, ini, fim, { description: desc, location: c.local || '' });
    ev.addPopupReminder(60);
    return 'g:' + ev.getId();
  } catch (err) {
    const ev = calCompromissos_().createEvent(titulo, ini, fim, { description: desc, location: c.local || '' });
    ev.addPopupReminder(60);
    return 'c:' + ev.getId();
  }
}

/** p.op: criar | editar | situacao. */
function compromisso_(p) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  let agenda = '';
  try {
    const aba = abaCompromissos_();
    const n = aba.getLastRow() - 1;
    const dados = n > 0 ? aba.getRange(2, 1, n, COMP_COLS.length).getDisplayValues() : [];
    const campos = ['tipo', 'titulo', 'data', 'inicio', 'fim', 'local', 'providencia', 'processo'];
    if (p.op === 'criar') {
      const c = { situacao: 'aberto', por: p.por };
      campos.forEach(function (k) { c[k] = String(p[k] || ''); });
      if (!c.titulo || !/^\d{4}-\d{2}-\d{2}$/.test(c.data)) return { erro: 'Dados incompletos.' };
      const id = Utilities.getUuid().slice(0, 8);
      const ev = sincronizarEvento_(c, '');
      agenda = ev ? (ev.indexOf('g:') === 0 ? 'gabinete' : 'compromissos') : '';
      aba.appendRow([id, c.tipo, c.titulo, c.data, c.inicio, c.fim, c.local, c.providencia, c.processo, p.por || '', agoraTxt_(), 'aberto', ev, '', '', String(p.email || '')]);
    } else {
      const i = dados.findIndex(function (r) { return r[0] === p.id; });
      if (i < 0) return { erro: 'Compromisso não encontrado.' };
      const r = dados[i];
      const c = { tipo: r[1], titulo: r[2], data: r[3], inicio: r[4], fim: r[5], local: r[6], providencia: r[7], processo: r[8], por: r[9], situacao: r[11] || 'aberto' };
      if (p.op === 'editar') campos.forEach(function (k) { c[k] = String(p[k] || ''); });
      if (p.op === 'situacao') c.situacao = String(p.situacao || 'aberto');
      // cumprido mantém o evento (fica no histórico da agenda); cancelado apaga
      const ev = c.situacao === 'concluido' && p.op === 'situacao' ? r[12] : sincronizarEvento_(c, r[12]);
      agenda = ev ? (ev.indexOf('g:') === 0 ? 'gabinete' : 'despachos') : '';
      aba.getRange(i + 2, 2, 1, 14).setValues([[c.tipo, c.titulo, c.data, c.inicio, c.fim, c.local, c.providencia, c.processo, r[9], r[10], c.situacao, ev, p.por || '', agoraTxt_()]]);
    }
  } finally {
    lock.releaseLock();
  }
  try { copiarPauta(); } catch (err) { /* a cópia de 15 em 15 min resolve */ }
  return { ok: true, agenda: agenda };
}

/* ------------------------------- avisos ------------------------------- */
const AVISO_EXTRA = ['Categoria', 'Válido até', 'Enviado por', 'Situação', 'ID', 'E-mail do autor', 'Decisão'];

function abaAvisos_() {
  const aba = planilhaMural_().getSheetByName('Avisos');
  if (String(aba.getRange(1, 5).getValue()) !== AVISO_EXTRA[0]) {
    aba.getRange(1, 5, 1, AVISO_EXTRA.length).setValues([AVISO_EXTRA]).setFontWeight('bold');
  }
  return aba;
}
function dataBr_(ymd) { return ymd ? ymd.split('-').reverse().join('/') : ''; }

/** p.op: enviar | editar | publicar | recusar | cumprido | retirar */
function aviso_(p) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const aba = abaAvisos_();
    if (p.op === 'enviar') {
      if (!p.titulo) return { erro: 'Falta o título.' };
      const pub = p.publicar === true;
      aba.appendRow([Utilities.formatDate(new Date(), DESP.TZ, 'dd/MM/yyyy'), p.titulo, p.texto || '', pub ? 'SIM' : 'NÃO',
        p.categoria || '', dataBr_(p.validade || ''), p.por || '', pub ? 'publicado' : 'pendente', Utilities.getUuid().slice(0, 8), String(p.email || ''), '']);
      if (!pub) {
        try {
          MailApp.sendEmail({
            to: UNI_().emailJuiz,
            subject: 'Aviso para validar – ' + p.titulo,
            body: (p.por || 'Alguém da equipe') + ' enviou um aviso para o painel do portal.\n\n' + p.titulo + '\n' + (p.texto || '') +
              '\n\nPara publicar ou recusar: ' + UNI_().portal + '/magistrado',
            name: REMETENTE,
          });
        } catch (err) { /* sem e-mail, o aviso continua na área do magistrado */ }
      }
      return { ok: true };
    }
    const n = aba.getLastRow() - 1;
    const ids = n > 0 ? aba.getRange(2, 9, n, 1).getDisplayValues().map(function (r) { return r[0]; }) : [];
    let linha = -1;
    const m = String(p.id || '').match(/^linha-(\d+)$/);
    if (m) linha = Number(m[1]);
    else { const i = ids.indexOf(p.id); if (i >= 0) linha = i + 2; }
    if (linha < 2 || linha > aba.getLastRow()) return { erro: 'Aviso não encontrado.' };
    if (!aba.getRange(linha, 9).getValue()) aba.getRange(linha, 9).setValue(Utilities.getUuid().slice(0, 8));
    if (p.op === 'editar' || p.op === 'publicar') {
      if (p.titulo) aba.getRange(linha, 2, 1, 2).setValues([[p.titulo, p.texto || '']]);
      if (p.titulo) aba.getRange(linha, 5, 1, 2).setValues([[p.categoria || '', dataBr_(p.validade || '')]]);
    }
    const sit = { publicar: 'publicado', recusar: 'recusado', cumprido: 'cumprido', retirar: 'retirado' }[p.op];
    if (sit) {
      aba.getRange(linha, 4).setValue(sit === 'publicado' ? 'SIM' : 'NÃO');
      aba.getRange(linha, 8).setValue(sit);
      aba.getRange(linha, 11).setValue((p.op === 'recusar' && p.motivo ? p.motivo + ' – ' : '') + (p.por || '') + ', ' + agoraTxt_());
      if (sit === 'publicado') aba.getRange(linha, 1).setValue(Utilities.formatDate(new Date(), DESP.TZ, 'dd/MM/yyyy'));
    }
    return { ok: true };
  } finally {
    lock.releaseLock();
  }
}

/* ---------------------------- assinaturas ---------------------------- */
/** Marca como assinado e move a linha de "Pendentes" para "Assinados" (mesmo efeito da caixa de seleção). */
function assinado_(p) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const ss = planilhaMural_();
    const pend = ss.getSheetByName('Pendentes');
    const assin = ss.getSheetByName('Assinados');
    const n = pend.getLastRow() - 1;
    if (n < 1) return { erro: 'A fila está vazia.' };
    const vis = pend.getRange(2, 1, n, 9).getDisplayValues();
    const proc = String(p.processo || '').trim(), ato = String(p.ato || '').trim(), rec = String(p.recebido || '').trim();
    let i = vis.findIndex(function (r) { return r[3].trim() === proc && r[4].trim() === ato && r[0].trim() === rec; });
    if (i < 0) {
      const iguais = vis.map(function (r, k) { return r[3].trim() === proc && r[4].trim() === ato ? k : -1; }).filter(function (k) { return k >= 0; });
      if (iguais.length === 1) i = iguais[0];
    }
    if (i < 0 && rec) {
      // Pedido antigo pode ter chegado com processo/ato cortados: o horário de recebimento desempata.
      const porRec = vis.map(function (r, k) { return r[0].trim() === rec ? k : -1; }).filter(function (k) { return k >= 0; });
      if (porRec.length === 1) i = porRec[0];
    }
    if (i < 0) return { erro: 'Pedido não encontrado (talvez já assinado).' };
    const r = pend.getRange(i + 2, 1, 1, 9).getValues()[0];
    assin.insertRowBefore(2);
    const linha = assin.getRange(2, 1, 1, 9);
    linha.setFontWeight('normal').setBackground(null).setFontColor('#000000');
    linha.setValues([[r[0], r[1], r[2], r[3], r[4], r[5], r[6], new Date(), false]]);
    assin.getRange(2, 9).insertCheckboxes();
    pend.deleteRow(i + 2);
    return { ok: true };
  } finally {
    lock.releaseLock();
  }
}



/* =====================================================================
 * PROVIDÊNCIAS — canal da unidade: qualquer servidor pede, a um colaborador
 * ou a um setor inteiro (aba Equipe); quem assume trava a dupla execução.
 * Aba "Providências" (situação atual) + "Providências – histórico" (cada movimento).
 * Instalações antigas: rodar migrarProvidencias2026() UMA vez.
 * ===================================================================== */
const PROV_COLS = ['ID', 'Criada em', 'Pedida por', 'Para', 'Processo', 'Origem', 'Providência', 'Prazo', 'Urgente', 'Situação', 'Última observação', 'Alterado por', 'Alterado em', 'Setor destino', 'Responsável', 'Comando', 'Evento', 'Sistema', 'Apoios', 'Limite'];
const EVENTOS_COLS = ['ID', 'Nome', 'Processo', 'Data', 'Criado por', 'Criada em', 'Grande', 'Equipe', 'Pedidos', 'Situação'];
const COMANDOS_COLS = ['Comando', 'Situação', 'Incluído por', 'Em'];
const PROV_HIST_COLS = ['ID', 'Quando', 'Quem', 'Situação', 'Observação'];
/** Nome que aparece como remetente nos e-mails à equipe. */
const REMETENTE = 'Portal da Unidade';

const PROV_SIT = ['pendente', 'andamento', 'aguardando', 'cumprida', 'ajuste', 'finalizada', 'cancelada'];

function abaProv_(nome, cols) {
  const ss = planilhaMural_();
  let aba = ss.getSheetByName(nome);
  if (!aba) {
    aba = ss.insertSheet(nome);
    aba.appendRow(cols);
    aba.setFrozenRows(1);
    aba.getRange(1, 1, 1, cols.length).setFontWeight('bold');
    aba.getRange('A:B').setNumberFormat('@');
    if (nome === 'Providências') aba.getRange('H:H').setNumberFormat('@');
    if (nome === 'Providências') aba.getRange('T:T').setNumberFormat('@');
  }
  return aba;
}

/** Nome sem acento, caixa ou espaço sobrando, para comparar. */
function nomeChave_(s) {
  return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
}

/** E-mails de um nome: aba Acessos (pode haver mais de um) e, se não houver, a ficha na aba Equipe. */
function emailsDe_(nome) {
  const alvo = nomeChave_(nome);
  if (!alvo) return [];
  const buscar = function (nomeAba, colNome, colEmail) {
    const aba = planilhaMural_().getSheetByName(nomeAba);
    const n = aba ? aba.getLastRow() - 1 : 0;
    if (n < 1) return [];
    return aba.getRange(2, 1, n, Math.max(colNome, colEmail)).getDisplayValues()
      .filter(function (r) { return nomeChave_(r[colNome - 1]) === alvo && r[colEmail - 1].indexOf('@') > 0; })
      .map(function (r) { return r[colEmail - 1].trim(); });
  };
  const acessos = buscar('Acessos', 2, 1);
  return acessos.length ? acessos : buscar('Equipe', 3, 9);
}

/** No e-mail, a linha "[Para assinatura: …]" (lib/assinatura-prov.ts) vira uma frase. Na planilha ela não muda: o site a lê. */
function textoClaro_(t) {
  return String(t).replace(/\[Para assinatura: ato: ([^|\]\n]*) \| urgência: [^|\]\n]* \| caminho: ([^|\]\n]*)\]/g, function (_, ato, caminho) {
    const a = ato.trim();
    return 'Depois de pronta, encaminhar para a ' + (/confer/i.test(caminho) ? 'conferência da chefia e a ' : '') + 'assinatura do juiz' +
      (a && a !== 'a definir' ? ' (' + a + ')' : '') + '.';
  });
}

/** Texto da tarefa para o e-mail. r = linha da aba Providências. */
function tarefaTxt_(r) {
  return r[6] + (r[4] ? '\nProcesso: ' + r[4] : '') + (r[17] ? '\nSistema: ' + r[17] : '') +
    (r[7] ? '\nPrazo: ' + dataBr_(r[7]) : '') + (r[19] ? '\nMÁXIMA URGÊNCIA: até as ' + r[19].slice(11) : r[8] === 'SIM' ? '\nURGENTE' : '') + (r[2] ? '\nPedida por: ' + r[2] : '');
}

/**
 * Os avisos levam à Minha mesa, onde está tudo o que é da pessoa. O link passa por /entrar para que quem
 * ainda não fez login chegue à mesma página depois do Google. pagina: 'mesa' (padrão) ou 'providencias'.
 */
function avisarProv_(para, assunto, corpo, pagina) {
  const emails = emailsDe_(para);
  if (!emails.length) return 0;
  try {
    MailApp.sendEmail({
      to: emails.join(','),
      subject: assunto,
      body: textoClaro_(corpo) + (pagina === 'providencias' ? '\n\nPara ver e movimentar: ' : '\n\nAbra a sua Minha mesa: ') + UNI_().portal + '/entrar?para=' + (pagina || 'mesa'),
      name: REMETENTE,
    });
    return emails.length;
  } catch (err) { console.error('E-mail não enviado (' + assunto + '): ' + err); return 0; }
}

/* Máxima urgência (16/12/2026): coluna T "Limite" = "aaaa-mm-ddThh:mm", horário informado por quem pede. */
function maximaTxt_(limite) {
  const m = /[T ](\d{2}:\d{2})$/.exec(String(limite || ''));
  return m ? 'MÁXIMA URGÊNCIA, até ' + m[1] + ' – ' : '';
}
function maximaAviso_(limite) {
  const m = /[T ](\d{2}:\d{2})$/.exec(String(limite || ''));
  return m ? 'MÁXIMA URGÊNCIA: precisa estar pronta hoje até as ' + m[1] + '. Abra o portal e responda ao aviso.\n\n' : '';
}
/** Na máxima urgência, quem pediu sabe que alguém começou. r = linha da aba Providências. */
function avisarComecou_(r, por) {
  if (!String(r[19] || '').trim() || nomeChave_(por) === nomeChave_(r[2])) return;
  avisarProv_(r[2], maximaTxt_(r[19]) + (por || 'Alguém') + ' começou' + (r[4] ? ' – ' + r[4] : ''), (por || 'Alguém') + ' está cuidando da providência que você pediu com máxima urgência.\n\n' + tarefaTxt_(r), 'providencias');
}
/** Coluna T "Limite" na aba Providências, como texto. O próprio portal a cria no primeiro uso; nada a executar à mão. */
function garantirLimite_(aba) {
  if (aba.getMaxColumns() < 20) aba.insertColumnsAfter(aba.getMaxColumns(), 20 - aba.getMaxColumns());
  const c = aba.getRange(1, 20);
  if (String(c.getDisplayValue()).trim()) return;
  c.setValue('Limite').setFontWeight('bold');
  aba.getRange('T:T').setNumberFormat('@');
}
/** p.op: criar | situacao | editar | assumir | comentar | devolver */
function providencia_(p) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const aba = abaProv_('Providências', PROV_COLS);
    garantirLimite_(aba);
    const hist = abaProv_('Providências – histórico', PROV_HIST_COLS);
    const agora = agoraTxt_();
    if (p.op === 'criar') {
      if ((!p.para && !p.setor) || !p.descricao) return { erro: 'Dados incompletos.' };
      const id = Utilities.getUuid().slice(0, 8);
      aba.appendRow([id, agora, p.por || '', p.setor ? '' : p.para, p.processo || '', p.origem || '', p.descricao, p.prazo || '', p.urgente ? 'SIM' : 'NÃO', 'pendente', '', '', '', p.setor || '', '', p.comando || '', p.evento || '', p.sistema || '', String(p.apoios || ''), String(p.limite || '')]);
      // O appendRow converte o horário em data: grava de novo, como texto.
      if (p.limite) aba.getRange(aba.getLastRow(), 20).setNumberFormat('@').setValue(String(p.limite));
      if (p.evento) { equipeEventoInclui_(p.evento, p.por || ''); if (p.para) equipeEventoInclui_(p.evento, p.para); }
      hist.appendRow([id, agora, p.por || '', 'pendente', p.setor ? 'Pedido criado para o setor ' + p.setor : 'Pedido criado']);
      const assunto = (maximaTxt_(p.limite) || (p.urgente ? 'URGENTE – ' : '')) + (p.comando ? p.comando + ' – pedido por ' : 'Providência pedida por ') + (p.por || 'o juiz') + (p.processo ? ' – ' + p.processo : '');
      const corpo = maximaAviso_(p.limite) + (p.por || 'O juiz') + (p.setor ? ' pediu uma providência ao setor ' + p.setor + ' pelo portal.' : ' pediu uma providência a você pelo portal.') + '\n\n' + p.descricao +
        (p.processo ? '\nProcesso: ' + p.processo : '') +
        (p.sistema ? '\nSistema: ' + p.sistema : '') +
        (p.prazo ? '\nPrazo: ' + dataBr_(p.prazo) : '') +
        (p.origem ? '\nOrigem: ' + p.origem : '');
      const avisado = p.setor ? avisarSetor_(p.setor, assunto, corpo) : avisarProv_(p.para, assunto, corpo);
      // Apoios (um responsável + apoios): avisa cada apoio; eles veem tudo e comentam, a conclusão é do responsável.
      String(p.apoios || '').split(';').map(function (s) { return s.trim(); }).filter(String).forEach(function (nome) {
        avisarProv_(nome, assunto + ' — você é apoio', maximaAviso_(p.limite) + (p.por || 'O juiz') + ' pediu uma providência a ' + (p.para || '') + ' e colocou você como APOIO: você acompanha tudo e pode comentar no portal; a conclusão é do responsável.\n\n' + p.descricao + (p.processo ? '\nProcesso: ' + p.processo : '') + (p.sistema ? '\nSistema: ' + p.sistema : '') + (p.prazo ? '\nPrazo: ' + dataBr_(p.prazo) : ''));
      });
      return { ok: true, id: id, avisado: avisado };
    }
    if (p.op === 'atribuir' || p.op === 'apoio') {
      // Pedidos do juiz (12/12): atribuir providência de setor a um servidor
      // determinado, e vincular alguém (apoio) a uma tarefa já comunicada.
      const n = aba.getLastRow() - 1;
      const ids = n > 0 ? aba.getRange(2, 1, n, 1).getDisplayValues().map(function (r) { return r[0]; }) : [];
      const i = ids.indexOf(p.id);
      if (i < 0) return { erro: 'Providência não encontrada.' };
      const linha = i + 2;
      const alvo = String(p.alvo || '').trim();
      if (!alvo) return { erro: 'Escolha o servidor.' };
      const r = aba.getRange(linha, 1, 1, 20).getDisplayValues()[0];
      if (p.op === 'atribuir') {
        if (String(r[14] || '').trim()) return { erro: 'Já está com ' + r[14] + '. Peça a devolução ao setor antes de atribuir.' };
        aba.getRange(linha, 15).setValue(alvo);
        aba.getRange(linha, 12, 1, 2).setValues([[p.por || '', agora]]);
        hist.appendRow([p.id, agora, p.por || '', 'atribuída', alvo]);
        const avisado = avisarProv_(alvo, maximaTxt_(r[19]) + 'Providência atribuída a você' + (r[4] ? ' – ' + r[4] : ''),
          (p.por || 'O juiz') + ' atribuiu a você uma providência da fila do setor ' + (r[13] || '') + ' pelo portal.\n\n' + tarefaTxt_(r));
        return { ok: true, avisado: avisado };
      }
      const lista = String(r[18] || '').split(';').map(function (s) { return s.trim(); }).filter(String);
      if (lista.indexOf(alvo) >= 0) return { erro: alvo + ' já está como apoio.' };
      lista.push(alvo);
      aba.getRange(linha, 19).setValue(lista.join('; '));
      aba.getRange(linha, 12, 1, 2).setValues([[p.por || '', agora]]);
      hist.appendRow([p.id, agora, p.por || '', 'apoio', alvo]);
      const avisado = avisarProv_(alvo, maximaTxt_(r[19]) + 'Você entrou como apoio' + (r[4] ? ' – ' + r[4] : ''),
        (p.por || 'O juiz') + ' vinculou você como APOIO numa providência' + (r[3] ? ' de ' + r[3] : (r[13] ? ' do setor ' + r[13] : '')) +
        ': você acompanha tudo e pode comentar no portal; a conclusão segue com o responsável.\n\n' + tarefaTxt_(r));
      return { ok: true, avisado: avisado };
    }
    if (p.op === 'situacao') {
      const sit = String(p.situacao || '');
      if (PROV_SIT.indexOf(sit) < 0) return { erro: 'Situação inválida.' };
      const n = aba.getLastRow() - 1;
      const ids = n > 0 ? aba.getRange(2, 1, n, 1).getDisplayValues().map(function (r) { return r[0]; }) : [];
      const i = ids.indexOf(p.id);
      if (i < 0) return { erro: 'Providência não encontrada.' };
      const linha = i + 2;
      const sitAntes = aba.getRange(linha, 10).getDisplayValue().trim();
      aba.getRange(linha, 10).setValue(sit);
      if (p.nota) aba.getRange(linha, 11).setValue(p.nota);
      aba.getRange(linha, 12, 1, 2).setValues([[p.por || '', agora]]);
      hist.appendRow([p.id, agora, p.por || '', sit, p.nota || '']);
      if (sit === 'andamento' && sitAntes !== 'andamento') avisarComecou_(aba.getRange(linha, 1, 1, 20).getDisplayValues()[0], p.por);
      if (sit === 'ajuste') {
        // Na providência de setor, quem cumpriu está em Responsável (col. O), não em Para.
        const r = aba.getRange(linha, 1, 1, 20).getDisplayValues()[0];
        avisarProv_(r[14] || r[3], 'Providência reaberta para ajuste' + (r[4] ? ' – ' + r[4] : ''),
          (p.por || 'O juiz') + ' reabriu uma providência para ajuste.\n\nAjuste pedido: ' + (p.nota || '') + '\n\nProvidência: ' + tarefaTxt_(r));
      }
      if (sit === 'cancelada' && sitAntes !== 'cancelada') avisarCancelada_(aba.getRange(linha, 1, 1, 20).getDisplayValues()[0], p.por, p.nota);
      return { ok: true };
    }
    if (p.op === 'editar') {
      const n = aba.getLastRow() - 1;
      const ids = n > 0 ? aba.getRange(2, 1, n, 1).getDisplayValues().map(function (r) { return r[0]; }) : [];
      const i = ids.indexOf(p.id);
      if (i < 0) return { erro: 'Providência não encontrada.' };
      const linha = i + 2;
      const atual = aba.getRange(linha, 1, 1, 20).getDisplayValues()[0];
      const setorEd = atual[13].trim();
      if ((!p.para && !setorEd) || !p.descricao) return { erro: 'Dados incompletos.' };
      // Pedido a setor: corrige-se enquanto ninguém assumiu (conferido aqui, dentro da trava).
      if (setorEd && atual[14].trim()) return { erro: atual[14].trim() + ' já assumiu. Use “Responder” para complementar.' };
      const apoiosAntes = aba.getRange(linha, 19).getDisplayValue().split(';').map(nomeChave_);
      aba.getRange(linha, 4, 1, 6).setValues([[setorEd ? '' : p.para, p.processo || '', p.origem || '', p.descricao, p.prazo || '', p.urgente ? 'SIM' : 'NÃO']]);
      aba.getRange(linha, 18).setValue(p.sistema || '');
      aba.getRange(linha, 20).setNumberFormat('@').setValue(String(p.limite || ''));
      aba.getRange(linha, 19).setValue(String(p.apoios || ''));
      aba.getRange(linha, 12, 1, 2).setValues([[p.por || '', agora]]);
      hist.appendRow([p.id, agora, p.por || '', 'editada', p.nota || '']);
      const tarefa = tarefaTxt_(aba.getRange(linha, 1, 1, 20).getDisplayValues()[0]);
      if (setorEd) {
        return { ok: true, avisado: avisarSetor_(setorEd, (maximaTxt_(p.limite) || (p.urgente ? 'URGENTE – ' : '')) + 'Providência alterada' + (p.processo ? ' – ' + p.processo : ''),
          maximaAviso_(p.limite) + (p.por || 'O juiz') + ' alterou um pedido feito ao setor ' + setorEd + ', ainda sem responsável (' + (p.nota || '') + ').\n\n' + tarefa) };
      }
      const novoDono = Boolean(p.anterior && p.anterior !== p.para);
      const corpo = maximaAviso_(p.limite) + (novoDono
        ? (p.por || 'O juiz') + ' passou a você uma providência que estava com ' + p.anterior + '.'
        : 'Uma providência do portal foi alterada (' + (p.nota || '') + ').') + '\n\n' + tarefa;
      const avisado = avisarProv_(p.para, (maximaTxt_(p.limite) || (p.urgente ? 'URGENTE – ' : '')) + (novoDono ? 'Providência transferida a você' : 'Providência alterada') + (p.processo ? ' – ' + p.processo : ''), corpo);
      // Só os apoios incluídos agora; quem já era apoio foi avisado antes. Na máxima urgência nova (ou com outro horário), todos.
      const maximaNova = Boolean(p.limite) && String(p.limite) !== String(atual[19] || '').trim().replace(' ', 'T');
      String(p.apoios || '').split(';').map(function (s) { return s.trim(); }).filter(String).forEach(function (nome) {
        const jaEra = apoiosAntes.indexOf(nomeChave_(nome)) >= 0;
        if (jaEra && !maximaNova) return;
        avisarProv_(nome, maximaTxt_(p.limite) + (jaEra ? 'Você é apoio' : 'Você entrou como apoio') + (p.processo ? ' – ' + p.processo : ''),
          maximaAviso_(p.limite) + (jaEra ? 'Você está como APOIO numa providência de ' : (p.por || 'O juiz') + ' vinculou você como APOIO numa providência de ') + p.para + ': você acompanha tudo e pode comentar no portal; a conclusão segue com o responsável.\n\n' + tarefa);
      });
      if (novoDono) {
        avisarProv_(p.anterior, 'Providência transferida' + (p.processo ? ' – ' + p.processo : ''),
          'Uma providência que estava com você foi transferida para ' + p.para + '. Não é mais preciso cumpri-la.\n\n' + p.descricao);
      }
      return { ok: true, avisado: avisado };
    }
    if (p.op === 'assumir' || p.op === 'comentar' || p.op === 'devolver' || p.op === 'naoposso') {
      const n = aba.getLastRow() - 1;
      const ids = n > 0 ? aba.getRange(2, 1, n, 1).getDisplayValues().map(function (r) { return r[0]; }) : [];
      const i = ids.indexOf(p.id);
      if (i < 0) return { erro: 'Providência não encontrada.' };
      const linha = i + 2;
      const r = aba.getRange(linha, 1, 1, PROV_COLS.length).getDisplayValues()[0];
      if (p.op === 'assumir') {
        if (r[14] && r[14] !== (p.por || '')) return { erro: 'Já assumida por ' + r[14] + '.' };
        aba.getRange(linha, 15).setValue(p.por || '');
        aba.getRange(linha, 10).setValue('andamento');
        aba.getRange(linha, 12, 1, 2).setValues([[p.por || '', agora]]);
        hist.appendRow([p.id, agora, p.por || '', 'assumida', p.nota || '']);
        const r = aba.getRange(linha, 1, 1, 20).getDisplayValues()[0];
        if (r[16].trim()) equipeEventoInclui_(r[16].trim(), p.por || '');
        if (!resp) avisarComecou_(r, p.por);
        // Passou a estar vinculada a ele: recebe a tarefa por e-mail. Clique repetido não repete o aviso.
        const avisado = resp ? undefined : avisarProv_(p.por, (maximaTxt_(r[19]) || (r[8] === 'SIM' ? 'URGENTE – ' : '')) + 'Providência com você' + (r[4] ? ' – ' + r[4] : ''),
          'Você assumiu esta providência do setor ' + (r[13] || '') + ' no portal.\n\n' + tarefaTxt_(r));
        return { ok: true, avisado: avisado };
      }
      if (p.op === 'naoposso') {
        // Máxima urgência: quem recebeu não consegue agora; quem pediu é avisado na hora para passar a outra pessoa.
        if (!p.nota) return { erro: 'Diga o motivo.' };
        const txt = 'Não consigo agora: ' + p.nota;
        aba.getRange(linha, 11).setValue(txt);
        aba.getRange(linha, 12, 1, 2).setValues([[p.por || '', agora]]);
        hist.appendRow([p.id, agora, p.por || '', 'comentário', txt]);
        const r = aba.getRange(linha, 1, 1, 20).getDisplayValues()[0];
        const avisado = avisarProv_(r[2], maximaTxt_(r[19]) + (p.por || 'Um servidor') + ' não consegue agora' + (r[4] ? ' – ' + r[4] : ''),
          (p.por || 'Um servidor') + ' avisou que não consegue fazer agora esta providência.\n\nMotivo: ' + p.nota + '\n\nEla continua aberta. Se precisar, passe a outra pessoa (Editar) ou fale com a chefia.\n\n' + tarefaTxt_(r), 'providencias');
        return { ok: true, avisado: avisado };
      }
      if (p.op === 'comentar') {
        if (!p.nota) return { erro: 'Escreva a mensagem.' };
        aba.getRange(linha, 11).setValue(p.nota);
        aba.getRange(linha, 12, 1, 2).setValues([[p.por || '', agora]]);
        hist.appendRow([p.id, agora, p.por || '', 'comentário', p.nota]);
        return { ok: true };
      }
      if (!r[13]) return { erro: 'Esta providência não é de setor.' };
      aba.getRange(linha, 15).setValue('');
      aba.getRange(linha, 10).setValue('pendente');
      aba.getRange(linha, 12, 1, 2).setValues([[p.por || '', agora]]);
      hist.appendRow([p.id, agora, p.por || '', 'devolvida', p.nota || '']);
      avisarSetor_(r[13], 'Providência devolvida ao setor ' + r[13] + (r[4] ? ' – ' + r[4] : ''),
        (p.por || 'Alguém') + ' devolveu ao setor uma providência que havia assumido' + (p.nota ? ' (' + p.nota + ')' : '') + '.\n\nProvidência: ' + r[6]);
      return { ok: true };
    }
    return { erro: 'Operação inválida.' };
  } finally {
    lock.releaseLock();
  }
}

/** Cancelamento: avisa quem estava com a providência (ou o setor, se ninguém assumiu) e os apoios; quem cancelou não recebe. */
function avisarCancelada_(r, por, nota) {
  const assunto = 'Providência cancelada' + (r[4] ? ' – ' + r[4] : '');
  const corpo = (por || 'O juiz') + ' cancelou esta providência. Não é mais preciso cumpri-la.' + (nota ? '\n\nMotivo: ' + nota : '') +
    '\n\n' + r[6] + (r[4] ? '\nProcesso: ' + r[4] : '') + (r[17] ? '\nSistema: ' + r[17] : '');
  const jaFoi = [nomeChave_(por)];
  const dono = String(r[14] || r[3]).trim();
  if (!dono && r[13]) avisarSetor_(r[13], assunto, corpo, true);
  [dono].concat(String(r[18] || '').split(';')).forEach(function (nome) {
    const k = nomeChave_(nome);
    if (!k || jaFoi.indexOf(k) >= 0) return;
    jaFoi.push(k);
    avisarProv_(nome, assunto, corpo);
  });
}

/** E-mails dos servidores de um setor (aba Equipe; casa "Setor" ou "Setor/Subsetor"). */
function emailsDoSetor_(setor) {
  const aba = planilhaMural_().getSheetByName('Equipe');
  if (!aba) return [];
  const n = aba.getLastRow() - 1;
  if (n < 1) return [];
  const alvo = String(setor).trim().toLowerCase();
  const out = [];
  aba.getRange(2, 1, n, 9).getDisplayValues().forEach(function (r) {
    const s = r[0].trim().toLowerCase();
    const ss = (r[0].trim() + '/' + r[1].trim()).toLowerCase();
    const email = r[8].trim();
    if ((s === alvo || ss === alvo) && email.indexOf('@') > 0 && out.indexOf(email) < 0) out.push(email);
  });
  return out;
}

/** encerrada: o aviso não pede que alguém assuma. */
function avisarSetor_(setor, assunto, corpo, encerrada) {
  const emails = emailsDoSetor_(setor);
  if (!emails.length) return 0;
  try {
    MailApp.sendEmail({
      to: emails.join(','),
      subject: assunto,
      body: textoClaro_(corpo) + (encerrada ? '\n\nAbra a sua Minha mesa: ' : '\n\nPara assumir, abra a sua Minha mesa: ') + UNI_().portal + '/entrar?para=mesa',
      name: REMETENTE,
    });
    return emails.length;
  } catch (err) { console.error('E-mail não enviado (' + assunto + '): ' + err); return 0; }
}

/** Instalações feitas ANTES das Providências 2.0: rode UMA vez para acrescentar as colunas novas. */
function migrarProvidencias2026() {
  const aba = abaProv_('Providências', PROV_COLS);
  const cab = aba.getRange(1, 1, 1, aba.getLastColumn()).getDisplayValues()[0];
  if (cab.indexOf('Setor destino') < 0) {
    aba.getRange(1, cab.length + 1, 1, 2).setValues([['Setor destino', 'Responsável']]).setFontWeight('bold');
    Logger.log('Colunas "Setor destino" e "Responsável" acrescentadas.');
  } else {
    Logger.log('Nada a fazer: as colunas já existem.');
  }
}





/** Histórico permanente dos despachos com advogados (aba "Despachos marcados"; serve à Produtividade). */
function abaDespachosMarcados_() {
  const ss = planilhaMural_();
  let aba = ss.getSheetByName('Despachos marcados');
  if (!aba) {
    aba = ss.insertSheet('Despachos marcados');
    aba.appendRow(['Marcado em', 'Dia do despacho', 'Advogado(a)', 'OAB', 'E-mail', 'Modalidade', 'Processo', 'Origem']);
    aba.setFrozenRows(1);
    aba.getRange('A:B').setNumberFormat('@');
  }
  return aba;
}

/** Uma só vez: puxa para o histórico os despachos que já estavam na agenda (passado e futuros marcados). */
function migrarDespachosMarcados() {
  const aba = abaDespachosMarcados_();
  const existentes = {};
  const n = aba.getLastRow() - 1;
  if (n > 0) aba.getRange(2, 2, n, 1).getDisplayValues().forEach(function (r) { existentes[r[0]] = true; });
  const evs = calDespachos_().getEvents(new Date(2026, 9, 1), new Date(Date.now() + 90 * 86400000));
  let novos = 0;
  evs.forEach(function (ev) {
    const dia = Utilities.formatDate(ev.getStartTime(), DESP.TZ, 'dd/MM/yyyy HH:mm');
    if (existentes[dia]) return;
    const t = ev.getTitle();
    const m = t.match(/^Despacho( presencial)? – (.*) \(OAB (.*)\)$/) || [];
    aba.appendRow([dia, dia, m[2] || t, m[3] || '', ev.getTag('email') || '', m[1] ? 'presencial' : 'videoconferência', ev.getTag('processo') || '', 'agenda (migração)']);
    existentes[dia] = true;
    novos++;
  });
  Logger.log('Despachos levados ao histórico: ' + novos);
}

/* ---------------- DESPACHOS: listar e cancelar (portal) ---------------- */
function listaDespachos_(p) {
  const email = String(p.email || '').trim().toLowerCase();
  // p.dias: também os já realizados nesse número de dias (Pedidos da advocacia, para converter em prioridade).
  const atras = Math.min(30, Number(p.dias) || 0) * 86400000 || 3600000;
  const evs = calDespachos_().getEvents(new Date(Date.now() - atras), new Date(Date.now() + 60 * 86400000));
  return {
    despachos: evs
      .filter(function (e) { return !email || (e.getTag('email') || '') === email; })
      .map(function (e) {
        return {
          id: e.getId(), titulo: e.getTitle(), inicio: e.getStartTime().toISOString(), fim: e.getEndTime().toISOString(),
          email: e.getTag('email') || '', processo: e.getTag('processo') || '', descricao: e.getDescription() || '',
        };
      }),
  };
}

/** p.id; p.email (quando é o próprio advogado); p.por; p.motivo. */
function cancelarDespacho_(p) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const ev = calDespachos_().getEventById(String(p.id || ''));
    if (!ev) return { erro: 'Despacho não encontrado (talvez já cancelado).' };
    const dono = ev.getTag('email') || '';
    const email = String(p.email || '').trim().toLowerCase();
    if (email && dono !== email) return { erro: 'Este despacho não é seu.' };
    const quando = Utilities.formatDate(ev.getStartTime(), DESP.TZ, "dd/MM/yyyy 'às' HH:mm");
    const titulo = ev.getTitle();
    const iniEv = ev.getStartTime();
    const fimEv = ev.getEndTime();
    ev.deleteEvent();
    // remove também o espelho na agenda do gabinete, se existir
    try {
      const gab = CalendarApp.getCalendarById(agendaGabinete_());
      if (gab) gab.getEvents(iniEv, fimEv).forEach(function (e2) {
        if (e2.getTag('espelhoDespacho') === '1' && (e2.getTag('email') || '') === dono) e2.deleteEvent();
      });
    } catch (err) { console.log('Espelho no gabinete não removido: ' + err); }
    const ss = planilhaMural_();
    let aba = ss.getSheetByName('Despachos cancelados');
    if (!aba) {
      aba = ss.insertSheet('Despachos cancelados');
      aba.appendRow(['Cancelado em', 'Despacho', 'Data marcada', 'E-mail do advogado', 'Cancelado por', 'Motivo']);
      aba.setFrozenRows(1);
    }
    aba.appendRow([agoraTxt_(), titulo, quando, dono, p.por || (email ? 'o próprio advogado' : ''), p.motivo || '']);
    if (!email && dono) {
      try {
        MailApp.sendEmail({
          to: dono,
          subject: 'Despacho cancelado – ' + UNI_().nomeCurto + '',
          body: 'O despacho marcado para ' + quando + ' (' + titulo + ') foi cancelado pelo Juízo.' +
            (p.motivo ? '\n\nMotivo: ' + p.motivo : '') +
            '\n\nSe ainda precisar, agende outro horário pelo portal: ' + UNI_().portal + '/oab',
          name: UNI_().nomeCurto,
        });
      } catch (err) { /* sem e-mail, o cancelamento vale do mesmo jeito */ }
    }
    try { copiarPauta(); } catch (err) { /* a cópia de 15 em 15 min resolve */ }
    return { ok: true, quando: quando };
  } finally {
    lock.releaseLock();
  }
}

/* ---------------- REAÇÕES AOS AVISOS ---------------- */
/** Liga/desliga a reação (p.aviso, p.emoji, p.nome, p.email). Avisos antigos sem ID ganham um agora. */
function reagir_(p) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const ss = planilhaMural_();
    let id = String(p.aviso || '');
    const m = id.match(/^linha-(\d+)$/);
    if (m) {
      const av = ss.getSheetByName('Avisos');
      const cel = av.getRange(Number(m[1]), 9);
      if (!cel.getValue()) cel.setValue(Utilities.getUuid().slice(0, 8));
      id = String(cel.getValue());
    }
    if (!id || ['coracao', 'aplausos', 'joia', 'surpresa'].indexOf(p.emoji) < 0) return { erro: 'Reação inválida.' };
    let aba = ss.getSheetByName('Reações avisos');
    if (!aba) {
      aba = ss.insertSheet('Reações avisos');
      aba.appendRow(['Aviso (ID)', 'Reação', 'Nome', 'E-mail', 'Quando']);
      aba.setFrozenRows(1);
      aba.getRange('A:A').setNumberFormat('@');
    }
    const email = String(p.email || '').toLowerCase();
    const n = aba.getLastRow() - 1;
    const d = n > 0 ? aba.getRange(2, 1, n, 4).getDisplayValues() : [];
    const i = d.findIndex(function (r) { return r[0] === id && r[1] === p.emoji && r[3].toLowerCase() === email; });
    if (i >= 0) aba.deleteRow(i + 2);
    else aba.appendRow([id, p.emoji, p.nome || '', email, agoraTxt_()]);
    return { ok: true, id: id };
  } finally {
    lock.releaseLock();
  }
}

/* ====================== Preparo de audiências ====================== */
const PREP_COLS = ['ID', 'Data', 'Audiência', 'Processo', 'Responsável', 'E-mail do responsável', 'Situação', 'Itens', 'Participantes', 'Observações', 'Atualizado em', 'Atualizado por'];

function abaPreparo_() {
  const ss = planilhaMural_();
  let aba = ss.getSheetByName('Preparo audiências');
  if (!aba) {
    aba = ss.insertSheet('Preparo audiências');
    aba.appendRow(PREP_COLS);
    aba.setFrozenRows(1);
    aba.getRange(1, 1, 1, PREP_COLS.length).setFontWeight('bold');
    aba.getRange('A:B').setNumberFormat('@');
  }
  return aba;
}

function histPreparo_(id, por, acao) {
  const ss = planilhaMural_();
  let h = ss.getSheetByName('Preparo – histórico');
  if (!h) {
    h = ss.insertSheet('Preparo – histórico');
    h.appendRow(['ID', 'Quando', 'Por', 'O que mudou']);
    h.setFrozenRows(1);
    h.getRange('A:A').setNumberFormat('@');
  }
  h.appendRow([id, agoraTxt_(), por, acao]);
}

/** p.op: assumir | liberar | salvar */
function preparo_(p) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const aba = abaPreparo_();
    const id = String(p.id || '');
    if (!id) return { erro: 'Audiência não identificada.' };
    const n = aba.getLastRow() - 1;
    const ids = n > 0 ? aba.getRange(2, 1, n, 1).getDisplayValues().map(function (r) { return r[0]; }) : [];
    let linha = ids.indexOf(id) + 2;
    if (linha < 2) {
      aba.appendRow([id, p.data || '', p.titulo || '', p.processo || '', '', '', 'pendente', '{}', '[]', '', '', '']);
      linha = aba.getLastRow();
    }
    const r = aba.getRange(linha, 1, 1, PREP_COLS.length).getValues()[0];
    if (p.op === 'assumir') {
      if (r[4] && r[4] !== p.por && !p.forcar) return { erro: 'Esta conferência já está com ' + r[4] + '.' };
      r[4] = p.por; r[5] = p.email || '';
      if (r[6] === 'pendente') r[6] = 'conferencia';
      histPreparo_(id, p.por, 'Assumiu a conferência');
    } else if (p.op === 'liberar') {
      histPreparo_(id, p.por, 'Deixou a conferência (era de ' + (r[4] || 'ninguém') + ')');
      r[4] = ''; r[5] = '';
    } else if (p.op === 'atribuir') {
      // Só o juiz, pelo site: o servidor escolhido passa a responsável e recebe aviso.
      if (r[4]) return { erro: 'Esta conferência já está com ' + r[4] + '.' };
      if (!p.alvo) return { erro: 'Escolha o servidor.' };
      const emailsAlvo = emailsDe_(p.alvo);
      r[4] = p.alvo; r[5] = emailsAlvo[0] || '';
      if (r[6] === 'pendente') r[6] = 'conferencia';
      histPreparo_(id, p.por, 'Atribuída a ' + p.alvo + ' pelo juiz');
      if (emailsAlvo.length) {
        try {
          MailApp.sendEmail({
            to: emailsAlvo.join(','),
            subject: 'Conferência de audiência atribuída a você' + (r[3] ? ' – ' + r[3] : ''),
            body: (p.por || 'O juiz') + ' atribuiu a você a conferência da audiência "' + (r[2] || '') + '"' + (r[1] ? ' de ' + r[1] : '') +
              '.\n\nPara conferir: ' + UNI_().portal + '/pauta/preparo',
            name: REMETENTE,
          });
        } catch (err) { /* sem e-mail não trava a gravação */ }
      }
    } else if (p.op === 'salvar') {
      const antes = r[6];
      r[6] = p.situacao || r[6];
      r[7] = JSON.stringify(p.itens || {});
      r[8] = JSON.stringify(p.participantes || []);
      r[9] = p.obs || '';
      if (!r[4]) { r[4] = p.por; r[5] = p.email || ''; }
      const sit = { pendente: 'Pendente', conferencia: 'Em conferência', pronta: 'Pronta', risco: 'Risco de redesignação' };
      histPreparo_(id, p.por, antes !== r[6] ? 'Situação: ' + (sit[r[6]] || r[6]) + (p.obs ? ' · ' + p.obs : '') : 'Checklist atualizado');
    } else {
      return { erro: 'Operação inválida.' };
    }
    if (p.data) r[1] = p.data;
    if (p.titulo) r[2] = p.titulo;
    if (p.processo) r[3] = p.processo;
    r[10] = agoraTxt_(); r[11] = p.por;
    aba.getRange(linha, 1, 1, PREP_COLS.length).setValues([r]);
    return { ok: true };
  } finally {
    lock.releaseLock();
  }
}

/** Todo dia de manhã: avisa a chefia das audiências dos próximos 7 dias que não estão prontas. */
function alertaPreparo() {
  const ss = planilhaMural_();
  const pauta = ss.getSheetByName('Pauta');
  if (!pauta || pauta.getLastRow() < 2) return;
  const agora = new Date();
  const limite = new Date(agora.getTime() + 7 * 86400000);
  const prep = {};
  const ap = ss.getSheetByName('Preparo audiências');
  if (ap && ap.getLastRow() > 1) {
    ap.getRange(2, 1, ap.getLastRow() - 1, 7).getDisplayValues().forEach(function (r) { prep[r[0]] = { resp: r[4], sit: r[6] }; });
  }
  const linhas = [];
  pauta.getRange(2, 1, pauta.getLastRow() - 1, 5).getDisplayValues().forEach(function (r) {
    if (!r[0] || /^sim$/i.test(r[2])) return;
    const ini = new Date(r[0]);
    if (isNaN(ini) || ini < agora || ini > limite) return;
    const t = r[3].normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    if (/^despacho/.test(t) || /reuni|encontro|palestra|visita|curso|sessao|turma recursal|compromisso externo/.test(t)) return;
    if (!/crim|anpp|custodia|juri|penal|infrac|viol|civ|famil|concilia|cejusc|inventario|alimentos|audien|aij|oitiva|instrucao|justificacao/.test(t)) return;
    const id = (r[4] || '') + r[0];
    const p = prep[id] || { resp: '', sit: 'pendente' };
    if (p.sit === 'pronta') return;
    const sit = { pendente: 'sem conferência', conferencia: 'em conferência', risco: 'RISCO DE REDESIGNAÇÃO' }[p.sit] || p.sit;
    linhas.push('• ' + Utilities.formatDate(ini, DESP.TZ, 'dd/MM HH:mm') + ' – ' + r[3] + ' – ' + sit + (p.resp ? ' (' + p.resp + ')' : ' (sem responsável)'));
  });
  if (!linhas.length) return;
  const acessos = ss.getSheetByName('Acessos');
  const dest = acessos.getRange(2, 1, acessos.getLastRow() - 1, 3).getDisplayValues()
    .filter(function (r) { return r[0].indexOf('@') > 0 && /chefe/i.test(r[2]); })
    .map(function (r) { return r[0].trim(); });
  if (!dest.length) return;
  MailApp.sendEmail({
    to: dest.join(','),
    subject: 'Audiências dos próximos 7 dias que ainda não estão prontas (' + linhas.length + ')',
    body: 'Estas audiências ainda não foram marcadas como prontas no portal:\n\n' + linhas.join('\n') +
      '\n\nPara conferir: ' + UNI_().portal + '/pauta/preparo',
    name: REMETENTE,
  });
}

function instalarAlertaPreparo() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'alertaPreparo') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('alertaPreparo').timeBased().everyDays(1).atHour(7).inTimezone(DESP.TZ).create();
}

/* ====================== Fotos da comarca ====================== */
const FOTO_COLS = ['ID', 'Enviada em', 'Enviada por', 'E-mail', 'Legenda', 'Arquivo', 'Situação', 'Decidido por', 'Decidido em'];

function pastaFotos_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('PASTA_FOTOS');
  if (id) { try { return DriveApp.getFolderById(id); } catch (err) { /* pasta apagada: cria outra */ } }
  const p = DriveApp.createFolder('Fotos da Comarca');
  props.setProperty('PASTA_FOTOS', p.getId());
  return p;
}

function abaFotos_() {
  const ss = planilhaMural_();
  let aba = ss.getSheetByName('Fotos');
  if (!aba) {
    aba = ss.insertSheet('Fotos');
    aba.appendRow(FOTO_COLS);
    aba.setFrozenRows(1);
    aba.getRange(1, 1, 1, FOTO_COLS.length).setFontWeight('bold');
    aba.getRange('A:A').setNumberFormat('@');
  }
  return aba;
}

/** p.op: enviar | aprovar | recusar | remover */
function foto_(p) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const aba = abaFotos_();
    if (p.op === 'enviar') {
      if (!p.base64) return { erro: 'Foto não recebida.' };
      const bytes = Utilities.base64Decode(p.base64);
      if (bytes.length > 3 * 1024 * 1024) return { erro: 'Foto grande demais.' };
      const id = Utilities.getUuid().slice(0, 8);
      const blob = Utilities.newBlob(bytes, p.tipo || 'image/jpeg', 'foto-' + id + '.jpg');
      const arq = pastaFotos_().createFile(blob);
      arq.setDescription((p.legenda || '') + ' — enviada por ' + (p.por || ''));
      arq.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
      const sit = p.publicar ? 'publicada' : 'pendente';
      aba.appendRow([id, agoraTxt_(), p.por || '', p.email || '', p.legenda || '', arq.getId(), sit, p.publicar ? p.por : '', p.publicar ? agoraTxt_() : '']);
      if (!p.publicar) {
        try {
          MailApp.sendEmail({
            to: Session.getEffectiveUser().getEmail(),
            subject: 'Foto nova para o quadro do portal',
            body: (p.por || 'Alguém da equipe') + ' enviou uma foto' + (p.legenda ? ' ("' + p.legenda + '")' : '') +
              '.\n\nPara aprovar: ' + UNI_().portal + '/magistrado#fotos',
            name: REMETENTE,
          });
        } catch (err) { /* segue sem e-mail */ }
      }
      return { ok: true, id: id, situacao: sit };
    }
    const n = aba.getLastRow() - 1;
    const ids = n > 0 ? aba.getRange(2, 1, n, 1).getDisplayValues().map(function (r) { return r[0]; }) : [];
    const i = ids.indexOf(String(p.id || ''));
    if (i < 0) return { erro: 'Foto não encontrada.' };
    const linha = i + 2;
    const sit = { aprovar: 'publicada', recusar: 'recusada', remover: 'removida' }[p.op];
    if (!sit) return { erro: 'Operação inválida.' };
    aba.getRange(linha, 7, 1, 3).setValues([[sit, p.por || '', agoraTxt_()]]);
    if (sit !== 'publicada') {
      try { DriveApp.getFileById(aba.getRange(linha, 6).getDisplayValue()).setTrashed(true); } catch (err) { /* já apagada */ }
    }
    return { ok: true };
  } finally {
    lock.releaseLock();
  }
}

/** Rode uma vez no editor para autorizar o acesso ao Drive e criar a pasta. */
function autorizarFotos() {
  Logger.log('RESULTADO>>' + pastaFotos_().getUrl() + '<<FIM');
}

/** Fotos colocadas direto na pasta do Drive (sem passar pelo portal) também entram no quadro. */
function fotosPasta_() {
  const out = [];
  const it = pastaFotos_().getFiles();
  while (it.hasNext() && out.length < 200) {
    const f = it.next();
    if (!/^image\//.test(f.getMimeType())) continue;
    try {
      if (f.getSharingAccess() !== DriveApp.Access.ANYONE_WITH_LINK) f.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    } catch (err) { /* sem permissão para compartilhar */ }
    out.push({ id: f.getId(), nome: f.getName().replace(/\.[^.]+$/, ''), desc: f.getDescription() || '', em: Utilities.formatDate(f.getDateCreated(), DESP.TZ, 'dd/MM/yyyy HH:mm') });
  }
  return { fotos: out };
}





/* Cria a aba "Advogados": só estes e-mails indicam prioridades */
function criarAbaAdvogados() {
  const ss = planilhaMural_();
  let aba = ss.getSheetByName('Advogados');
  const criada = !aba;
  if (!aba) {
    aba = ss.insertSheet('Advogados');
    aba.getRange(1, 1, 1, 4).setValues([['E-mail (conta Google)', 'Nome', 'OAB', 'Incluído em']]).setFontWeight('bold');
    aba.setFrozenRows(1);
    aba.setColumnWidth(1, 300); aba.setColumnWidth(2, 260); aba.setColumnWidth(3, 120); aba.setColumnWidth(4, 120);
  }
  Logger.log('RESULTADO>>' + JSON.stringify({ criada: criada, linhas: aba.getLastRow() - 1, url: ss.getUrl() + '#gid=' + aba.getSheetId() }) + '<<FIM');
}



/* ------------------------ dias sem despacho presencial ------------------------ */

function abaSemPresencial_() {
  const ss = planilhaMural_();
  let aba = ss.getSheetByName('Sem presencial');
  if (!aba) {
    aba = ss.insertSheet('Sem presencial');
    aba.getRange(1, 1, 1, 5).setValues([['Data (aaaa-mm-dd)', 'Motivo', 'Incluído por', 'Em', 'Alcance']]).setFontWeight('bold');
    aba.setFrozenRows(1);
    aba.getRange('A:A').setNumberFormat('@');
  }
  // v31: coluna E "Alcance" ('só vídeo' ou 'nada'); garante o cabeçalho nas planilhas antigas.
  if (String(aba.getRange(1, 5).getDisplayValue() || '') === '') aba.getRange(1, 5).setValue('Alcance').setFontWeight('bold');
  return aba;
}

function restricoesDespacho_() {
  const aba = abaSemPresencial_();
  if (aba.getLastRow() < 2) return [];
  return aba.getRange(2, 1, aba.getLastRow() - 1, 5).getDisplayValues()
    .map(function (r) { return { data: String(r[0]).trim(), nada: /nada|nenhum|sem atendimento/i.test(String(r[4] || '')) }; })
    .filter(function (x) { return /^\d{4}-\d{2}-\d{2}$/.test(x.data); });
}

/** Datas (aaaa-mm-dd) em que o despacho é só por videoconferência. */
function diasSemPresencial_() {
  return restricoesDespacho_().filter(function (x) { return !x.nada; }).map(function (x) { return x.data; });
}

/** Datas (aaaa-mm-dd) sem atendimento nenhum (nem videoconferência): somem dos horários livres,
 *  então para a advocacia o dia simplesmente não aparece — sem mensagem de indisponibilidade. */
function diasSemAtendimento_() {
  return restricoesDespacho_().filter(function (x) { return x.nada; }).map(function (x) { return x.data; });
}

/** op: incluir | remover. Com p.ate (aaaa-mm-dd), inclui todos os dias úteis do período. */
function semPresencial_(p) {
  const data = String(p.data || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) return { erro: 'Data inválida.' };
  const ate = String(p.ate || '').trim();
  if (p.op !== 'remover' && /^\d{4}-\d{2}-\d{2}$/.test(ate) && ate > data) {
    const d0 = new Date(data + 'T12:00:00Z'), d1 = new Date(ate + 'T12:00:00Z');
    let n = 0;
    for (let d = d0; d <= d1 && n < 120; d = new Date(d.getTime() + 86400000), n++) {
      const dow = d.getUTCDay();
      if (dow === 0 || dow === 6) continue;
      semPresencial_({ op: 'incluir', data: d.toISOString().slice(0, 10), motivo: p.motivo, por: p.por, alcance: p.alcance });
    }
    return { ok: true };
  }
  const aba = abaSemPresencial_();
  const n = Math.max(aba.getLastRow() - 1, 0);
  const vals = n ? aba.getRange(2, 1, n, 1).getDisplayValues() : [];
  const idx = vals.findIndex(function (r) { return String(r[0]).trim() === data; });
  if (p.op === 'remover') {
    if (idx >= 0) aba.deleteRow(idx + 2);
    return { ok: true };
  }
  const alcance = p.alcance === 'nada' ? 'nada' : 'só vídeo';
  if (idx >= 0) {
    aba.getRange(idx + 2, 2).setValue(String(p.motivo || ''));
    aba.getRange(idx + 2, 5).setValue(alcance);
    return { ok: true };
  }
  aba.appendRow([data, String(p.motivo || ''), String(p.por || ''), Utilities.formatDate(new Date(), DESP.TZ, 'dd/MM/yyyy HH:mm'), alcance]);
  return { ok: true };
}


/** Cadastro de usuários do portal (aba Acessos: A e-mail, B nome, C setor/cargo). */
function acesso_(p) {
  const email = String(p.email || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { erro: 'E-mail inválido.' };
  const op = String(p.op || 'incluir');
  const nome = String(p.nome || '').trim();
  const cargo = String(p.cargo || '').trim();
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const aba = planilhaMural_().getSheetByName('Acessos');
    if (!aba) return { erro: 'Aba Acessos não encontrada.' };
    const n = aba.getLastRow() - 1;
    const emails = n > 0 ? aba.getRange(2, 1, n, 1).getDisplayValues().map(function (r) { return r[0].trim().toLowerCase(); }) : [];
    const idx = emails.indexOf(email);
    if (op === 'remover') {
      if (idx < 0) return { erro: 'Usuário não encontrado.' };
      aba.deleteRow(idx + 2);
      return { ok: true };
    }
    if (!nome) return { erro: 'Informe o nome.' };
    if (op === 'editar') {
      if (idx < 0) return { erro: 'Usuário não encontrado.' };
      aba.getRange(idx + 2, 2, 1, 2).setValues([[nome, cargo]]);
      return { ok: true };
    }
    if (idx >= 0) return { erro: 'Este e-mail já tem acesso.' };
    aba.appendRow([email, nome, cargo]);
    return { ok: true };
  } finally {
    lock.releaseLock();
  }
}



/* ------------------------------------------------------------------
 * Conferência da Chefe de Secretaria antes da assinatura do juiz.
 * Aba "Conferência": A id, B recebido, C urgência, D sistema, E sistema (outro),
 * F processo, G ato, H ato (outro), I nome, J observação, K e-mail do servidor,
 * L situação (aguardando, conferido, devolvido), M por, N em, O motivo.
 * ------------------------------------------------------------------ */

function abaConferencia_() {
  const ss = planilhaMural_();
  let aba = ss.getSheetByName('Conferência');
  if (!aba) {
    aba = ss.insertSheet('Conferência');
    aba.appendRow(['ID', 'Recebido', 'Urgência', 'Sistema', 'Sistema (outro)', 'Processo', 'Ato', 'Ato (outro)', 'Servidor', 'Observação', 'E-mail', 'Situação', 'Por', 'Em', 'Motivo']);
    aba.setFrozenRows(1);
    aba.getRange(1, 1, 1, 15).setFontWeight('bold');
    aba.getRange('A:B').setNumberFormat('@');
    aba.getRange('F:F').setNumberFormat('@');
    aba.getRange('N:N').setNumberFormat('@');
  }
  return aba;
}

/** E-mails de quem confere: cargo Chefe de Secretaria na aba Acessos. */
function emailsChefia_() {
  const aba = planilhaMural_().getSheetByName('Acessos');
  const n = aba.getLastRow() - 1;
  if (n < 1) return [];
  return aba.getRange(2, 1, n, 3).getDisplayValues()
    .filter(function (r) { return r[0].indexOf('@') > 0 && (/chefe de secretaria/i.test(r[2])); })
    .map(function (r) { return r[0].trim(); });
}

function conferencia_(p) {
  const tz = 'America/Sao_Paulo';
  const agora = Utilities.formatDate(new Date(), tz, 'dd/MM/yyyy HH:mm');
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const aba = abaConferencia_();
    const rotulo = function (v, outro) { return v === '__outro__' ? String(outro || '') : String(v || ''); };
    if (p.op === 'incluir') {
      if (!p.processo || !p.ato || !p.nome) return { erro: 'Pedido incompleto.' };
      const id = Utilities.getUuid().slice(0, 8);
      aba.appendRow([id, agora, String(p.urgencia || ''), String(p.sistema || ''), String(p.sistemaOutro || ''), String(p.processo), String(p.ato), String(p.atoOutro || ''), String(p.nome), String(p.obs || ''), String(p.email || ''), 'aguardando', '', '', '']);
      const para = emailsChefia_();
      if (para.length) {
        const ato = rotulo(p.ato, p.atoOutro), sis = rotulo(p.sistema, p.sistemaOutro);
        try {
          MailApp.sendEmail({
            to: para.join(','),
            subject: 'Documento para conferência: ' + ato + ' (' + p.processo + ')',
            body: p.nome + ' pediu a conferência de um documento antes da assinatura do juiz.\n\n' +
              'Ato: ' + ato + '\nSistema: ' + sis + '\nProcesso: ' + p.processo + '\nUrgência: ' + String(p.urgencia || 'Normal').replace(/^[^A-Za-zÀ-ú0-9]+/, '') +
              (p.obs ? '\nObservação: ' + p.obs : '') +
              '\n\nConfira e envie ao juiz, ou devolva com o motivo, na área da Chefia:\n' + UNI_().portal + '/chefia#conf',
            name: REMETENTE
          });
        } catch (e) { Logger.log('Aviso de conferência não enviado: ' + e); }
      }
      return { ok: true, id: id };
    }
    if (p.op === 'marcar') {
      const n = aba.getLastRow() - 1;
      if (n < 1) return { erro: 'Pedido não encontrado.' };
      const ids = aba.getRange(2, 1, n, 1).getDisplayValues().map(function (r) { return r[0].trim(); });
      const i = ids.indexOf(String(p.id || ''));
      if (i < 0) return { erro: 'Pedido não encontrado.' };
      const linha = i + 2;
      const reg = aba.getRange(linha, 1, 1, 15).getDisplayValues()[0];
      if (reg[11] && reg[11] !== 'aguardando') return { erro: 'Este pedido já foi tratado.' };
      const sit = p.situacao === 'devolvido' ? 'devolvido' : 'conferido';
      aba.getRange(linha, 12, 1, 4).setValues([[sit, String(p.por || ''), agora, String(p.motivo || '')]]);
      const email = reg[10];
      if (email && email.indexOf('@') > 0) {
        const ato = rotulo(reg[6], reg[7]);
        try {
          MailApp.sendEmail({
            to: email,
            subject: (sit === 'conferido' ? 'Conferido e enviado ao juiz: ' : 'Devolvido para correção: ') + ato + ' (' + reg[5] + ')',
            body: sit === 'conferido'
              ? 'O documento que você enviou para conferência foi conferido por ' + p.por + ' e já está na fila de assinaturas do juiz.\n\nAto: ' + ato + '\nProcesso: ' + reg[5] + '\n\n' + UNI_().portal + '/assinaturas'
              : p.por + ' devolveu o documento para correção.\n\nAto: ' + ato + '\nProcesso: ' + reg[5] + '\nO que corrigir: ' + (p.motivo || '') + '\n\nDepois de corrigir, faça um novo pedido:\n' + UNI_().portal + '/assinaturas/pedir',
            name: REMETENTE
          });
        } catch (e) { Logger.log('Aviso ao servidor não enviado: ' + e); }
      }
      return { ok: true };
    }
    return { erro: 'Operação desconhecida.' };
  } finally {
    lock.releaseLock();
  }
}

/** Uso único: cria a aba Conferência. */
function criarAbaConferencia() {
  const aba = abaConferencia_();
  Logger.log('RESULTADO>>' + aba.getName() + ' ' + aba.getLastRow() + '<<FIM');
}

/* ---------------- PARABÉNS (aniversários) ---------------- */
/** Ação "parabens". op: enviar | decidir | confirmar | aprovarTexto | modo. O portal confere quem pode cada uma. */
const PARAB_COLS = ['ID', 'Aniversário (aaaa-mm-dd)', 'Para (e-mail)', 'Para (nome)', 'De (nome)', 'De (e-mail)', 'Quando', 'Mensagem', 'Situação', 'Decidido por', 'Decidido em'];

function abaParabens_() {
  const ss = planilhaMural_();
  let aba = ss.getSheetByName('Parabéns');
  if (!aba) {
    aba = ss.insertSheet('Parabéns');
    aba.appendRow(PARAB_COLS);
    aba.setFrozenRows(1);
    aba.getRange('A:B').setNumberFormat('@');
  }
  return aba;
}

function parabensModo_() {
  const c = planilhaMural_().getSheetByName('Config');
  return String(c.getRange('B3').getValue() || '').trim() === 'aprovar' ? 'aprovar' : 'na hora';
}

function parabens_(p) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const ss = planilhaMural_();
    if (p.op === 'modo') {
      ss.getSheetByName('Config').getRange('A3:B3').setValues([['Parabéns: moderação', p.modo === 'aprovar' ? 'aprovar' : 'na hora']]);
      return { ok: true };
    }
    if (p.op === 'confirmar' || p.op === 'aprovarTexto') {
      const an = abaEquipe_(); // os aniversários vêm da ficha de cada pessoa (aba Equipe)
      const linha = Number(p.linha);
      if (!(linha >= 2) || linha > an.getLastRow()) return { erro: 'Linha inválida.' };
      if (String(an.getRange(linha, EQ.nome).getDisplayValue()).trim() !== String(p.nome || '').trim()) return { erro: 'A lista mudou. Recarregue a página.' };
      an.getRange(linha, p.op === 'confirmar' ? EQ.conf : EQ.aprov).setValue(p.valor === false ? '' : agoraTxt_() + ' · ' + String(p.por || ''));
      return { ok: true };
    }
    const aba = abaParabens_();
    const n = aba.getLastRow() - 1;
    if (p.op === 'enviar') {
      const para = String(p.para || '').toLowerCase().trim();
      const de = String(p.deEmail || '').toLowerCase().trim();
      const dia = String(p.dia || '');
      if (!para || !de || !/^\d{4}-\d{2}-\d{2}$/.test(dia)) return { erro: 'Dados incompletos.' };
      const texto = String(p.texto || '').replace(/\s+/g, ' ').trim().slice(0, 280);
      const sit = parabensModo_() === 'aprovar' ? 'pendente' : 'visivel';
      const d = n > 0 ? aba.getRange(2, 1, n, 9).getDisplayValues() : [];
      const i = d.findIndex(function (r) { return r[1] === dia && r[2].toLowerCase() === para && r[5].toLowerCase() === de; });
      if (i >= 0) {
        aba.getRange(i + 2, 7, 1, 5).setValues([[agoraTxt_(), texto, sit, '', '']]);
        return { ok: true, id: d[i][0], situacao: sit };
      }
      const id = Utilities.getUuid().slice(0, 8);
      aba.appendRow([id, dia, para, String(p.paraNome || ''), String(p.de || ''), de, agoraTxt_(), texto, sit, '', '']);
      return { ok: true, id: id, situacao: sit };
    }
    if (p.op === 'decidir') {
      const sit = ['visivel', 'vetada'].indexOf(p.situacao) >= 0 ? p.situacao : '';
      if (!sit) return { erro: 'Situação inválida.' };
      const ids = n > 0 ? aba.getRange(2, 1, n, 1).getDisplayValues() : [];
      const i = ids.findIndex(function (r) { return r[0] === String(p.id); });
      if (i < 0) return { erro: 'Mensagem não encontrada.' };
      aba.getRange(i + 2, 9, 1, 3).setValues([[sit, String(p.por || ''), agoraTxt_()]]);
      return { ok: true };
    }
    return { erro: 'Operação desconhecida.' };
  } finally {
    lock.releaseLock();
  }
}

/* ---------------- PESSOAS (ficha da aba Equipe) e ADVOGADOS ---------------- */
/** Aba Equipe = ficha de cada pessoa. A aba Acessos (login) é mantida em sincronia pela coluna "Perfil de acesso". */
const EQUIPE_COLS = ['Setor', 'Subsetor', 'Nome', 'Cargo', 'Vínculo', 'Coordena', 'Atribuições', 'Ramal', 'E-mail', 'WhatsApp', 'Foto', 'Ordem',
  'Apelido', 'Dia', 'Mês', 'Na ausência', 'Perfil de acesso', 'Não exibir aniversário', 'Confirmado em', 'Mensagem personalizada', 'Mensagem aprovada em', 'ID', 'Observação'];
const EQ = { nome: 3, email: 9, perfil: 17, naoExibir: 18, conf: 19, msg: 20, aprov: 21, id: 22, obs: 23 };
const EQ_EDITAVEIS = ['setor', 'subsetor', 'nome', 'cargo', 'vinculo', 'coordena', 'atribuicoes', 'ramal', 'email', 'whatsapp', 'foto', 'ordem',
  'apelido', 'dia', 'mes', 'ausencia', 'perfil', 'naoExibir'];

function abaEquipe_() {
  const ss = planilhaMural_();
  let aba = ss.getSheetByName('Equipe');
  if (!aba) {
    aba = ss.insertSheet('Equipe');
    aba.appendRow(EQUIPE_COLS);
    aba.setFrozenRows(1);
    aba.getRange('V:V').setNumberFormat('@');
  }
  if (String(aba.getRange(1, 13).getValue()) === '') aba.getRange(1, 1, 1, EQUIPE_COLS.length).setValues([EQUIPE_COLS]);
  return aba;
}

/** Linha (1-based) da aba Acessos com este e-mail, ou 0. */
function linhaAcesso_(acessos, email) {
  const n = acessos.getLastRow() - 1;
  if (!email || n < 1) return 0;
  const v = acessos.getRange(2, 1, n, 1).getDisplayValues();
  for (let i = 0; i < v.length; i++) if (v[i][0].trim().toLowerCase() === email) return i + 2;
  return 0;
}

function sincronizarAcesso_(email, nome, perfil) {
  if (!email) return;
  const acessos = planilhaMural_().getSheetByName('Acessos');
  const l = linhaAcesso_(acessos, email);
  if (perfil) {
    if (l) acessos.getRange(l, 2, 1, 2).setValues([[nome, perfil]]);
    else acessos.appendRow([email, nome, perfil]);
  } else if (l) {
    acessos.deleteRow(l);
  }
}

function pessoa_(p) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const aba = abaEquipe_();
    const n = aba.getLastRow() - 1;
    const dados = n > 0 ? aba.getRange(2, 1, n, EQUIPE_COLS.length).getDisplayValues() : [];
    const idx = p.id ? dados.findIndex(function (r) { return r[EQ.id - 1] === String(p.id); }) : -1;
    if (p.id && idx < 0) return { erro: 'Pessoa não encontrada. Recarregue a página.' };
    const antigo = idx >= 0 ? dados[idx] : null;
    const emailAntigo = antigo ? antigo[EQ.email - 1].trim().toLowerCase() : '';

    if (p.op === 'remover') {
      if (!antigo) return { erro: 'Pessoa não encontrada.' };
      aba.deleteRow(idx + 2);
      sincronizarAcesso_(emailAntigo, '', '');
      return { ok: true };
    }
    if (p.op !== 'salvar') return { erro: 'Operação desconhecida.' };

    const f = p.f || {};
    const v = {};
    EQ_EDITAVEIS.forEach(function (k) { v[k] = String(f[k] == null ? '' : f[k]).trim().slice(0, k === 'atribuicoes' || k === 'ausencia' ? 1500 : 200); });
    v.email = v.email.toLowerCase();
    if (!v.nome) return { erro: 'Informe o nome.' };
    if (v.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email)) return { erro: 'E-mail inválido.' };
    if (v.perfil && !v.email) return { erro: 'Para entrar no portal, informe o e-mail da conta Google.' };
    if (v.email && dados.some(function (r, i) { return i !== idx && r[EQ.email - 1].trim().toLowerCase() === v.email; })) return { erro: 'Este e-mail já está na ficha de outra pessoa.' };

    const linha = [v.setor, v.subsetor, v.nome, v.cargo, v.vinculo, v.coordena, v.atribuicoes, v.ramal, v.email, v.whatsapp, v.foto, v.ordem,
      v.apelido, v.dia, v.mes, v.ausencia, v.perfil, v.naoExibir];
    let conf = antigo ? antigo[EQ.conf - 1] : '';
    let aprov = antigo ? antigo[EQ.aprov - 1] : '';
    const msg = String(f.msg == null ? (antigo ? antigo[EQ.msg - 1] : '') : f.msg).trim().slice(0, 400);
    if (antigo && v.email !== emailAntigo) conf = '';           // confirmação vale para o e-mail que foi conferido
    if (antigo && msg !== antigo[EQ.msg - 1]) aprov = '';      // texto novo precisa de nova aprovação
    if (f.confirmar === true && v.email) conf = agoraTxt_() + ' · ' + String(p.por || '');
    const id = antigo ? antigo[EQ.id - 1] : 'p' + Utilities.getUuid().slice(0, 6);
    const obs = String(f.obs == null ? (antigo ? antigo[EQ.obs - 1] : '') : f.obs).trim().slice(0, 500);
    const completa = linha.concat([conf, msg, aprov, id, obs]);
    if (antigo) aba.getRange(idx + 2, 1, 1, completa.length).setValues([completa]);
    else aba.appendRow(completa);

    if (emailAntigo && emailAntigo !== v.email) sincronizarAcesso_(emailAntigo, '', '');
    sincronizarAcesso_(v.email, v.nome, v.perfil);
    return { ok: true, id: id };
  } finally {
    lock.releaseLock();
  }
}

/** Advogados locais (aba Advogados: E-mail · Nome · OAB · Incluído em). op incluir | editar | remover. */
function advogado_(p) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const ss = planilhaMural_();
    let aba = ss.getSheetByName('Advogados');
    if (!aba) { aba = ss.insertSheet('Advogados'); aba.appendRow(['E-mail (conta Google)', 'Nome', 'OAB', 'Incluído em']); aba.setFrozenRows(1); }
    if (String(aba.getRange(1, 4).getValue()) === '') aba.getRange(1, 4).setValue('Incluído em');
    const email = String(p.email || '').trim().toLowerCase();
    const antigo = String(p.emailAntigo || email).trim().toLowerCase();
    const n = aba.getLastRow() - 1;
    const emails = n > 0 ? aba.getRange(2, 1, n, 1).getDisplayValues().map(function (r) { return r[0].trim().toLowerCase(); }) : [];
    if (p.op === 'remover') {
      const i = emails.indexOf(email);
      if (i < 0) return { erro: 'Advogado não encontrado.' };
      aba.deleteRow(i + 2);
      return { ok: true };
    }
    const nome = String(p.nome || '').trim().slice(0, 150);
    const oab = String(p.oab || '').trim().slice(0, 40);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { erro: 'E-mail inválido.' };
    if (!nome || !oab) return { erro: 'Informe nome e número da OAB.' };
    if (p.op === 'editar') {
      const i = emails.indexOf(antigo);
      if (i < 0) return { erro: 'Advogado não encontrado.' };
      if (email !== antigo && emails.indexOf(email) >= 0) return { erro: 'Este e-mail já está cadastrado.' };
      aba.getRange(i + 2, 1, 1, 3).setValues([[email, nome, oab]]);
      return { ok: true };
    }
    if (emails.indexOf(email) >= 0) return { erro: 'Este e-mail já está cadastrado.' };
    aba.appendRow([email, nome, oab, agoraTxt_()]);
    return { ok: true };
  } finally {
    lock.releaseLock();
  }
}

/* ---------------- PRODUTIVIDADE DO GABINETE ---------------- */
/** Lê a planilha de controle de minutas informada na aba Unidade (uma aba por mês: JANEIRO, FEVEREIRO…) e devolve só totais
 *  conferidos a partir das linhas. Colunas achadas pelo título: Processo, Tipo de Documento, Justiça, Sistema, Responsável. */
const PROD_MESES = { 'JANEIRO': 1, 'FEVEREIRO': 2, 'MARÇO': 3, 'ABRIL': 4, 'MAIO': 5, 'JUNHO': 6, 'JULHO': 7, 'AGOSTO': 8, 'SETEMBRO': 9, 'OUTUBRO': 10, 'NOVEMBRO': 11, 'DEZEMBRO': 12 };

function produtividade_(p) {
  const id = String((p && p.planilha) || '').trim();
  if (!/^[-\w]{30,}$/.test(id)) return { erro: 'Planilha de produtividade não informada na aba Unidade.' };
  const cache = CacheService.getScriptCache();
  const guardado = cache.get('produtividade_' + id);
  if (guardado) return JSON.parse(guardado);
  let ss;
  try { ss = SpreadsheetApp.openById(id); } catch (e) { return { erro: 'Sem acesso à planilha de produtividade. Ela precisa estar com a conta dona do Apps Script.' }; }
  const tz = Session.getScriptTimeZone();
  const ano = Number(Utilities.formatDate(new Date(), tz, 'yyyy'));
  const meses = [];
  const avisos = [];
  const vistos = {};
  let duplicadas = 0;
  let layoutAnterior = null;
  const abas = ss.getSheets().map(function (s) {
    const nome = s.getName();
    const chave = Object.keys(PROD_MESES).find(function (k) { return nome.toUpperCase().indexOf(k) === 0 && !/PRIORIDADE/i.test(nome); });
    return chave ? { s: s, nome: nome, mes: PROD_MESES[chave] } : null;
  }).filter(Boolean).sort(function (a, b) { return a.mes - b.mes; });

  abas.forEach(function (a) {
    const v = a.s.getDataRange().getDisplayValues();
    let hi = -1;
    for (let i = 0; i < Math.min(v.length, 5); i++) if (v[i].some(function (c) { return /^processo$/i.test(String(c).trim()); })) { hi = i; break; }
    let col;
    if (hi >= 0) {
      const h = v[hi].map(function (c) { return String(c).trim().toLowerCase(); });
      const achar = function (re) { return h.findIndex(function (c) { return re.test(c); }); };
      col = { proc: achar(/^processo$/), tipo: achar(/^tipo de (documento|minuta)/), just: achar(/^justi/), sis: achar(/^sistema/), resp: achar(/^respons/) };
      layoutAnterior = col;
    } else {
      col = layoutAnterior;
      avisos.push('A aba ' + a.nome + ' não tem cabeçalho com os títulos das colunas; usei a disposição da aba anterior.');
    }
    if (!col || col.proc < 0 || col.tipo < 0) { avisos.push('Não consegui ler a aba ' + a.nome + '.'); return; }
    const m = { aba: a.nome, mes: a.mes, total: 0, tipo: {}, resp: {}, just: {}, sis: {}, semTipo: 0, foraDoMes: 0, dataInvalida: 0, dias: {} };
    for (let i = hi + 1; i < v.length; i++) {
      const r = v[i];
      const proc = String(r[col.proc] || '').trim();
      const tipoBruto = String(r[col.tipo] || '').trim();
      const respBruto = col.resp >= 0 ? String(r[col.resp] || '').trim() : '';
      if (!proc && !tipoBruto && !respBruto) continue;
      if (/^processo$|^coluna/i.test(proc)) continue;
      const data = [r[0], r[1]].map(function (c) { return String(c || '').trim(); }).find(function (c) { return /^\d{1,2}\/\d{1,2}\/\d{4}$/.test(c); }) || '';
      const tipo = ['Decisão', 'Despacho', 'Sentença'].indexOf(tipoBruto) >= 0 ? tipoBruto : (tipoBruto ? 'Outros' : 'Sem tipo');
      const resp = respBruto || 'Sem responsável';
      m.total++;
      m.tipo[tipo] = (m.tipo[tipo] || 0) + 1;
      if (!m.resp[resp]) m.resp[resp] = { total: 0, 'Decisão': 0, 'Despacho': 0, 'Sentença': 0, 'Outros': 0, 'Sem tipo': 0 };
      m.resp[resp].total++; m.resp[resp][tipo]++;
      const j = col.just >= 0 ? String(r[col.just] || '').trim() || 'Sem justiça' : 'Sem justiça';
      m.just[j] = (m.just[j] || 0) + 1;
      const s = col.sis >= 0 ? String(r[col.sis] || '').trim() || 'Sem sistema' : 'Sem sistema';
      m.sis[s] = (m.sis[s] || 0) + 1;
      if (tipo === 'Sem tipo') m.semTipo++;
      if (!data) m.dataInvalida++;
      else {
        const p = data.split('/').map(Number);
        if (p[1] !== a.mes || p[2] !== ano) { if (p[2] < 2020 || p[2] > ano) m.dataInvalida++; else m.foraDoMes++; }
        else { const d = String(p[0]).padStart(2, '0'); m.dias[d] = (m.dias[d] || 0) + 1; }
      }
      const k = proc.replace(/\D/g, '') + '|' + tipoBruto + '|' + data;
      if (proc) { if (vistos[k]) duplicadas++; else vistos[k] = 1; }
    }
    meses.push(m);
  });
  const res = { ok: true, ano: ano, geradoEm: agoraTxt_(), meses: meses, duplicadas: duplicadas, avisos: avisos };
  try { cache.put('produtividade_' + id, JSON.stringify(res), 600); } catch (e) { /* grande demais para o cache: segue sem */ }
  return res;
}


/* ====================== Raio-X da comarca ======================
 * Rodadas do JSON da skill "painel-saude-comarca". O arquivo fica numa pasta privada do Drive (não é compartilhada);
 * a aba "Raio-X" registra cada rodada e a aba "Raio-X feitos" guarda o que a equipe marcou como feito.
 *   publicar: { json, por, dataCorte, validoAte, versao, frentes, itens }
 *   ler:      { id }  -> { ok, json }
 *   feito:    { rodada, chave, feito, por }
 */
const RAIOX_COLS = ['ID do arquivo', 'Data de corte', 'Válida até', 'Enviada em', 'Enviada por', 'Versão', 'Frentes', 'Itens', 'Situação'];
const RAIOX_ATRIB_COLS = ['ID da rodada', 'Chave', 'Para', 'Prazo', 'Urgente', 'Atribuído por', 'Em', 'ID da providência'];
const RAIOX_FEITOS_COLS = ['ID da rodada', 'Chave', 'Marcado por', 'Em'];

function pastaRaiox_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('PASTA_RAIOX');
  if (id) { try { return DriveApp.getFolderById(id); } catch (err) { /* pasta apagada: cria outra */ } }
  const p = DriveApp.createFolder('Raio-X da comarca (portal)');
  props.setProperty('PASTA_RAIOX', p.getId());
  return p;
}

function abaRaiox_(nome, cols) {
  const ss = planilhaMural_();
  let aba = ss.getSheetByName(nome);
  if (!aba) {
    aba = ss.insertSheet(nome);
    aba.appendRow(cols);
    aba.setFrozenRows(1);
  }
  return aba;
}

function raiox_(p) {
  if (p.op === 'ler') {
    const ids = idsRaiox_();
    if (ids.indexOf(String(p.id || '')) < 0) return { erro: 'Rodada não encontrada.' };
    try { return { ok: true, json: DriveApp.getFileById(p.id).getBlob().getDataAsString('UTF-8') }; }
    catch (err) { return { erro: 'Arquivo da rodada indisponível.' }; }
  }
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    if (p.op === 'publicar') {
      const texto = String(p.json || '');
      if (!texto || texto.length > 4 * 1024 * 1024) return { erro: 'Arquivo vazio ou grande demais.' };
      let D;
      try { D = JSON.parse(texto); } catch (err) { return { erro: 'O arquivo não é um JSON válido.' }; }
      if (!D || !Array.isArray(D.recortes) || !D.listas) return { erro: 'O arquivo não tem o formato da rodada do raio-x.' };
      const corte = String(p.dataCorte || '').slice(0, 10);
      const nome = 'dados-painel-' + (corte || 'sem-data') + '-enviado-' + Utilities.formatDate(new Date(), DESP.TZ, 'yyyyMMdd-HHmm') + '.json';
      const arq = pastaRaiox_().createFile(nome, texto, 'application/json');
      abaRaiox_('Raio-X', RAIOX_COLS).appendRow([arq.getId(), corte, String(p.validoAte || '').slice(0, 10), agoraTxt_(), String(p.por || ''),
        String(p.versao || '1'), Number(p.frentes) || 0, Number(p.itens) || 0, 'publicada']);
      return { ok: true, id: arq.getId() };
    }
    if (p.op === 'feito') {
      if (idsRaiox_().indexOf(String(p.rodada || '')) < 0) return { erro: 'Rodada não encontrada.' };
      const chave = String(p.chave || '').slice(0, 120);
      if (!chave) return { erro: 'Item inválido.' };
      const aba = abaRaiox_('Raio-X feitos', RAIOX_FEITOS_COLS);
      const n = aba.getLastRow() - 1;
      const v = n > 0 ? aba.getRange(2, 1, n, 2).getDisplayValues() : [];
      const i = v.findIndex(function (r) { return r[0] === p.rodada && r[1] === chave; });
      if (p.feito && i < 0) aba.appendRow([p.rodada, chave, String(p.por || ''), agoraTxt_()]);
      if (!p.feito && i >= 0) aba.deleteRow(i + 2);
      return { ok: true };
    }
    if (p.op === 'atribuir') {
      // Cria uma providência por processo (origem "Raio-X da comarca") e manda UM e-mail ao servidor com a lista.
      if (idsRaiox_().indexOf(String(p.rodada || '')) < 0) return { erro: 'Rodada não encontrada.' };
      const itens = Array.isArray(p.itens) ? p.itens.slice(0, 300) : [];
      if (!p.para || !itens.length) return { erro: 'Dados incompletos.' };
      const prov = abaProv_('Providências', PROV_COLS);
      const hist = abaProv_('Providências – histórico', PROV_HIST_COLS);
      const atr = abaRaiox_('Raio-X atribuídos', RAIOX_ATRIB_COLS);
      const agora = agoraTxt_();
      const linhas = [], hl = [], al = [], txt = [];
      itens.forEach(function (it) {
        const id = Utilities.getUuid().slice(0, 8);
        const desc = String(it.descricao || '').slice(0, 1500);
        linhas.push([id, agora, p.por || '', p.para, String(it.processo || ''), 'Raio-X da comarca', desc, p.prazo || '', p.urgente ? 'SIM' : 'NÃO', 'pendente', '', '', '']);
        hl.push([id, agora, p.por || '', 'pendente', 'Pedido criado pelo Raio-X da comarca']);
        (it.chaves || []).forEach(function (k) { al.push([p.rodada, String(k).slice(0, 120), p.para, p.prazo || '', p.urgente ? 'SIM' : 'NÃO', p.por || '', agora, id]); });
        txt.push('• ' + (it.processo || '') + '\n  ' + desc);
      });
      prov.getRange(prov.getLastRow() + 1, 1, linhas.length, linhas[0].length).setValues(linhas);
      hist.getRange(hist.getLastRow() + 1, 1, hl.length, hl[0].length).setValues(hl);
      if (al.length) atr.getRange(atr.getLastRow() + 1, 1, al.length, al[0].length).setValues(al);
      const avisado = avisarProv_(p.para,
        (p.urgente ? 'URGENTE – ' : '') + linhas.length + (linhas.length === 1 ? ' providência pedida' : ' providências pedidas') + ' por ' + (p.por || 'o juiz') + ' – Raio-X da comarca',
        (p.por || 'O juiz') + ' pediu ' + (linhas.length === 1 ? 'uma providência' : linhas.length + ' providências') + ' a você pelo Raio-X da comarca.' +
        (p.prazo ? '\nPrazo: ' + dataBr_(p.prazo) : '') + (p.obs ? '\nObservação: ' + p.obs : '') + '\n\n' + txt.join('\n\n'));
      return { ok: true, criadas: linhas.length, avisado: avisado };
    }
    return { erro: 'Operação desconhecida.' };
  } finally {
    lock.releaseLock();
  }
}

function idsRaiox_() {
  const aba = abaRaiox_('Raio-X', RAIOX_COLS);
  const n = aba.getLastRow() - 1;
  return n > 0 ? aba.getRange(2, 1, n, 1).getDisplayValues().map(function (r) { return r[0]; }) : [];
}


/* ---------------- Notas pessoais (diário de prazos e anotações da Minha mesa) ---------------- */

const NOTAS_COLS = ['Id', 'E-mail', 'Criada em', 'Texto', 'Prazo', 'Feita'];

/** Cada um só mexe nas próprias notas: o portal manda o e-mail da sessão. */
function nota_(p) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const aba = abaProv_('Notas pessoais', NOTAS_COLS);
    aba.getRange('D:E').setNumberFormat('@');
    const email = String(p.email || '').trim().toLowerCase();
    if (!email) return { erro: 'Sem e-mail.' };
    if (p.op === 'criar') {
      if (!p.texto) return { erro: 'Escreva a nota.' };
      const id = Utilities.getUuid().slice(0, 8);
      aba.appendRow([id, email, agoraTxt_(), String(p.texto).slice(0, 500), p.prazo || '', '']);
      return { ok: true, id: id };
    }
    const n = aba.getLastRow() - 1;
    if (n < 1) return { erro: 'Nota não encontrada.' };
    const dados = aba.getRange(2, 1, n, 2).getDisplayValues();
    for (let i = 0; i < n; i++) {
      if (dados[i][0] === p.id && dados[i][1].trim().toLowerCase() === email) {
        if (p.op === 'alternar') {
          const cel = aba.getRange(i + 2, 6);
          cel.setValue(cel.getDisplayValue() === 'SIM' ? '' : 'SIM');
          return { ok: true };
        }
        if (p.op === 'apagar') {
          aba.deleteRow(i + 2);
          return { ok: true };
        }
        return { erro: 'Operação desconhecida.' };
      }
    }
    return { erro: 'Nota não encontrada.' };
  } finally {
    lock.releaseLock();
  }
}

/* =====================================================================
 * EVENTOS E COMANDOS (Providências 3.0, 11/12/2026) — o evento é um
 * "projeto" da unidade: tem equipe, e quem está na equipe vê tudo dele.
 * O catálogo de comandos padroniza os pedidos; o juiz gerencia no portal.
 * ===================================================================== */

/** Acha a linha de um evento pelo ID. Devolve 0 se não achar. */
function linhaEvento_(aba, id) {
  const n = aba.getLastRow() - 1;
  if (n < 1) return 0;
  const ids = aba.getRange(2, 1, n, 1).getDisplayValues().map(function (r) { return r[0].trim(); });
  const i = ids.indexOf(String(id).trim());
  return i < 0 ? 0 : i + 2;
}

function listaNomes_(txt) {
  return String(txt || '').split(';').map(function (s) { return s.trim(); }).filter(String);
}

/** Inclui um nome na equipe do evento (sem duplicar); usada ao pedir/assumir providência do evento. */
function equipeEventoInclui_(id, nome) {
  if (!id || !nome) return;
  try {
    const aba = abaProv_('Eventos', EVENTOS_COLS);
    const linha = linhaEvento_(aba, id);
    if (!linha) return;
    const eq = listaNomes_(aba.getRange(linha, 8).getDisplayValue());
    if (eq.indexOf(String(nome).trim()) >= 0) return;
    eq.push(String(nome).trim());
    aba.getRange(linha, 8).setValue(eq.join('; '));
  } catch (err) {}
}

/** p.op: criar | equipe (acaoEq incluir/retirar) | acompanhar | aprovar | recusar | encerrar */
function evento_(p) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const aba = abaProv_('Eventos', EVENTOS_COLS);
    const agora = agoraTxt_();
    if (p.op === 'criar') {
      if (!p.nome) return { erro: 'Dê um nome ao evento.' };
      const id = 'ev' + Utilities.getUuid().slice(0, 6);
      const equipe = listaNomes_((p.equipe || []).join ? (p.equipe || []).join('; ') : p.equipe);
      if (p.por && equipe.indexOf(p.por) < 0) equipe.unshift(p.por);
      aba.appendRow([id, p.nome, p.processo || '', p.data || '', p.por || '', agora, p.grande ? 'SIM' : '', equipe.join('; '), '', 'aberta']);
      return { ok: true, id: id };
    }
    const linha = linhaEvento_(aba, p.id);
    if (!linha) return { erro: 'Evento não encontrado.' };
    const r = aba.getRange(linha, 1, 1, 10).getDisplayValues()[0];
    const equipe = listaNomes_(r[7]);
    const pedidos = listaNomes_(r[8]);
    const nome = String(p.nome || '').trim();
    if (p.op === 'equipe') {
      if (!nome) return { erro: 'Diga quem.' };
      if (p.acaoEq === 'retirar') {
        aba.getRange(linha, 8).setValue(equipe.filter(function (x) { return x !== nome; }).join('; '));
        return { ok: true };
      }
      if (equipe.indexOf(nome) < 0) equipe.push(nome);
      aba.getRange(linha, 8).setValue(equipe.join('; '));
      avisarProv_(nome, 'Você entrou na equipe do evento ' + r[1],
        (p.por || 'A chefia') + ' atrelou você ao evento "' + r[1] + '"' + (r[3] ? ' (' + dataBr_(r[3]) + ')' : '') + '. Você passa a ver todas as providências dele no portal.');
      return { ok: true };
    }
    if (p.op === 'acompanhar') {
      if (!nome) return { erro: 'Diga quem.' };
      if (equipe.indexOf(nome) >= 0) return { erro: 'Você já está na equipe.' };
      if (pedidos.indexOf(nome) < 0) pedidos.push(nome);
      aba.getRange(linha, 9).setValue(pedidos.join('; '));
      avisarProv_(r[4], 'Pedido para acompanhar o evento ' + r[1],
        nome + ' pediu para acompanhar o evento "' + r[1] + '". Aprove ou recuse no portal (quem criou, a chefia ou o juiz).', 'providencias');
      return { ok: true };
    }
    if (p.op === 'aprovar' || p.op === 'recusar') {
      if (!nome) return { erro: 'Diga quem.' };
      aba.getRange(linha, 9).setValue(pedidos.filter(function (x) { return x !== nome; }).join('; '));
      if (p.op === 'aprovar') {
        if (equipe.indexOf(nome) < 0) equipe.push(nome);
        aba.getRange(linha, 8).setValue(equipe.join('; '));
        avisarProv_(nome, 'Você entrou na equipe do evento ' + r[1],
          (p.por || 'A chefia') + ' aprovou o seu pedido para acompanhar o evento "' + r[1] + '".');
      }
      return { ok: true };
    }
    if (p.op === 'encerrar') {
      aba.getRange(linha, 10).setValue('encerrada');
      return { ok: true };
    }
    return { erro: 'Operação inválida.' };
  } finally {
    lock.releaseLock();
  }
}

/** p.op: incluir | retirar — o catálogo de comandos, gerenciado pelo juiz na aba Magistrado. */
function comando_(p) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const aba = abaProv_('Comandos', COMANDOS_COLS);
    const agora = agoraTxt_();
    const nome = String(p.nome || '').trim();
    if (!nome) return { erro: 'Diga o comando.' };
    const n = aba.getLastRow() - 1;
    const linhas = n > 0 ? aba.getRange(2, 1, n, 2).getDisplayValues() : [];
    const i = linhas.findIndex(function (r) { return r[0].trim().toLowerCase() === nome.toLowerCase(); });
    if (p.op === 'incluir') {
      if (i >= 0) { aba.getRange(i + 2, 2).setValue('ativo'); return { ok: true }; }
      aba.appendRow([nome, 'ativo', p.por || '', agora]);
      return { ok: true };
    }
    if (p.op === 'retirar') {
      if (i < 0) return { erro: 'Comando não encontrado.' };
      aba.getRange(i + 2, 2).setValue('retirado');
      return { ok: true };
    }
    return { erro: 'Operação inválida.' };
  } finally {
    lock.releaseLock();
  }
}

/* ------- Migração 11/12/2026 (Providências 3.0): rodar UMA vez no editor ------- */
/** Acrescenta as colunas Comando e Evento à aba Providências, cria as abas
 *  Eventos e Comandos e semeia o catálogo inicial (edite à vontade na aba Comandos). */
function migrarProvidencias3() {
  const log = [];
  const prov = planilhaMural_().getSheetByName('Providências');
  if (prov) {
    const head = prov.getRange(1, 1, 1, prov.getLastColumn()).getDisplayValues()[0];
    if (head.indexOf('Comando') < 0) { prov.getRange(1, head.length + 1).setValue('Comando').setFontWeight('bold'); log.push('Providências: coluna Comando criada.'); }
    if (head.indexOf('Evento') < 0) { prov.getRange(1, head.indexOf('Comando') < 0 ? head.length + 2 : head.length + 1).setValue('Evento').setFontWeight('bold'); log.push('Providências: coluna Evento criada.'); }
  }
  abaProv_('Eventos', EVENTOS_COLS);
  const cm = abaProv_('Comandos', COMANDOS_COLS);
  if (cm.getLastRow() < 2) {
    const agora = agoraTxt_();
    ['Expedir ofício', 'Requisitar réu preso', 'Intimar', 'Expedir mandado', 'Cumprir mandado', 'Certificar', 'Juntar documento',
     'Elaborar minuta', 'Agendar / reservar', 'Contatar por telefone', 'Expedir alvará', 'Preparar audiência', 'Elaborar cálculo']
      .forEach(function (c) { cm.appendRow([c, 'ativo', 'migração 11/12', agora]); });
    log.push('Comandos: catálogo inicial com 13 comandos.');
  }
  Logger.log(log.join('\n') || 'Nada a mudar.');
  return log;
}
/** Migração (rodar UMA vez no editor): cria o cabeçalho "Sistema" (coluna R) na aba
 *  Providências — em qual justiça o processo está (eproc, PJe, SEEU, SEI, BNMP…),
 *  como no pedido de assinatura. Ancora o cabeçalho na coluna R (18) e, se uma rodada
 *  anterior o tiver deixado em outra coluna, move para a R. */
function migrarSistemaProvidencias() {
  const prov = planilhaMural_().getSheetByName('Providências');
  if (!prov) { Logger.log('Aba Providências não encontrada.'); return; }
  const head = prov.getRange(1, 1, 1, Math.max(prov.getLastColumn(), 18)).getDisplayValues()[0];
  const onde = head.indexOf('Sistema');
  if (onde === 17) { Logger.log('Coluna Sistema já está na coluna R.'); return; }
  if (onde >= 0) prov.getRange(1, onde + 1).clearContent();
  prov.getRange(1, 18).setValue('Sistema').setFontWeight('bold');
  Logger.log('Providências: cabeçalho Sistema fixado na coluna R (18).');
}
/** Migração (rodar UMA vez no editor): cria o cabeçalho "Apoios" (coluna S) na aba
 *  Providências — servidores de apoio da providência (lista separada por "; ").
 *  Ancora na coluna S (19); se uma rodada anterior o deixou em outra coluna, corrige. */
function migrarApoiosProvidencias() {
  const prov = planilhaMural_().getSheetByName('Providências');
  if (!prov) { Logger.log('Aba Providências não encontrada.'); return; }
  const head = prov.getRange(1, 1, 1, Math.max(prov.getLastColumn(), 19)).getDisplayValues()[0];
  const onde = head.indexOf('Apoios');
  if (onde === 18) { Logger.log('Coluna Apoios já está na coluna S.'); return; }
  if (onde >= 0) prov.getRange(1, onde + 1).clearContent();
  prov.getRange(1, 19).setValue('Apoios').setFontWeight('bold');
  Logger.log('Providências: cabeçalho Apoios fixado na coluna S (19).');
}
/** Ajuste 12/12/2026 (rodar UMA vez no editor): inclui "Cumprir mandado" no catálogo
 *  de comandos (aba Comandos), a pedido do juiz. Pode rodar de novo: não duplica. */
function incluirComandoCumprirMandado() {
  const ss = planilhaMural_();
  const cm = ss.getSheetByName('Comandos');
  if (!cm) { Logger.log('Aba Comandos não encontrada.'); return; }
  const n = Math.max(cm.getLastRow() - 1, 0);
  const vals = n ? cm.getRange(2, 1, n, 2).getDisplayValues() : [];
  const i = vals.findIndex(function (r) { return String(r[0]).trim().toLowerCase() === 'cumprir mandado'; });
  if (i >= 0) {
    if (!/^ativo$/i.test(String(vals[i][1]).trim())) { cm.getRange(i + 2, 2).setValue('ativo'); Logger.log('"Cumprir mandado" reativado.'); }
    else Logger.log('"Cumprir mandado" já está no catálogo.');
    return;
  }
  cm.appendRow(['Cumprir mandado', 'ativo', 'pedido do juiz 12/12', agoraTxt_()]);
  Logger.log('Comando "Cumprir mandado" incluído no catálogo.');
}

/* =====================================================================
 * INFÂNCIA E JUVENTUDE: COMUNICAÇÕES DA REDE DE PROTEÇÃO (17/12/2026)
 * O agente da Rede avisa que uma peça já está nos autos; a Secretaria confere e dá o destino. Sem pedido avulso.
 * Abas "Rede", "Rede – histórico" e "Rede – agentes" (cadastro próprio, separado de Acessos).
 * Segredo de justiça: o número do processo não vai em e-mail.
 * ===================================================================== */
const REDE_COLS = ['ID', 'Comunicado em', 'Por', 'E-mail', 'Órgão', 'Tipo', 'Alerta', 'Processo', 'Documento', 'Juntado em', 'Situação', 'Alterado por', 'Alterado em'];
const REDE_HIST_COLS = ['ID', 'Quando', 'Quem', 'Movimento'];
const REDE_AGENTES_COLS = ['E-mail', 'Nome', 'Órgão', 'Situação', 'Alterado por', 'Alterado em'];
/** op: [situações em que vale, situação seguinte]. Igual a PASSOS em lib/rede-tipos.ts. */
const REDE_PASSOS = {
  gabinete: [['nova'], 'gabinete'], secretaria: [['nova'], 'secretaria'], ciencia: [['nova'], 'ciencia'], devolver: [['nova'], 'devolvida'],
  encerrar: [['gabinete', 'secretaria'], 'encerrada'], voltar: [['gabinete', 'secretaria', 'ciencia', 'encerrada', 'devolvida'], 'nova'], corrigir: [['devolvida'], 'nova'],
};

/** Cria a aba no primeiro uso, toda em texto, para a planilha não converter datas e números. */
function abaRede_(nome, cols) {
  const aba = abaProv_(nome, cols);
  if (aba.getLastRow() < 2) aba.getRange(1, 1, aba.getMaxRows(), cols.length).setNumberFormat('@');
  return aba;
}
function avisarRede_(emails, assunto, corpo, link) {
  const para = emails.filter(function (e, i) { return String(e).indexOf('@') > 0 && emails.indexOf(e) === i; });
  if (!para.length) return 0;
  try {
    MailApp.sendEmail({ to: para.join(','), subject: assunto, body: corpo + '\n\nPor sigilo, o número do processo aparece só no portal: ' + UNI_().portal + link, name: REMETENTE });
    return para.length;
  } catch (err) { console.error('E-mail da Rede não enviado: ' + err); return 0; }
}
/** Escreve uma linha nova como texto, sem que a planilha converta datas e números. */
function linhaRede_(aba, valores) {
  const l = aba.getLastRow() + 1;
  if (l > aba.getMaxRows()) aba.insertRowsAfter(aba.getMaxRows(), 100);
  aba.getRange(l, 1, 1, valores.length).setNumberFormat('@').setValues([valores]);
}

/** p.op: comunicar | corrigir | gabinete | secretaria | ciencia | devolver | encerrar | voltar | incluirAgente | retirarAgente */
function rede_(p) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const agora = agoraTxt_(), por = String(p.por || ''), txt = function (v) { return String(v || '').trim(); };
    if (!por) return { erro: 'Pedido incompleto.' };
    if (p.op === 'incluirAgente' || p.op === 'retirarAgente') {
      const ag = abaRede_('Rede – agentes', REDE_AGENTES_COLS), q = ag.getLastRow() - 1, email = txt(p.email).toLowerCase();
      if (email.indexOf('@') < 1) return { erro: 'E-mail inválido.' };
      const k = (q > 0 ? ag.getRange(2, 1, q, 1).getDisplayValues() : []).map(function (r) { return r[0].trim().toLowerCase(); }).indexOf(email);
      if (p.op === 'retirarAgente') {
        if (k < 0) return { erro: 'Agente não encontrado.' };
        ag.getRange(k + 2, 4, 1, 3).setNumberFormat('@').setValues([['inativo', por, agora]]);
        return { ok: true };
      }
      if (!txt(p.nome) || !txt(p.orgao)) return { erro: 'Informe o nome e o órgão.' };
      const linhaAg = [email, txt(p.nome), txt(p.orgao), 'ativo', por, agora];
      if (k < 0) linhaRede_(ag, linhaAg); else ag.getRange(k + 2, 1, 1, 6).setNumberFormat('@').setValues([linhaAg]);
      return { ok: true };
    }
    const aba = abaRede_('Rede', REDE_COLS), hist = abaRede_('Rede – histórico', REDE_HIST_COLS), n = aba.getLastRow() - 1;
    const linhas = n > 0 ? aba.getRange(2, 1, n, 13).getDisplayValues() : [];
    const i = p.op === 'comunicar' ? -1 : linhas.map(function (r) { return r[0]; }).indexOf(txt(p.id));
    const peca = p.op === 'comunicar' || p.op === 'corrigir';
    if (peca) {
      if (!txt(p.processo) || !txt(p.doc) || !txt(p.tipo) || !txt(p.juntada) || !txt(p.orgao)) return { erro: 'Comunicação incompleta.' };
      if (linhas.some(function (r, x) { return x !== i && r[7] === txt(p.processo) && r[8] === txt(p.doc); })) return { erro: 'Este documento já foi comunicado neste processo.' };
    }
    const alertar = function () {
      if (p.alerta) avisarRede_(emailsChefia_().concat([UNI_().emailJuiz]), 'ALERTA – Infância e Juventude: ' + txt(p.tipo), txt(p.orgao) + ' avisou que a peça já está nos autos: ' + txt(p.tipo) + '.', '/entrar?para=infancia');
    };
    if (p.op === 'comunicar') {
      const id = Utilities.getUuid().slice(0, 8);
      linhaRede_(aba, [id, agora, por, txt(p.email), txt(p.orgao), txt(p.tipo), p.alerta ? 'sim' : '', txt(p.processo), txt(p.doc), txt(p.juntada), 'nova', '', '']);
      linhaRede_(hist, [id, agora, por, 'comunicar']);
      alertar();
      return { ok: true, id: id };
    }
    if (i < 0) return { erro: 'Comunicação não encontrada.' };
    const passo = REDE_PASSOS[p.op], r = linhas[i];
    if (!passo) return { erro: 'Operação inválida.' };
    if (passo[0].indexOf(r[10]) < 0) return { erro: 'Esta comunicação já mudou de situação. Recarregue a página.' };
    if (p.op === 'corrigir') {
      if (r[4] !== txt(p.orgao)) return { erro: 'Comunicação não encontrada.' };
      aba.getRange(i + 2, 6, 1, 5).setNumberFormat('@').setValues([[txt(p.tipo), p.alerta ? 'sim' : '', txt(p.processo), txt(p.doc), txt(p.juntada)]]);
    }
    aba.getRange(i + 2, 11, 1, 3).setNumberFormat('@').setValues([[passo[1], por, agora]]);
    linhaRede_(hist, [r[0], agora, por, p.op]);
    if (p.op === 'corrigir') alertar();
    if (p.op === 'devolver') avisarRede_([r[3]], 'Infância e Juventude: documento não localizado nos autos', 'A peça comunicada em ' + r[1] + ' (' + r[5] + ') não foi localizada no processo informado. Confira o número do processo e do documento e reenvie.', '/rede');
    return { ok: true };
  } finally {
    lock.releaseLock();
  }
}
