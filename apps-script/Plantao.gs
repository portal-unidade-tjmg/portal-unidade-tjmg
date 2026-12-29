/**
 * Plantão regional (opcional): o Portal grava na planilha do plantão (aba "Expedientes").
 *
 * Arquivo novo: no editor, criar o arquivo "Plantao" e colar este conteúdo inteiro.
 * No Despachos.gs, UMA linha a acrescentar dentro de doPost, antes de "return json_({ erro: 'ação desconhecida' });":
 *
 *     if (p.acao === 'plantao') return json_(plantao_(p));
 *
 * Exige nova versão do web app. A conta que publica o web app precisa ser EDITORA da planilha do plantão.
 *
 * p.op: lancar | atualizar | listas | incluirEscala | retirarEscala
 * Ativar no editor o serviço avançado "Google Sheets API" (as listas e a escala ficam nas propriedades da tabela).
 * A planilha continua sendo o lugar de todos: o Portal só escreve nas colunas A a J da linha do expediente,
 * nunca nos contadores, na coluna de conferência (K), em fórmulas ou na formatação.
 *
 * Colunas: A Data de entrada | B Processo (CNJ) | C Tipo de urgência | D Comarca responsável | E Magistrado | F Setor |
 *          G Servidor designado | H Situação | I Observação da equipe | J Sistema
 */
// Propriedades do script (Configurações do projeto → Propriedades do script):
//   PLANTAO_PLANILHA = ID da planilha do plantão · PLANTAO_COMARCA = nome da comarca da unidade, como está na planilha
const PLANTAO_ID = PropertiesService.getScriptProperties().getProperty('PLANTAO_PLANILHA') || '';
const PLANTAO_ABA = 'Expedientes';
const PLANTAO_L1 = 7;          // primeira linha de dados
const PLANTAO_COMARCA = PropertiesService.getScriptProperties().getProperty('PLANTAO_COMARCA') || ''; // o Portal só altera expediente desta comarca
const PLANTAO_CAMPOS = { urgencia: 3, comarca: 4, magistrado: 5, setor: 6, servidor: 7, situacao: 8, sistema: 10 };

function plantaoAba_() {
  const aba = SpreadsheetApp.openById(PLANTAO_ID).getSheetByName(PLANTAO_ABA);
  if (!aba) throw new Error('Aba Expedientes não encontrada na planilha do plantão.');
  return aba;
}

/**
 * As opções de cada coluna. A aba Expedientes é uma TABELA do Google Planilhas ("FilaPlantao"): as listas das setas
 * ficam nas propriedades das colunas da tabela, não em cada célula. Por isso a leitura usa o serviço avançado
 * "Google Sheets API" (no editor: Serviços > adicionar > Google Sheets API, identificador "Sheets").
 * Sem o serviço, tenta a validação da célula; coluna sem lista devolve [] (e o campo aceita texto curto).
 */
const PLANTAO_COLUNAS = { 'Tipo de urgência': 'urgencia', 'Comarca responsável': 'comarca', 'Magistrado': 'magistrado', 'Setor': 'setor', 'Servidor designado': 'servidor', 'Situação': 'situacao', 'Sistema': 'sistema' };

function plantaoTabela_() {
  if (typeof Sheets === 'undefined') return null;
  const r = Sheets.Spreadsheets.get(PLANTAO_ID, { fields: 'sheets.properties.title,sheets.tables' });
  const aba = (r.sheets || []).filter(function (s) { return s.properties.title === PLANTAO_ABA; })[0];
  return aba && aba.tables && aba.tables[0] ? aba.tables[0] : null;
}

function plantaoListas_(aba) {
  const out = {};
  Object.keys(PLANTAO_CAMPOS).forEach(function (k) { out[k] = []; });
  const tabela = plantaoTabela_();
  if (tabela) {
    (tabela.columnProperties || []).forEach(function (c) {
      const k = PLANTAO_COLUNAS[c.columnName], cond = c.dataValidationRule && c.dataValidationRule.condition;
      if (k && cond && cond.type === 'ONE_OF_LIST') out[k] = (cond.values || []).map(function (v) { return String(v.userEnteredValue || '').trim(); }).filter(function (x) { return x; });
    });
    return out;
  }
  Object.keys(PLANTAO_CAMPOS).forEach(function (k) {
    const regra = aba.getRange(PLANTAO_L1, PLANTAO_CAMPOS[k]).getDataValidation();
    let lista = [];
    if (regra) {
      const tipo = regra.getCriteriaType(), v = regra.getCriteriaValues();
      if (tipo === SpreadsheetApp.DataValidationCriteria.VALUE_IN_LIST) lista = v[0];
      else if (tipo === SpreadsheetApp.DataValidationCriteria.VALUE_IN_RANGE) lista = v[0].getDisplayValues().map(function (r) { return r[0]; });
    }
    out[k] = lista.map(function (x) { return String(x).trim(); }).filter(function (x) { return x; });
  });
  return out;
}

