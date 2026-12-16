/**
 * MURAL DO PORTAL — unidade judiciária (dados na aba "Unidade")
 * Web app que alimenta o site com: avisos internos, aniversariantes do mês
 * e as últimas notícias do STF, STJ e TJMG.
 * Avisos e aniversariantes ficam na planilha "Portal – Mural (dados)".
 */

const GN = function (q) { return 'https://news.google.com/rss/search?q=' + encodeURIComponent(q) + '&hl=pt-BR&gl=BR&ceid=BR:pt-419'; };
const FEEDS = [
  { id: 'tjmg', nome: 'TJMG', urls: ['https://www.tjmg.jus.br/data/rss/noticiasTJMG.xml', GN('site:tjmg.jus.br')], site: 'https://www.tjmg.jus.br/portal-tjmg/noticias/' },
  { id: 'stj',  nome: 'STJ',  urls: ['https://res.stj.jus.br/hrestp-c-portalp/RSS.xml', 'https://feeds.feedburner.com/STJNoticias', GN('site:stj.jus.br')], site: 'https://www.stj.jus.br/sites/portalp/Comunicacao/Ultimas-noticias' },
  { id: 'stf',  nome: 'STF',  urls: ['https://noticias.stf.jus.br/feed/', GN('site:noticias.stf.jus.br OR site:portal.stf.jus.br')], site: 'https://noticias.stf.jus.br/' },
];
const DIAS_VELHO = 7; // feed cuja notícia mais recente tem mais que isso é considerado desatualizado
const QTD_NOTICIAS = 6;
const MESES = ['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];

// ---------- web app ----------
function doGet() {
  const html = HtmlService.createHtmlOutput(montarMural_())
    .setTitle('Mural')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
  html.addMetaTag('viewport', 'width=device-width, initial-scale=1');
  return html;
}

function montarMural_() {
  const dados = lerPlanilha_();
  const noticias = FEEDS.map(function (f) { return { feed: f, itens: lerFeed_(f) }; });
  const hoje = new Date();
  const mes = hoje.getMonth() + 1, dia = hoje.getDate();

  const avisosHtml = dados.avisos.length
    ? dados.avisos.map(function (a) {
        return '<li><span class="data">' + esc_(a.data) + '</span><b>' + esc_(a.titulo) + '</b>' + (a.texto ? '<p>' + esc_(a.texto) + '</p>' : '') + '</li>';
      }).join('')
    : '<li class="vazio">Nenhum aviso no momento.</li>';

  const aniv = dados.aniversariantes.filter(function (p) { return p.mes === mes; }).sort(function (a, b) { return a.dia - b.dia; });
  const anivHtml = aniv.length
    ? aniv.map(function (p) {
        const hojeCls = p.dia === dia ? ' class="hoje"' : '';
        return '<li' + hojeCls + '><span class="dia">' + ('0' + p.dia).slice(-2) + '</span><span><b>' + esc_(p.nome) + '</b>' + (p.setor ? '<small>' + esc_(p.setor) + '</small>' : '') + '</span>' + (p.dia === dia ? '<em>hoje!</em>' : '') + '</li>';
      }).join('')
    : '<li class="vazio">Nenhum aniversariante cadastrado neste mês.</li>';

  const h0 = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
  const lim = new Date(h0.getTime() + 60 * 86400000);
  const fmt = function (d) { return Utilities.formatDate(d, 'America/Sao_Paulo', 'dd/MM'); };
  const agora = dados.ferias.filter(function (f) { return f.ini <= h0 && f.fim >= h0; });
  const prox = dados.ferias.filter(function (f) { return f.ini > h0 && f.ini <= lim; }).sort(function (a, b) { return a.ini - b.ini; });
  const linhaF = function (f, cls) { return '<li' + (cls ? ' class="' + cls + '"' : '') + '><b>' + esc_(f.nome) + '</b><span class="per">' + fmt(f.ini) + ' a ' + fmt(f.fim) + '</span>' + (f.subst ? '<small class="sub">Substituto(a): <b>' + esc_(f.subst) + '</b></small>' : '') + (f.obs ? '<small>' + esc_(f.obs) + '</small>' : '') + '</li>'; };
  const feriasHtml = '<h3>Em férias agora</h3><ul class="ferias">' + (agora.length ? agora.map(function (f) { return linhaF(f, 'agora'); }).join('') : '<li class="vazio">Ninguém de férias hoje.</li>') + '</ul>' +
    '<h3>Próximos 60 dias</h3><ul class="ferias">' + (prox.length ? prox.map(function (f) { return linhaF(f); }).join('') : '<li class="vazio">Nenhuma férias programada.</li>') + '</ul>';

  const abas = noticias.map(function (n, i) {
    return '<button class="aba' + (i === 0 ? ' ativa' : '') + '" onclick="mostra(\'' + n.feed.id + '\',this)">' + n.feed.nome + '</button>';
  }).join('');
  const listas = noticias.map(function (n, i) {
    const itens = n.itens.length
      ? n.itens.map(function (it) {
          return '<li><a href="' + esc_(it.link) + '" target="_blank" rel="noopener">' + esc_(it.titulo) + '</a><span class="data">' + esc_(it.data) + '</span></li>';
        }).join('')
      : '<li class="vazio">Não foi possível carregar as notícias agora. <a href="' + n.feed.site + '" target="_blank" rel="noopener">Abrir o site do ' + n.feed.nome + '</a>.</li>';
    return '<ul class="news" id="n-' + n.feed.id + '"' + (i === 0 ? '' : ' style="display:none"') + '>' + itens + '</ul>';
  }).join('');

  return '<!DOCTYPE html><html><head><base target="_blank">' +
    '<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Source+Serif+4:opsz,wght@8..60,600&display=swap" rel="stylesheet">' +
    '<style>' + CSS_ + '</style></head><body>' +
    '<div class="grid">' +
      '<section class="card"><h2>Avisos</h2><ul class="avisos">' + avisosHtml + '</ul></section>' +
      '<div class="col"><section class="card"><h2>Aniversariantes de ' + MESES[mes - 1] + '</h2><ul class="aniv">' + anivHtml + '</ul></section>' +
      '<section class="card"><h2>Escala de férias</h2>' + feriasHtml + '</section></div>' +
    '</div>' +
    '<section class="card"><div class="topo"><h2>Notícias</h2><div class="abas">' + abas + '</div></div>' + listas +
    '<p class="fonte">Fontes: portais oficiais do STF, STJ e TJMG. Atualizado automaticamente a cada 30 minutos.</p></section>' +
    '<script>function mostra(id,b){document.querySelectorAll(".news").forEach(function(u){u.style.display="none"});document.getElementById("n-"+id).style.display="";document.querySelectorAll(".aba").forEach(function(x){x.classList.remove("ativa")});b.classList.add("ativa");}</script>' +
    '</body></html>';
}

const CSS_ = [
  '*{box-sizing:border-box}body{margin:0;padding:4px;font-family:Inter,system-ui,sans-serif;font-size:14.5px;line-height:1.5;color:#1f2937;background:transparent}',
  'h2{font-family:"Source Serif 4",Georgia,serif;font-weight:600;color:#16294a;font-size:19px;margin:0 0 10px}',
  '.grid{display:grid;grid-template-columns:3fr 2fr;gap:14px;margin-bottom:14px}@media(max-width:640px){.grid{grid-template-columns:1fr}}',
  '.card{border:1px solid #e0e3e8;border-radius:8px;padding:16px 18px;background:#fff}',
  'ul{list-style:none;margin:0;padding:0}',
  '.avisos li{padding:8px 0;border-bottom:1px solid #f0f1f3}.avisos li:last-child{border:0}.avisos p{margin:2px 0 0;color:#4b5563}',
  '.data{display:block;font-size:12px;color:#8a6d3b;font-weight:500}',
  '.aniv li{display:flex;align-items:center;gap:12px;padding:6px 0}.aniv .dia{min-width:34px;height:34px;border-radius:50%;background:#eef2f7;color:#16294a;display:flex;align-items:center;justify-content:center;font-weight:600;font-size:13px}',
  '.aniv small{display:block;color:#6b7280;font-size:12px}.aniv li.hoje .dia{background:#16294a;color:#fff}.aniv em{margin-left:auto;font-style:normal;font-size:12px;color:#8a6d3b;font-weight:600}',
  '.topo{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:6px}.topo h2{margin:0}',
  '.abas{display:flex;gap:6px}.aba{border:1px solid #d9dee7;background:#fff;color:#16294a;border-radius:16px;padding:4px 14px;font:600 13px Inter,sans-serif;cursor:pointer}.aba.ativa{background:#16294a;color:#fff;border-color:#16294a}',
  '.news li{padding:10px 0;border-bottom:1px solid #f0f1f3}.news li:last-child{border:0}.news a{color:#16294a;text-decoration:none;font-weight:500}.news a:hover{text-decoration:underline}',
  '.col{display:flex;flex-direction:column;gap:14px}h3{font-size:12px;text-transform:uppercase;letter-spacing:.05em;color:#6b7280;margin:10px 0 4px;font-weight:600}h3:first-of-type{margin-top:0}',
  '.ferias li{padding:6px 0;border-bottom:1px solid #f0f1f3;display:flex;flex-wrap:wrap;gap:4px 10px;align-items:baseline}.ferias li:last-child{border:0}.ferias .per{font-size:12.5px;color:#8a6d3b;font-weight:500}.ferias small{width:100%;color:#6b7280;font-size:12px}.ferias small.sub{color:#374151;font-size:12.5px}.ferias small.sub b{font-weight:600;color:#16294a}.ferias li.agora b:before{content:"";display:inline-block;width:8px;height:8px;border-radius:50%;background:#2e7d32;margin-right:8px}',
  '.vazio{color:#9aa0a6;font-style:italic}.fonte{font-size:12px;color:#9aa0a6;margin:10px 0 0}'
].join('');

// ---------- dados ----------
function lerPlanilha_() {
  const id = PropertiesService.getScriptProperties().getProperty('PLANILHA_ID');
  const out = { avisos: [], aniversariantes: [], ferias: [] };
  if (!id) return out;
  const ss = id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActiveSpreadsheet();
  const tz = 'America/Sao_Paulo';
  const av = ss.getSheetByName('Avisos');
  if (av && av.getLastRow() > 1) {
    av.getRange(2, 1, av.getLastRow() - 1, 4).getValues()
      .filter(function (r) { return r[1] && String(r[3]).trim().toUpperCase() !== 'NÃO' && String(r[3]).trim().toUpperCase() !== 'NAO'; })
      .sort(function (a, b) { return (b[0] instanceof Date ? b[0] : 0) - (a[0] instanceof Date ? a[0] : 0); })
      .slice(0, 6)
      .forEach(function (r) {
        out.avisos.push({ data: r[0] instanceof Date ? Utilities.formatDate(r[0], tz, 'dd/MM/yyyy') : String(r[0] || ''), titulo: String(r[1]), texto: String(r[2] || '') });
      });
  }
  const an = ss.getSheetByName('Aniversariantes');
  if (an && an.getLastRow() > 1) {
    an.getRange(2, 1, an.getLastRow() - 1, 4).getValues().forEach(function (r) {
      const d = parseInt(r[1], 10), m = parseInt(r[2], 10);
      if (r[0] && d && m) out.aniversariantes.push({ nome: String(r[0]), dia: d, mes: m, setor: String(r[3] || '') });
    });
  }
  const fe = ss.getSheetByName('Férias');
  if (fe && fe.getLastRow() > 1) {
    fe.getRange(2, 1, fe.getLastRow() - 1, 5).getValues().forEach(function (r) {
      if (r[0] && r[1] instanceof Date && r[2] instanceof Date) out.ferias.push({ nome: String(r[0]), ini: r[1], fim: r[2], subst: String(r[3] || ''), obs: String(r[4] || '') });
    });
  }
  return out;
}

function lerFeed_(f) {
  const salvo = PropertiesService.getScriptProperties().getProperty('news_' + f.id);
  if (salvo) return JSON.parse(salvo).itens;
  return atualizarFeed_(f);
}

/** Atualiza as notícias em segundo plano (gatilho a cada 30 min). */
function atualizarNoticias() { FEEDS.forEach(atualizarFeed_); }

function atualizarFeed_(f) {
  let melhor = [];
  for (let i = 0; i < f.urls.length; i++) {
    let itens = [];
    try {
      const resp = UrlFetchApp.fetch(f.urls[i], { muteHttpExceptions: true, followRedirects: true, headers: { 'User-Agent': 'Mozilla/5.0 (Portal da unidade)' } });
      if (resp.getResponseCode() === 200) itens = parseRss_(resp.getContentText(), f.urls[i].indexOf('news.google.com') !== -1);
    } catch (e) { itens = []; }
    if (!itens.length) continue;
    if (!melhor.length) melhor = itens;
    const recente = itens[0].ts && (Date.now() - itens[0].ts) < DIAS_VELHO * 86400000;
    if (recente) { melhor = itens; break; }
  }
  if (melhor.length) PropertiesService.getScriptProperties().setProperty('news_' + f.id, JSON.stringify({ itens: melhor, em: Date.now() }));
  return melhor;
}

/** Cria o gatilho de atualização automática (executar uma vez). */
function instalarGatilho() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'atualizarNoticias') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('atualizarNoticias').timeBased().everyMinutes(30).create();
  atualizarNoticias();
  Logger.log('Gatilho criado e notícias atualizadas.');
}

