// =========================
// ARQUIVO: Contatos.gs
// AÇÃO: pode substituir o arquivo inteiro
// =========================

const ABA_CONTATOS_SISGEP = "Contatos";
const ABA_LISTAS_TRANSMISSAO_SISGEP = "Listas_Transmissao";
const CABECALHO_CONTATOS_SISGEP = [
  "ID",
  "Nome",
  "Telefone",
  "Telefone2",
  "Email",
  "Cidade",
  "Escola",
  "Status",
  "Tags",
  "Notas",
  "Foto",
  "DataCadastro",
  "DataAtualizacao"
];

/* ================================================================
 * HELPERS
 * ================================================================ */

/**
 * Planilha de contatos DO AMBIENTE.
 *
 * Antes devolvia sempre o mesmo ID (o de producao), nos dois ambientes: em
 * homologacao, ler e gravar contatos mexia na planilha real. A planilha
 * principal e as pastas do Drive ja trocam por ambiente; esta ficou de fora.
 *
 * Producao: o ID de sempre (PLANILHAS.CONTATOS).
 * Homologacao: SISGEP_PLANILHA_CONTATOS (Script Property) ou
 *   PLANILHAS.CONTATOS_HOMOLOGACAO (SistemaConfig.gs). Sem nenhum dos dois, ou
 *   se o configurado for o de producao, LANCA ERRO — a mesma trava de
 *   getRecursoId_ (AmbienteRecursos.gs): falha alto e diz o que configurar, em
 *   vez de gravar no acervo real em silencio. Nao existe planilha de contatos
 *   de homologacao (confirmado pelo usuario em 02/12/2026): o ID de CONTATOS e
 *   o de producao, e em homologacao o modulo fica bloqueado por desenho. O
 *   modulo tambem nao esta em uso e as funcoes publicas exigem administrador.
 */
function getPlanilhaContatosId_() {
  var cfg = getPlanilhasConfig_();
  var producao = String(cfg.CONTATOS || "").trim();

  var ambiente = "producao";
  try {
    if (typeof getAmbienteAtual === "function") {
      ambiente = String(getAmbienteAtual() || "producao").toLowerCase();
    }
  } catch (e) {}
  if (ambiente !== "homologacao") return producao;

  var porPropriedade = "";
  try {
    porPropriedade = String(
      PropertiesService.getScriptProperties().getProperty("SISGEP_PLANILHA_CONTATOS") || ""
    ).trim();
  } catch (e2) {}
  var id = porPropriedade || String(cfg.CONTATOS_HOMOLOGACAO || "").trim();

  if (!id || id === producao) {
    throw new Error(
      "Contatos: BLOQUEADO. O ambiente e HOMOLOGACAO, mas a planilha de contatos " +
      (id ? "configurada e a de PRODUCAO" : "de homologacao nao esta configurada") + ". " +
      "Abrir a de producao mexeria nos contatos reais do sindicato. " +
      "Configure PLANILHAS.CONTATOS_HOMOLOGACAO (SistemaConfig.gs) ou a Script " +
      "Property SISGEP_PLANILHA_CONTATOS com o ID da planilha de contatos de homologacao."
    );
  }
  return id;
}

/**
 * Porta unica do modulo de Contatos: so ADMINISTRADOR com sessao, ou o dono do
 * projeto rodando no editor (sem token).
 *
 * As funcoes publicas deste arquivo eram alcancaveis por google.script.run e
 * nenhuma checava sessao: qualquer chamada gravava ou lia nome, telefone,
 * e-mail, escola e notas (t153 mostrou uma chamada anonima gravando um contato).
 * O modulo nao esta em uso (confirmado pelo usuario em 02/12/2026) e por isso
 * ficou no projeto, fechado, em vez de apagado. Menor privilegio: quando
 * alguem voltar a usa-lo, abrir a porta e uma decisao, nao um acidente.
 *
 * Chamar ANTES do try de cada funcao: dentro dele a recusa seria capturada e
 * viraria um retorno qualquer em vez de um erro.
 */
function contatosExigirAdmin_(tokenSessao, rotulo) {
  exigirAdminOuSessao_(tokenSessao, "comunicacao", "Contatos - " + rotulo, true);
}

function abrirPlanilhaContatos_() {
  return SpreadsheetApp.openById(getPlanilhaContatosId_());
}

function obterAbaContatos_() {
  const ss = abrirPlanilhaContatos_();
  let aba = ss.getSheetByName(ABA_CONTATOS_SISGEP);

  if (!aba) {
    aba = ss.insertSheet(ABA_CONTATOS_SISGEP);
  }

  garantirCabecalhoContatos_(aba);
  return aba;
}