/**
 * Escala: inclui ou retira um nome da lista "Servidor designado" (coluna G da tabela), sem tocar nas outras colunas.
 * Testado em 29/12/2026 numa cópia da planilha, pela mesma operação da API (updateTable, campo columnProperties):
 * mudou só a lista da coluna G; nome, intervalo e cores da tabela e as demais listas ficaram iguais.
 * A aba "Início" da planilha tem um atalho feito à mão para cada nome: quem entra por aqui não ganha esse atalho lá.
 */
function plantaoEscala_(p) {
  const nome = String(p.nome || '').trim().replace(/\s+/g, ' ').slice(0, 80);
  if (nome.split(' ').length < 2) return { erro: 'Informe nome e sobrenome.' };
  const tabela = plantaoTabela_();
  if (!tabela) return { erro: 'Para alterar a escala, ative o serviço "Google Sheets API" no editor do Apps Script.' };
  const cols = tabela.columnProperties || [];
  const col = cols.filter(function (c) { return c.columnName === 'Servidor designado'; })[0];
  const cond = col && col.dataValidationRule && col.dataValidationRule.condition;
  if (!cond || cond.type !== 'ONE_OF_LIST') return { erro: 'A coluna "Servidor designado" não tem mais lista de opções. Confira a planilha.' };
  const atuais = (cond.values || []).map(function (v) { return String(v.userEnteredValue || '').trim(); });
  if (p.op === 'incluirEscala') {
    if (atuais.indexOf(nome) >= 0) return { erro: nome + ' já está na lista da planilha.' };
    cond.values = (cond.values || []).concat([{ userEnteredValue: nome }]);
  } else {
    if (atuais.indexOf(nome) < 0) return { erro: nome + ' não está na lista da planilha.' };
    const aba = plantaoAba_(), ultima = Math.max(aba.getLastRow(), PLANTAO_L1);
    const abertos = aba.getRange(PLANTAO_L1, 1, ultima - PLANTAO_L1 + 1, 10).getDisplayValues().filter(function (r) { return r[6].trim() === nome && r[1].trim() && !/^finalizad/i.test(r[7].trim()); }).length;
    if (abertos) return { erro: nome + ' ainda tem ' + abertos + ' expediente(s) em aberto. Passe-os a outra pessoa antes de retirar.' };
    cond.values = cond.values.filter(function (v) { return String(v.userEnteredValue || '').trim() !== nome; });
  }
  Sheets.Spreadsheets.batchUpdate({ requests: [{ updateTable: { table: { tableId: tabela.tableId, columnProperties: cols }, fields: 'columnProperties' } }] }, PLANTAO_ID);
  return { ok: true, total: cond.values.length };
}

const plantaoDig_ = function (v) { return String(v || '').replace(/\D/g, ''); };

/** Módulo 97 do CNJ (Res. 65/2008): confere os dois dígitos verificadores. */
function plantaoCnjOk_(d) {
  if (d.length !== 20) return false;
  const resto = function (s) { let r = 0; for (let i = 0; i < s.length; i++) r = (r * 10 + Number(s[i])) % 97; return r; };
  const n = d.slice(0, 7), dv = d.slice(7, 9), resto20 = d.slice(9);
  return 98 - resto(String(resto(String(resto(n)) + resto20.slice(0, 7))) + resto20.slice(7) + '00') === Number(dv);
}

function plantaoMascara_(d) {
  return d.slice(0, 7) + '-' + d.slice(7, 9) + '.' + d.slice(9, 13) + '.' + d.slice(13, 14) + '.' + d.slice(14, 16) + '.' + d.slice(16);
}

/** aaaa-mm-dd ou dd/mm/aaaa → dd/mm/aaaa; vazio = hoje; inválida = null. */
function plantaoData_(v) {
  const s = String(v || '').trim();
  if (!s) return Utilities.formatDate(new Date(), DESP.TZ, 'dd/MM/yyyy');
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (m) return m[3] + '/' + m[2] + '/' + m[1];
  return /^\d{2}\/\d{2}\/\d{4}$/.test(s) ? s : null;
}

/** Confere um valor contra a lista da planilha. Lista vazia (coluna sem validação) aceita qualquer texto curto. */
function plantaoEscolha_(listas, campo, valor, rotulo, obrigatorio) {
  const v = String(valor || '').trim().slice(0, 120);
  if (!v) return obrigatorio ? { erro: 'Escolha ' + rotulo + '.' } : { v: '' };
  const l = listas[campo] || [];
  if (l.length && l.indexOf(v) < 0) return { erro: 'Opção inválida em ' + rotulo + ': atualize a página e escolha de novo.' };
  return { v: v };
}

