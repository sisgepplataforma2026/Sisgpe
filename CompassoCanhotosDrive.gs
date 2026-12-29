/**
 * CANHOTOS DA URNA — A PLANILHA VEM DO DRIVE SOZINHA (15/12/2026).
 *
 * Usuário: "ao invés de eu anexar a planilha dentro do SISGEP, ele já busca lá no Drive a planilha
 * atualizada"; desenho aprovado ("Pode implementar"). Lê a planilha de respostas do formulário — por
 * padrão "Festa no Compasso da Vida 2026 – SindEducação-ES🎁 (respostas)", a de ~610 inscrições
 * (conferida com o usuário em 15/12/2026; a outra, mais antiga, parou em 19/10) — e passa pela MESMA
 * regra de sempre, compassoCanhotos_montar_ (repetido por CPF ou nome fica fora, termo recusado fica
 * fora), sem alterá-la. Só LÊ a planilha; nada é gravado nela.
 *
 * Linha sem data e hora (digitada à mão, ~24 na planilha real): numerada no FIM, depois de quem se
 * inscreveu pelo formulário, na ordem da planilha — "a numeração é continuação" (usuário). Sem isto a
 * ordenação misturava data com posição da linha e o número mudava quando a planilha era reordenada.
 * Feito aqui, na cópia lida, e não na função de numeração (REGRA Nº -3).
 * Teste: t355.
 */
var CANH_PLANILHA_PADRAO = '1UdsJBtcReWgotFFjw0Lp4dTho9MoUsM_W1dL85i2PeQ';
var CANH_PROP_PLANILHA = 'CANHOTOS_PLANILHA_ID';
var CANH_PROP_ULTIMA = 'CANHOTOS_ULTIMA_LEITURA';

function compassoCanhotos_lerDrive(tokenSessao) {
  exigirAdminOuSessao_(tokenSessao, 'eventos', 'Compasso — canhotos (planilha do Drive)', false);
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty(CANH_PROP_PLANILHA) || CANH_PLANILHA_PADRAO;
  var lido;
  try { lido = compassoImp_abrir_({ url: id }, ''); }
  catch (e) { return { ok: false, erro: 'Não consegui abrir a planilha do Drive: ' + e.message }; }
  var sem = compassoCanhotos_semDataNoFim_(lido.grid);
  var r = compassoCanhotos_montar_(sem.grid);
  if (!r.ok) return r;
  r.aba = lido.nomeAba;
  r.abas = lido.abas;
  if (sem.itens.length) {
    r.avisos.push({ tipo: 'sem_data', itens: sem.itens, texto: sem.itens.length +
      ' inscrição(ões) sem data e hora (digitadas à mão) — numeradas no fim, depois de quem se inscreveu pelo formulário, na ordem da planilha.' });
  }
  var fmt = function (d) { return Utilities.formatDate(d, 'America/Sao_Paulo', "dd/MM/yyyy 'às' HH:mm"); };
  var nome = '', alterada = '';
  try { var f = DriveApp.getFileById(id); nome = f.getName(); alterada = fmt(f.getLastUpdated()); } catch (e2) { /* só o rótulo */ }
  var agora = fmt(new Date()), total = r.participantes.length, ant = null;
  try { ant = JSON.parse(props.getProperty(CANH_PROP_ULTIMA) || 'null'); } catch (e3) { ant = null; }
  r.planilha = { id: id, nome: nome || 'Planilha do Drive', alteradaEm: alterada, lidaEm: agora,
                 url: 'https://docs.google.com/spreadsheets/d/' + id + '/edit' };
  r.novos = ant && ant.id === id && total > ant.total ? { quantos: total - ant.total, desde: ant.em } : null;
  props.setProperty(CANH_PROP_ULTIMA, JSON.stringify({ id: id, total: total, em: agora }));
  return r;
}

/** "Trocar planilha": guarda o link de outra planilha (só se a conta do SISGEP consegue abri-la) e já lê. */
function compassoCanhotos_trocarPlanilha(link, tokenSessao) {
  exigirAdminOuSessao_(tokenSessao, 'eventos', 'Compasso — canhotos (trocar planilha)', false);
  var id = compasso_importarIdDaPlanilha_(link);
  if (!/^[A-Za-z0-9_-]{20,}$/.test(id)) return { ok: false, erro: 'Não reconheci esse link de planilha.' };
  try { SpreadsheetApp.openById(id); }
  catch (e) { return { ok: false, erro: 'A conta do SISGEP não consegue abrir essa planilha: ' + e.message }; }
  var props = PropertiesService.getScriptProperties();
  props.setProperty(CANH_PROP_PLANILHA, id);
  props.deleteProperty(CANH_PROP_ULTIMA);
  return compassoCanhotos_lerDrive(tokenSessao);
}

/**
 * Cópia da aba em que a linha sem data e hora ganha um instante DEPOIS do último inscrito, na ordem da
 * planilha. A planilha não é tocada. Devolve { grid, itens:[{linha,nome}] }.
 */
function compassoCanhotos_semDataNoFim_(grid) {
  grid = grid || [];
  var cab = grid[0] || [];
  var iData = compassoCanhotos_colunaQueContem_(cab.map(compasso_normalizarTexto_), ['carimbo', 'data/hora', 'timestamp']);
  var m = compasso_importarMapear_(cab).mapa;
  if (iData < 0 || m.nome === undefined || grid.length < 2) return { grid: grid, itens: [] };
  var nomeCab = compasso_normalizarTexto_(cab[m.nome]), max = 0, sem = [];
  for (var i = 1; i < grid.length; i++) {
    var l = grid[i] || [], t = compassoCanhotos_instante_(l[iData]);
    var nm = compasso_normalizarTexto_(l[m.nome]);
    if (t) max = Math.max(max, t);
    else if (nm && nm !== nomeCab) sem.push(i);
  }
  if (!sem.length) return { grid: grid, itens: [] };
  var novo = grid.map(function (l) { return (l || []).slice(); });
  sem.forEach(function (i, k) { novo[i][iData] = new Date(max + (k + 1) * 1000); });
  return { grid: novo, itens: sem.map(function (i) { return { linha: i + 1, nome: compassoCanhotos_nome_(novo[i][m.nome]) }; }) };
}