function garantirCabecalhoContatos_(aba) {
  const ultimaColunaAtual = Math.max(aba.getLastColumn(), CABECALHO_CONTATOS_SISGEP.length);

  if (aba.getLastRow() === 0) {
    aba.getRange(1, 1, 1, CABECALHO_CONTATOS_SISGEP.length).setValues([CABECALHO_CONTATOS_SISGEP]);
    aba.getRange(1, 1, 1, CABECALHO_CONTATOS_SISGEP.length).setFontWeight("bold").setBackground("#f1f5f9");
    aba.setFrozenRows(1);
    aba.autoResizeColumns(1, CABECALHO_CONTATOS_SISGEP.length);
    return;
  }

  const cabAtual = aba.getRange(1, 1, 1, ultimaColunaAtual).getValues()[0].map(function(h) {
    return String(h || "").trim();
  });

  let alterou = false;

  CABECALHO_CONTATOS_SISGEP.forEach(function(coluna, i) {
    if (String(cabAtual[i] || "").trim() !== coluna) {
      aba.getRange(1, i + 1).setValue(coluna);
      alterou = true;
    }
  });

  if (alterou) {
    aba.getRange(1, 1, 1, CABECALHO_CONTATOS_SISGEP.length).setFontWeight("bold").setBackground("#f1f5f9");
    aba.setFrozenRows(1);
    aba.autoResizeColumns(1, CABECALHO_CONTATOS_SISGEP.length);
  }
}

function obterHeaderMapContatos_(aba) {
  const headers = aba.getRange(1, 1, 1, aba.getLastColumn()).getValues()[0].map(function(h) {
    return String(h || "").trim();
  });

  const map = {};
  headers.forEach(function(h, i) {
    map[h.toLowerCase()] = i;
  });
  return map;
}

function valorSeguroContato_(valor) {
  return valor == null ? "" : String(valor).trim();
}

function gerarIdContato_() {
  return Utilities.getUuid().substring(0, 8).toUpperCase();
}

function obterDataAgoraIso_() {
  return Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd'T'HH:mm:ss");
}

function normalizarStatusContato_(status) {
  const s = String(status || "").trim().toUpperCase();
  if (s === "ATIVO" || s === "INATIVO" || s === "BLOQUEADO") return s;
  return "ATIVO";
}

function parseTagsContato_(tags) {
  if (Array.isArray(tags)) {
    return tags
      .map(function(t) { return String(t || "").trim().toLowerCase(); })
      .filter(Boolean);
  }

  return String(tags || "")
    .split(/[;,|]/)
    .map(function(t) { return String(t || "").trim().toLowerCase(); })
    .filter(Boolean);
}

function tagsParaSalvarContato_(tags) {
  return parseTagsContato_(tags).join(";");
}

function tagsParaRetornoContato_(tags) {
  return parseTagsContato_(tags);
}

function normalizarTelefoneContatoRetorno_(telefone) {
  const limpo = normalizarTelefoneBR_(telefone || "");
  return limpo ? formatarTelefoneBR_(limpo) : "";
}

function obterIndiceColuna_(headerMap, nomeColuna) {
  const chave = String(nomeColuna || "").trim().toLowerCase();
  return Object.prototype.hasOwnProperty.call(headerMap, chave) ? headerMap[chave] : -1;
}

function obterValorLinha_(linha, idx) {
  return idx > -1 ? linha[idx] : "";
}

function definirValorLinha_(linha, idx, valor) {
  if (idx > -1) linha[idx] = valor;
}

function montarObjetoContato_(linha, idx) {
  const telefoneLimpo = normalizarTelefoneBR_(obterValorLinha_(linha, idx.telefone));
  const telefone2Limpo = normalizarTelefoneBR_(obterValorLinha_(linha, idx.telefone2));

  return {
    id: valorSeguroContato_(obterValorLinha_(linha, idx.id)),
    nome: valorSeguroContato_(obterValorLinha_(linha, idx.nome)),
    telefone: telefoneLimpo ? formatarTelefoneBR_(telefoneLimpo) : "",
    telefoneLimpo: telefoneLimpo,
    telefone2: telefone2Limpo ? formatarTelefoneBR_(telefone2Limpo) : "",
    telefone2Limpo: telefone2Limpo,
    email: valorSeguroContato_(obterValorLinha_(linha, idx.email)).toLowerCase(),
    cidade: valorSeguroContato_(obterValorLinha_(linha, idx.cidade)),
    escola: valorSeguroContato_(obterValorLinha_(linha, idx.escola)),
    status: valorSeguroContato_(obterValorLinha_(linha, idx.status)) || "ATIVO",
    tags: tagsParaRetornoContato_(obterValorLinha_(linha, idx.tags)),
    notas: valorSeguroContato_(obterValorLinha_(linha, idx.notas)),
    foto: valorSeguroContato_(obterValorLinha_(linha, idx.foto)),
    dataCadastro: valorSeguroContato_(obterValorLinha_(linha, idx.dataCadastro)),
    dataAtualizacao: valorSeguroContato_(obterValorLinha_(linha, idx.dataAtualizacao))
  };
}