function parseRss_(xml, googleNews) {
  const doc = XmlService.parse(xml);
  const root = doc.getRootElement();
  const channel = root.getChild('channel');
  let itens = [];
  if (channel) {
    itens = channel.getChildren('item').map(function (it) {
      return { titulo: txt_(it, 'title'), link: txt_(it, 'link'), quando: new Date(txt_(it, 'pubDate') || 0) };
    });
  } else { // Atom
    const ns = root.getNamespace();
    itens = root.getChildren('entry', ns).map(function (e) {
      const l = e.getChild('link', ns);
      return { titulo: e.getChildText('title', ns), link: l ? l.getAttribute('href').getValue() : '', quando: new Date(e.getChildText('updated', ns) || 0) };
    });
  }
  return itens
    .filter(function (i) { return i.titulo && i.link; })
    .sort(function (a, b) { return b.quando - a.quando; })
    .slice(0, QTD_NOTICIAS)
    .map(function (i) {
      let t = i.titulo.trim();
      if (googleNews) t = t.replace(/\s+-\s+[^-]+$/, '');
      return { titulo: t, link: i.link.trim().replace(/^http:/, 'https:'), ts: isNaN(i.quando) ? 0 : i.quando.getTime(), data: isNaN(i.quando) ? '' : Utilities.formatDate(i.quando, 'America/Sao_Paulo', 'dd/MM/yyyy') };
    });
}