function plantao_(p) {
  const aba = plantaoAba_();
  if (p.op === 'listas') return { ok: true, listas: plantaoListas_(aba) };

  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    if (p.op === 'incluirEscala' || p.op === 'retirarEscala') return plantaoEscala_(p);
    const listas = plantaoListas_(aba);
    const ultima = Math.max(aba.getLastRow(), PLANTAO_L1);
    const dados = aba.getRange(PLANTAO_L1, 1, ultima - PLANTAO_L1 + 1, 10).getDisplayValues();

    if (p.op === 'lancar') {
      const d = plantaoDig_(p.processo);
      if (!plantaoCnjOk_(d)) return { erro: 'O número do processo não confere. Copie os 20 dígitos do sistema.' };
      const entrada = plantaoData_(p.entrada);
      if (!entrada) return { erro: 'Data de entrada em formato inválido.' };
      const campos = {};
      const pede = [['urgencia', 'o tipo de urgência'], ['magistrado', 'o magistrado'], ['setor', 'o setor'], ['servidor', 'o servidor designado'], ['situacao', 'a situação'], ['sistema', 'o sistema']];
      for (let i = 0; i < pede.length; i++) {
        const r = plantaoEscolha_(listas, pede[i][0], p[pede[i][0]], pede[i][1], true);
        if (r.erro) return r;
        campos[pede[i][0]] = r.v;
      }
      // Mesmo processo com expediente em aberto: não cria outra linha sem a pessoa confirmar que é outro pedido.
      if (!p.outroPedido) {
        for (let i = 0; i < dados.length; i++) {
          if (plantaoDig_(dados[i][1]) === d && !/^finalizad/i.test(dados[i][7].trim())) {
            return { erro: 'Este processo já tem expediente em aberto na linha ' + (PLANTAO_L1 + i) + ' da planilha. Atualize a linha existente ou marque "é outro pedido no mesmo processo".', linha: PLANTAO_L1 + i, repetido: true };
          }
        }
      }
      // Primeira linha inteiramente vazia de A a J (alguém pode estar no meio de um lançamento em outra linha).
      let livre = -1;
      for (let i = 0; i < dados.length; i++) {
        if (dados[i].every(function (c) { return !String(c).trim(); })) { livre = PLANTAO_L1 + i; break; }
      }
      if (livre < 0) livre = ultima + 1;
      if (livre > aba.getMaxRows()) return { erro: 'A planilha do plantão está sem linhas livres. Avise a chefia.' };
      const obs = String(p.obs || '').trim().slice(0, 500);
      aba.getRange(livre, 1, 1, 10).setValues([[entrada, plantaoMascara_(d), campos.urgencia, PLANTAO_COMARCA, campos.magistrado, campos.setor, campos.servidor, campos.situacao, obs, campos.sistema]]);
      SpreadsheetApp.flush();
      return { ok: true, linha: livre };
    }

    if (p.op === 'atualizar') {
      const linha = Number(p.linha), i = linha - PLANTAO_L1;
      if (!(i >= 0 && i < dados.length)) return { erro: 'Expediente não encontrado. Atualize a página.' };
      const atual = dados[i];
      // A linha pode ter mudado de lugar (alguém ordenou ou apagou): o processo tem de ser o mesmo que a pessoa viu.
      if (plantaoDig_(atual[1]) !== plantaoDig_(p.processo)) return { erro: 'A planilha mudou desde que a página foi aberta. Atualize a página e tente de novo.' };
      if (atual[3].trim() !== PLANTAO_COMARCA) return { erro: 'Pelo Portal só se altera expediente de ' + PLANTAO_COMARCA + '. Os demais, direto na planilha.' };
      const sit = plantaoEscolha_(listas, 'situacao', p.situacao, 'a situação', true);
      if (sit.erro) return sit;
      const novos = { 8: sit.v };
      if (p.obs !== undefined) novos[9] = String(p.obs || '').trim().slice(0, 500);
      const opc = [['servidor', 7, 'o servidor designado'], ['setor', 6, 'o setor']];
      for (let k = 0; k < opc.length; k++) {
        if (p[opc[k][0]] === undefined) continue;
        const r = plantaoEscolha_(listas, opc[k][0], p[opc[k][0]], opc[k][2], true);
        if (r.erro) return r;
        novos[opc[k][1]] = r.v;
      }
      Object.keys(novos).forEach(function (col) { aba.getRange(linha, Number(col)).setValue(novos[col]); });
      SpreadsheetApp.flush();
      return { ok: true, linha: linha };
    }

    return { erro: 'Operação desconhecida.' };
  } finally { lock.releaseLock(); }
}