function obterIndicesContatos_(aba) {
  const headerMap = obterHeaderMapContatos_(aba);

  return {
    id: obterIndiceColuna_(headerMap, "ID"),
    nome: obterIndiceColuna_(headerMap, "Nome"),
    telefone: obterIndiceColuna_(headerMap, "Telefone"),
    telefone2: obterIndiceColuna_(headerMap, "Telefone2"),
    email: obterIndiceColuna_(headerMap, "Email"),
    cidade: obterIndiceColuna_(headerMap, "Cidade"),
    escola: obterIndiceColuna_(headerMap, "Escola"),
    status: obterIndiceColuna_(headerMap, "Status"),
    tags: obterIndiceColuna_(headerMap, "Tags"),
    notas: obterIndiceColuna_(headerMap, "Notas"),
    foto: obterIndiceColuna_(headerMap, "Foto"),
    dataCadastro: obterIndiceColuna_(headerMap, "DataCadastro"),
    dataAtualizacao: obterIndiceColuna_(headerMap, "DataAtualizacao")
  };
}

function validarContatoEntrada_(dados) {
  const nome = valorSeguroContato_(dados.nome);
  const telefone = normalizarTelefoneBR_(dados.telefone || "");

  if (!nome) {
    return { erro: true, mensagem: "Nome não informado." };
  }

  if (/^\d+$/.test(nome)) {
    return { erro: true, mensagem: "O nome não pode ser apenas números." };
  }

  if (!telefone) {
    return { erro: true, mensagem: "Telefone inválido." };
  }

  return { erro: false };
}

function localizarLinhaContato_(dadosPlanilha, indices, dadosBusca) {
  const id = valorSeguroContato_(dadosBusca.id);
  const nome = valorSeguroContato_(dadosBusca.nome);
  const telefone = normalizarTelefoneBR_(dadosBusca.telefone || "");
  const nomeOriginal = valorSeguroContato_(dadosBusca.nomeOriginal);
  const telefoneOriginal = normalizarTelefoneBR_(dadosBusca.telefoneOriginal || "");

  for (let i = 0; i < dadosPlanilha.length; i++) {
    const linha = dadosPlanilha[i];

    const idLinha = valorSeguroContato_(obterValorLinha_(linha, indices.id));
    const nomeLinha = valorSeguroContato_(obterValorLinha_(linha, indices.nome));
    const telefoneLinha = normalizarTelefoneBR_(obterValorLinha_(linha, indices.telefone));

    if (id && idLinha && idLinha === id) {
      return i;
    }

    if (!id && nome && telefone && nomeLinha === nome && telefoneLinha === telefone) {
      return i;
    }

    if (!id && nomeOriginal && telefoneOriginal && nomeLinha === nomeOriginal && telefoneLinha === telefoneOriginal) {
      return i;
    }
  }

  return -1;
}

/* ================================================================
 * CONTATOS
 * ================================================================ */

function adicionarContato(dados, tokenSessao) {
  contatosExigirAdmin_(tokenSessao, "adicionarContato");
  try {
    const aba = obterAbaContatos_();
    dados = dados || {};

    const validacao = validarContatoEntrada_(dados);
    if (validacao.erro) return validacao;

    const indices = obterIndicesContatos_(aba);
    const nome = valorSeguroContato_(dados.nome);
    const telefone = normalizarTelefoneBR_(dados.telefone || "");
    const telefone2 = normalizarTelefoneBR_(dados.telefone2 || "");
    const email = valorSeguroContato_(dados.email).toLowerCase();
    const cidade = valorSeguroContato_(dados.cidade);
    const escola = valorSeguroContato_(dados.escola) || cidade;
    const status = normalizarStatusContato_(dados.status);
    const tags = tagsParaSalvarContato_(dados.tags);
    const notas = valorSeguroContato_(dados.notas);
    const foto = valorSeguroContato_(dados.foto);
    const agora = obterDataAgoraIso_();

    const ultimaLinha = aba.getLastRow();
    const ultimaColuna = aba.getLastColumn();

    if (indices.nome === -1 || indices.telefone === -1) {
      return { erro: true, mensagem: 'Colunas "Nome" e/ou "Telefone" não encontradas.' };
    }

    if (ultimaLinha > 1) {
      const dadosExistentes = aba.getRange(2, 1, ultimaLinha - 1, ultimaColuna).getValues();

      const duplicado = dadosExistentes.some(function(linha) {
        const telefoneExistente = normalizarTelefoneBR_(obterValorLinha_(linha, indices.telefone));
        const emailExistente = valorSeguroContato_(obterValorLinha_(linha, indices.email)).toLowerCase();

        return (
          (telefone && telefoneExistente && telefone === telefoneExistente) ||
          (email && emailExistente && email === emailExistente)
        );
      });

      if (duplicado) {
        return { erro: true, mensagem: "Já existe um contato com esse telefone ou e-mail." };
      }
    }

    const novaLinha = new Array(ultimaColuna).fill("");

    definirValorLinha_(novaLinha, indices.id, gerarIdContato_());
    definirValorLinha_(novaLinha, indices.nome, nome);
    definirValorLinha_(novaLinha, indices.telefone, telefone);
    definirValorLinha_(novaLinha, indices.telefone2, telefone2);
    definirValorLinha_(novaLinha, indices.email, email);
    definirValorLinha_(novaLinha, indices.cidade, cidade);
    definirValorLinha_(novaLinha, indices.escola, escola);
    definirValorLinha_(novaLinha, indices.status, status);
    definirValorLinha_(novaLinha, indices.tags, tags);
    definirValorLinha_(novaLinha, indices.notas, notas);
    definirValorLinha_(novaLinha, indices.foto, foto);
    definirValorLinha_(novaLinha, indices.dataCadastro, agora);
    definirValorLinha_(novaLinha, indices.dataAtualizacao, agora);

    aba.appendRow(novaLinha);

    return { erro: false, mensagem: "Contato adicionado com sucesso." };

  } catch (e) {
    Logger.log("❌ ERRO adicionarContato: " + e.message);
    return { erro: true, mensagem: "Erro ao adicionar contato: " + e.message };
  }
}