function txt_(el, nome) { const c = el.getChild(nome); return c ? c.getText() : ''; }
function esc_(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

// ---------- teste ----------
function testarFeeds() {
  FEEDS.forEach(function (f) {
    const it = atualizarFeed_(f);
    Logger.log(f.nome + ': ' + it.length + ' notícias' + (it[0] ? ' — ' + it[0].data + ' ' + it[0].titulo : ''));
  });
}


/* =====================================================================
 * PAUTA -> planilha (para o portal novo)
 * Copia os eventos da agenda do gabinete para a aba "Pauta" desta planilha
 * a cada 15 minutos. O portal le a pauta dali: assim os servidores nao
 * precisam de acesso a agenda e a agenda nao e compartilhada com ninguem.
 * ===================================================================== */
const PAUTA_DIAS = 60; // o Preparo das audiências olha 60 dias à frente (régua de D−45 a D)

function copiarPauta() {
  const id = PropertiesService.getScriptProperties().getProperty('PLANILHA_ID');
  const ss = id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActiveSpreadsheet();
  const sh = ss.getSheetByName('Pauta') || ss.insertSheet('Pauta');
  const cal = CalendarApp.getCalendarById(agendaGabinete_());
  if (!cal) throw new Error('Agenda do gabinete (' + agendaGabinete_() + ') não encontrada para esta conta. Confira a aba Unidade.');
  const ini = new Date(); ini.setHours(0, 0, 0, 0);
  const fim = new Date(ini.getTime() + PAUTA_DIAS * 86400000);
  const tz = 'America/Sao_Paulo';
  try { espelharDespachos_(cal, ini, fim); } catch (err) { console.error('Despachos fora da agenda do gabinete: ' + err); }
  // os despachos agendados pelo portal têm um espelho na agenda do gabinete (tag espelhoDespacho);
  // aqui vale o evento original da agenda de despachos, para o mesmo compromisso não sair duas vezes.
  let eventos = cal.getEvents(ini, fim).filter(function (e) { try { return e.getTag('espelhoDespacho') !== '1'; } catch (err) { return true; } });
  try { eventos = eventos.concat(calDespachos_().getEvents(ini, fim)); } catch (err) { /* agenda de despachos ainda não criada */ }
  try { eventos = eventos.concat(calCompromissos_().getEvents(ini, fim)); } catch (err) { /* agenda de compromissos ainda não criada */ }
  eventos.sort(function (a, b) { return a.getStartTime() - b.getStartTime(); });
  const linhas = eventos.map(function (e) {
    const diaInteiro = e.isAllDayEvent();
    const f = diaInteiro ? "yyyy-MM-dd" : "yyyy-MM-dd'T'HH:mm:ssXXX";
    return [
      Utilities.formatDate(e.getStartTime(), tz, f),
      Utilities.formatDate(e.getEndTime(), tz, f),
      diaInteiro ? 'SIM' : 'NÃO',
      e.getTitle(),
      e.getId()
    ];
  });
  sh.clearContents();
  sh.getRange(1, 1, 1, 5).setValues([['Início', 'Fim', 'Dia inteiro?', 'Título', 'ID']]).setFontWeight('bold');
  if (linhas.length) sh.getRange(2, 1, linhas.length, 5).setNumberFormat('@').setValues(linhas);
  sh.getRange(1, 7).setValue('Atualizado em ' + Utilities.formatDate(new Date(), tz, 'dd/MM/yyyy HH:mm') + ' — não edite esta aba, ela é refeita sozinha.');
  if (!ss.getSheetByName('Acessos')) {
    const ac = ss.insertSheet('Acessos');
    ac.getRange(1, 1, 1, 3).setValues([['E-mail (conta Google)', 'Nome', 'Setor']]).setFontWeight('bold');
    ac.setFrozenRows(1);
  }
  return linhas.length;
}

/**
 * Copia para a agenda do gabinete os despachos futuros que ainda não estão lá (16/12/2026). O agendamento já cria a cópia;
 * isto recupera as que falharam, por exemplo quando esta conta só podia ver a agenda. Nunca apaga nem altera o que existe.
 * Precisa da permissão "Fazer alterações em eventos" na agenda do gabinete para a conta dona deste script.
 */
function espelharDespachos_(cal, ini, fim) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return 0; // alguém está agendando agora: fica para a próxima volta
  try {
    const chave = function (e) { return e.getStartTime().getTime() + '|' + e.getTitle(); };
    const tem = {};
    cal.getEvents(ini, fim).forEach(function (e) { tem[chave(e)] = true; });
    const agora = Date.now();
    let n = 0;
    calDespachos_().getEvents(ini, fim).forEach(function (e) {
      if (e.isAllDayEvent() || e.getEndTime().getTime() < agora || !e.getTag('email') || tem[chave(e)]) return;
      const c = cal.createEvent(e.getTitle(), e.getStartTime(), e.getEndTime(), { description: e.getDescription(), location: e.getLocation() });
      c.setTag('espelhoDespacho', '1');
      c.setTag('email', e.getTag('email'));
      n++;
    });
    return n;
  } finally {
    lock.releaseLock();
  }
}

function instalarGatilhoPauta() {
  ScriptApp.getProjectTriggers().filter(function (t) { return t.getHandlerFunction() === 'copiarPauta'; })
    .forEach(function (t) { ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('copiarPauta').timeBased().everyMinutes(15).create();
  Logger.log('Pauta copiada: ' + copiarPauta() + ' eventos. Gatilho de 15 min criado.');
}