function excluirContato(dados, tokenSessao) {
  contatosExigirAdmin_(tokenSessao, "excluirContato");
  try {
    const aba = obterAbaContatos_();
    dados = dados || {};

    const ultimaLinha = aba.getLastRow();
    const ultimaColuna = aba.getLastColumn();

    if (ultimaLinha < 2) {
      return { erro: true, mensagem: "Não há contatos para excluir." };
    }

    const indices = obterIndicesContatos_(aba);

    if (indices.nome === -1 || indices.telefone === -1) {
      return { erro: true, mensagem: "Colunas Nome/Telefone não encontradas." };
    }

    const dadosPlanilha = aba.getRange(2, 1, ultimaLinha - 1, ultimaColuna).getValues();
    const idxEncontrado = localizarLinhaContato_(dadosPlanilha, indices, dados);

    if (idxEncontrado === -1) {
      return { erro: true, mensagem: "Contato não encontrado para exclusão." };
    }

    lixeiraMover_(aba, idxEncontrado + 2, { origem: "excluirContato" });
    return { erro: false, mensagem: "Contato excluído com sucesso." };

  } catch (e) {
    Logger.log("❌ ERRO excluirContato: " + e.message);
    return { erro: true, mensagem: "Erro ao excluir contato: " + e.message };
  }
}

function atualizarContato(dados, tokenSessao) {
  contatosExigirAdmin_(tokenSessao, "atualizarContato");
  try {
    const aba = obterAbaContatos_();
    dados = dados || {};

    const validacao = validarContatoEntrada_(dados);
    if (validacao.erro) return validacao;

    const nome = valorSeguroContato_(dados.nome);
    const telefone = normalizarTelefoneBR_(dados.telefone || "");
    const telefone2 = normalizarTelefoneBR_(dados.telefone2 || "");
    const email = valorSeguroContato_(dados.email).toLowerCase();
    const cidade = valorSeguroContato_(dados.cidade);
    const escola = valorSeguroContato_(dados.escola) || cidade;
    const status = normalizarStatusContato_(dados.status);
    const tags = tagsParaSalvarContato_(dados.tags);
    const notas = valorSeguroContato_(dados.notas);
    const foto = valorSeguroContato_(dados.foto);
    const agora = obterDataAgoraIso_();

    const ultimaLinha = aba.getLastRow();
    const ultimaColuna = aba.getLastColumn();

    if (ultimaLinha < 2) {
      return { erro: true, mensagem: "Não há contatos cadastrados." };
    }

    const indices = obterIndicesContatos_(aba);

    if (indices.nome === -1 || indices.telefone === -1) {
      return { erro: true, mensagem: 'Colunas "Nome" e/ou "Telefone" não encontradas.' };
    }

    const dadosPlanilha = aba.getRange(2, 1, ultimaLinha - 1, ultimaColuna).getValues();
    const idxEncontrado = localizarLinhaContato_(dadosPlanilha, indices, dados);

    if (idxEncontrado === -1) {
      return { erro: true, mensagem: "Contato não encontrado para atualização." };
    }

    for (let i = 0; i < dadosPlanilha.length; i++) {
      if (i === idxEncontrado) continue;

      const linha = dadosPlanilha[i];
      const telefoneLinha = normalizarTelefoneBR_(obterValorLinha_(linha, indices.telefone));
      const emailLinha = valorSeguroContato_(obterValorLinha_(linha, indices.email)).toLowerCase();

      if ((telefone && telefoneLinha && telefone === telefoneLinha) ||
          (email && emailLinha && email === emailLinha)) {
        return { erro: true, mensagem: "Já existe outro contato com esse telefone ou e-mail." };
      }
    }

    const numeroLinha = idxEncontrado + 2;

    definirValorLinha_(dadosPlanilha[idxEncontrado], indices.nome, nome);
    definirValorLinha_(dadosPlanilha[idxEncontrado], indices.telefone, telefone);
    definirValorLinha_(dadosPlanilha[idxEncontrado], indices.telefone2, telefone2);
    definirValorLinha_(dadosPlanilha[idxEncontrado], indices.email, email);
    definirValorLinha_(dadosPlanilha[idxEncontrado], indices.cidade, cidade);
    definirValorLinha_(dadosPlanilha[idxEncontrado], indices.escola, escola);
    definirValorLinha_(dadosPlanilha[idxEncontrado], indices.status, status);
    definirValorLinha_(dadosPlanilha[idxEncontrado], indices.tags, tags);
    definirValorLinha_(dadosPlanilha[idxEncontrado], indices.notas, notas);
    definirValorLinha_(dadosPlanilha[idxEncontrado], indices.foto, foto);
    definirValorLinha_(dadosPlanilha[idxEncontrado], indices.dataAtualizacao, agora);

    aba.getRange(numeroLinha, 1, 1, ultimaColuna).setValues([dadosPlanilha[idxEncontrado]]);

    return { erro: false, mensagem: "Contato atualizado com sucesso." };

  } catch (e) {
    Logger.log("❌ ERRO atualizarContato: " + e.message);
    return { erro: true, mensagem: "Erro ao atualizar contato: " + e.message };
  }
}

function buscarContatos(tokenSessao) {
  contatosExigirAdmin_(tokenSessao, "buscarContatos");
  return contatosListarTodos_();
}

/** Corpo de buscarContatos, sem a porta: quem chama aqui ja passou por uma. */
function contatosListarTodos_() {
  try {
    const aba = obterAbaContatos_();

    const ultimaLinha = aba.getLastRow();
    const ultimaColuna = aba.getLastColumn();

    if (ultimaLinha < 2) {
      return [];
    }

    const indices = obterIndicesContatos_(aba);

    if (indices.nome === -1 || indices.telefone === -1) {
      throw new Error('Colunas "Nome" e/ou "Telefone" não encontradas.');
    }

    return aba.getRange(2, 1, ultimaLinha - 1, ultimaColuna).getValues()
      .map(function(linha) {
        return montarObjetoContato_(linha, indices);
      })
      .filter(function(c) {
        return c.nome || c.telefone || c.cidade || c.escola || c.email;
      })
      .sort(function(a, b) {
        return String(a.nome || "").localeCompare(String(b.nome || ""), "pt-BR", {
          sensitivity: "base"
        });
      });

  } catch (e) {
    Logger.log("❌ ERRO buscarContatos: " + e.message);
    throw new Error("Erro em buscarContatos: " + e.message);
  }
}

/* ================================================================
 * EXTRAS PARA A NOVA TELA DE COMUNICAÇÃO
 * ================================================================ */

function buscarContatosFiltrados(filtros, tokenSessao) {
  contatosExigirAdmin_(tokenSessao, "buscarContatosFiltrados");
  try {
    filtros = filtros || {};

    const termo = String(filtros.termo || "").trim().toLowerCase();
    const escola = String(filtros.escola || "").trim().toLowerCase();
    const status = String(filtros.status || "").trim().toUpperCase();
    const tag = String(filtros.tag || "").trim().toLowerCase();

    let contatos = contatosListarTodos_();

    contatos = contatos.filter(function(c) {
      let ok = true;

      if (termo) {
        const base = [
          c.nome,
          c.telefone,
          c.telefone2,
          c.telefoneLimpo,
          c.telefone2Limpo,
          c.email,
          c.cidade,
          c.escola,
          c.status,
          (c.tags || []).join(" "),
          c.notas
        ].join(" ").toLowerCase();

        ok = ok && base.indexOf(termo) > -1;
      }

      if (escola) {
        ok = ok && String(c.escola || "").trim().toLowerCase() === escola;
      }

      if (status) {
        ok = ok && String(c.status || "").trim().toUpperCase() === status;
      }

      if (tag) {
        ok = ok && (c.tags || []).map(function(t) {
          return String(t || "").toLowerCase();
        }).indexOf(tag) > -1;
      }

      return ok;
    });

    return {
      erro: false,
      total: contatos.length,
      contatos: contatos
    };

  } catch (e) {
    Logger.log("❌ ERRO buscarContatosFiltrados: " + e.message);
    return {
      erro: true,
      mensagem: "Erro ao buscar contatos filtrados: " + e.message,
      total: 0,
      contatos: []
    };
  }
}

function obterDashboardContatos(tokenSessao) {
  contatosExigirAdmin_(tokenSessao, "obterDashboardContatos");
  try {
    const contatos = contatosListarTodos_();
    const seteDiasAtras = new Date();
    seteDiasAtras.setDate(seteDiasAtras.getDate() - 7);

    const total = contatos.length;
    const ativos = contatos.filter(function(c) {
      return String(c.status || "").toUpperCase() === "ATIVO";
    }).length;

    const escolasUnicas = {};
    contatos.forEach(function(c) {
      const nomeEscola = String(c.escola || "").trim();
      if (nomeEscola) escolasUnicas[nomeEscola] = true;
    });

    const recentes = contatos.filter(function(c) {
      if (!c.dataCadastro) return false;
      const d = new Date(c.dataCadastro);
      return !isNaN(d.getTime()) && d >= seteDiasAtras;
    }).length;

    return {
      erro: false,
      total: total,
      ativos: ativos,
      escolas: Object.keys(escolasUnicas).length,
      recentes: recentes
    };

  } catch (e) {
    Logger.log("❌ ERRO obterDashboardContatos: " + e.message);
    return {
      erro: true,
      mensagem: "Erro ao obter dashboard: " + e.message,
      total: 0,
      ativos: 0,
      escolas: 0,
      recentes: 0
    };
  }
}

function obterContatoPorId(id, tokenSessao) {
  contatosExigirAdmin_(tokenSessao, "obterContatoPorId");
  try {
    const idBusca = String(id || "").trim();
    if (!idBusca) {
      return { erro: true, mensagem: "ID não informado." };
    }

    const contatos = contatosListarTodos_();
    const contato = contatos.find(function(c) {
      return String(c.id || "").trim() === idBusca;
    });

    if (!contato) {
      return { erro: true, mensagem: "Contato não encontrado." };
    }

    return { erro: false, contato: contato };

  } catch (e) {
    Logger.log("❌ ERRO obterContatoPorId: " + e.message);
    return { erro: true, mensagem: "Erro ao obter contato: " + e.message };
  }
}


/**
 * Guarda no Contatos_LIXEIRA as linhas que a reescrita vai descartar.
 *
 * Existe porque `excluirContatos` não apaga linha a linha: ele reescreve a
 * aba. Não há índice de linha para passar a lixeiraMover_, então as linhas
 * são gravadas direto, com os mesmos metadados que lixeiraMover_ grava.
 */
function contatosGuardarNaLixeira_(aba, linhasRemovidas) {
  if (!linhasRemovidas || !linhasRemovidas.length) return 0;

  const shLix = lixeiraAba_(aba);
  const quem  = lixeiraQuem_({});
  const agora = new Date();
  const destino = shLix.getLastRow() + 1;

  const paraGravar = linhasRemovidas.map(function (linha) {
    return linha.concat([
      Utilities.getUuid(), agora, quem,
      "Exclusão em lote de contatos", aba.getName() + " · excluirContatos"
    ]);
  });

  shLix.getRange(destino, 1, paraGravar.length, paraGravar[0].length)
       .setValues(paraGravar);

  /* Confere ANTES de a reescrita apagar a origem — mesma ordem de
     lixeiraMover_, pelo mesmo motivo. */
  SpreadsheetApp.flush();
  if (shLix.getLastRow() < destino + paraGravar.length - 1) {
    throw new Error("a cópia não foi confirmada em " + shLix.getName());
  }
  return paraGravar.length;
}

function excluirContatos(ids, tokenSessao) {
  contatosExigirAdmin_(tokenSessao, "excluirContatos");
  try {
    ids = Array.isArray(ids) ? ids.map(function(id) {
      return String(id || "").trim();
    }).filter(Boolean) : [];

    if (!ids.length) {
      return { erro: true, mensagem: "Nenhum contato informado para exclusão." };
    }

    const aba = obterAbaContatos_();
    const ultimaLinha = aba.getLastRow();
    const ultimaColuna = aba.getLastColumn();

    if (ultimaLinha < 2) {
      return { erro: false, mensagem: "Nenhum registro para excluir.", excluidos: 0 };
    }

    const indices = obterIndicesContatos_(aba);
    const dados = aba.getRange(2, 1, ultimaLinha - 1, ultimaColuna).getValues();

    const mantidos = [];
    const removidos = [];
    let excluidos = 0;

    dados.forEach(function(linha) {
      const idLinha = valorSeguroContato_(obterValorLinha_(linha, indices.id));
      if (ids.indexOf(idLinha) > -1) {
        excluidos++;
        removidos.push(linha);
      } else {
        mantidos.push(linha);
      }
    });

    /* ── ESTE CASO NÃO USA deleteRow, E POR ISSO PASSOU DESPERCEBIDO ──────
       Aqui a exclusão acontece por REESCRITA: limpa a aba e grava de volta
       só os `mantidos`. O `deleteRows` mais abaixo é só aparar sobra de
       linha, não é a exclusão.

       Ou seja: uma varredura por `deleteRow` classificaria este ponto como
       inofensivo, e ele apaga contato do cadastro tão definitivamente
       quanto os outros. As linhas removidas vão para a lixeira ANTES da
       reescrita — depois dela não haveria mais o que copiar.

       O teto de lote vale igual (REGRAS_NEGOCIO.LIMITE_EXCLUSAO_POR_LOTE):
       recusa acima do limite, sem apagar nada. */
    if (removidos.length) {
      const teto = (typeof lixeiraLimiteLote_ === "function") ? lixeiraLimiteLote_() : 50;
      if (removidos.length > teto) {
        return {
          erro: true,
          mensagem: "Foram selecionados " + removidos.length + " contatos, e o limite " +
                    "por lote é " + teto + ". NADA foi excluído — faça em lotes menores.",
          excluidos: 0
        };
      }
      try {
        contatosGuardarNaLixeira_(aba, removidos);
      } catch (eLix) {
        return {
          erro: true,
          mensagem: "Não consegui guardar os contatos na lixeira: " + eLix.message +
                    " NADA foi excluído.",
          excluidos: 0
        };
      }
    }

    aba.getRange(2, 1, Math.max(ultimaLinha - 1, 1), ultimaColuna).clearContent();

    if (mantidos.length) {
      aba.getRange(2, 1, mantidos.length, ultimaColuna).setValues(mantidos);
    }

    const ultimaNecessaria = mantidos.length + 1;
    const excesso = aba.getLastRow() - ultimaNecessaria;
    if (excesso > 0) {
      aba.deleteRows(ultimaNecessaria + 1, excesso);
    }

    return {
      erro: false,
      mensagem: excluidos + " contato(s) excluído(s) com sucesso.",
      excluidos: excluidos
    };

  } catch (e) {
    Logger.log("❌ ERRO excluirContatos: " + e.message);
    return {
      erro: true,
      mensagem: "Erro ao excluir contatos: " + e.message
    };
  }
}

/* ================================================================
 * LISTAS DE TRANSMISSÃO
 * ================================================================ */

function listarListasTransmissao(tokenSessao) {
  contatosExigirAdmin_(tokenSessao, "listarListasTransmissao");
  try {
    const ss = SpreadsheetApp.openById(getPlanilhaContatosId_());
    const aba = ss.getSheetByName(ABA_LISTAS_TRANSMISSAO_SISGEP);

    if (!aba) {
      return [];
    }

    const ultimaLinha = aba.getLastRow();
    const ultimaColuna = aba.getLastColumn();

    if (ultimaLinha < 2) {
      return [];
    }

    return aba.getRange(2, 1, ultimaLinha - 1, ultimaColuna).getValues()
      .map(function(linha) {
        return {
          nome: String(linha[0] || "").trim(),
          telefones: String(linha[1] || "").trim(),
          quantidade: Number(linha[2] || 0),
          escolas: String(linha[3] || "").trim()
        };
      })
      .filter(function(l) {
        return l.nome && l.telefones;
      });

  } catch (e) {
    Logger.log("❌ ERRO listarListasTransmissao: " + e.message);
    throw new Error("Erro ao listar listas: " + e.message);
  }
}

function listarListasTransmissaoDisponiveis(tokenSessao) {
  contatosExigirAdmin_(tokenSessao, "listarListasTransmissaoDisponiveis");
  try {
    const ss = SpreadsheetApp.openById(getPlanilhaContatosId_());
    const aba = ss.getSheetByName(ABA_LISTAS_TRANSMISSAO_SISGEP);

    if (!aba) {
      throw new Error('Aba "Listas_Transmissao" não encontrada.');
    }

    const ultimaLinha = aba.getLastRow();
    const ultimaColuna = aba.getLastColumn();

    if (ultimaLinha < 2) {
      return [];
    }

    const dados = aba.getRange(1, 1, ultimaLinha, ultimaColuna).getValues();
    const cab = dados[0].map(function(h) {
      return String(h || "").trim().toLowerCase();
    });

    const idxNome = cab.findIndex(function(h) {
      return h === "nome_lista" || h === "lista" || h === "nome da lista";
    });

    const idxTelefones = cab.findIndex(function(h) {
      return h === "telefones" || h === "números" || h === "numeros";
    });

    const idxQtd = cab.findIndex(function(h) {
      return h === "qtd_contatos" || h === "quantidade" || h === "qtd";
    });

    const idxEscolas = cab.findIndex(function(h) {
      return h === "escolas" || h === "escola";
    });

    if (idxNome === -1 || idxTelefones === -1) {
      throw new Error('Colunas da aba "Listas_Transmissao" não encontradas.');
    }

    return dados.slice(1).map(function(linha) {
      const nome = String(linha[idxNome] || "").trim();
      const telefonesTexto = String(linha[idxTelefones] || "").trim();
      const escolas = idxEscolas > -1 ? String(linha[idxEscolas] || "").trim() : "";
      const listaTelefones = telefonesTexto
        ? telefonesTexto.split(",").map(function(t) { return String(t || "").trim(); }).filter(Boolean)
        : [];
      const quantidade = idxQtd > -1 ? Number(linha[idxQtd] || 0) : listaTelefones.length;

      return {
        nome: nome,
        telefones: telefonesTexto,
        quantidade: quantidade || listaTelefones.length,
        escolas: escolas,
        primeirosTelefones: listaTelefones.slice(0, 15)
      };
    }).filter(function(item) {
      return item.nome;
    });

  } catch (e) {
    Logger.log("❌ ERRO listarListasTransmissaoDisponiveis: " + e.message);
    throw new Error("Erro ao listar listas disponíveis: " + e.message);
  }
}

function organizarListasWhatsApp(tokenSessao) {
  contatosExigirAdmin_(tokenSessao, "organizarListasWhatsApp");
  try {
    const ss = SpreadsheetApp.openById(getPlanilhaContatosId_());
    const abaContatos = obterAbaContatos_();

    let abaListas = ss.getSheetByName(ABA_LISTAS_TRANSMISSAO_SISGEP);

    if (!abaListas) {
      abaListas = ss.insertSheet(ABA_LISTAS_TRANSMISSAO_SISGEP);
    } else {
      abaListas.clearContents();
    }

    const ultimaLinha = abaContatos.getLastRow();
    const ultimaColuna = abaContatos.getLastColumn();

    if (ultimaLinha < 2) {
      throw new Error("Não há contatos suficientes para gerar listas.");
    }

    const indices = obterIndicesContatos_(abaContatos);

    if (indices.nome === -1 || indices.telefone === -1 || indices.escola === -1) {
      throw new Error('Colunas "Nome", "Telefone" e/ou "Escola" não encontradas.');
    }

    const dados = abaContatos.getRange(2, 1, ultimaLinha - 1, ultimaColuna).getValues();

    const contatosValidos = dados.map(function(linha) {
      let telefone = String(obterValorLinha_(linha, indices.telefone) || "").replace(/\D/g, "");
      const status = String(obterValorLinha_(linha, indices.status) || "ATIVO").trim().toUpperCase();

      if (telefone.startsWith("55") && telefone.length > 11) {
        telefone = telefone.substring(2);
      }

      return {
        nome: String(obterValorLinha_(linha, indices.nome) || "").trim(),
        telefone: telefone,
        escola: String(obterValorLinha_(linha, indices.escola) || "").trim(),
        status: status
      };
    }).filter(function(c) {
      return c.nome && c.telefone && c.status !== "BLOQUEADO" && c.status !== "INATIVO";
    });

    if (!contatosValidos.length) {
      throw new Error("Nenhum contato válido encontrado.");
    }

    const listas = [];

    for (let i = 0; i < contatosValidos.length; i += 256) {
      const bloco = contatosValidos.slice(i, i + 256);
      const nomeLista = "Lista " + String(listas.length + 1).padStart(2, "0");
      const numeros = bloco.map(function(c) {
        return "55" + c.telefone;
      }).join(",");

      const escolasUnicas = Array.from(new Set(
        bloco.map(function(c) { return String(c.escola || "").trim(); }).filter(Boolean)
      )).join(", ");

      listas.push([nomeLista, numeros, bloco.length, escolasUnicas]);
    }

    abaListas.getRange(1, 1, 1, 4).setValues([["Nome_Lista", "Telefones", "Qtd_Contatos", "Escolas"]]);

    if (listas.length) {
      abaListas.getRange(2, 1, listas.length, 4).setValues(listas);
    }

    abaListas.autoResizeColumns(1, 4);

    return {
      erro: false,
      mensagem: "Listas geradas com sucesso.",
      totalListas: listas.length,
      totalContatos: contatosValidos.length
    };

  } catch (e) {
    Logger.log("❌ ERRO organizarListasWhatsApp: " + e.message);
    return { erro: true, mensagem: e.message };
  }
}

function buscarListaWhatsApp(nomeLista, tokenSessao) {
  contatosExigirAdmin_(tokenSessao, "buscarListaWhatsApp");
  const aba = SpreadsheetApp.openById(getPlanilhaContatosId_()).getSheetByName(ABA_LISTAS_TRANSMISSAO_SISGEP);

  if (!aba) {
    return "";
  }

  const dados = aba.getDataRange().getValues();

  for (let i = 1; i < dados.length; i++) {
    if (String(dados[i][0] || "").trim() === String(nomeLista || "").trim()) {
      return dados[i][1] || "";
    }
  }

  return "";
}