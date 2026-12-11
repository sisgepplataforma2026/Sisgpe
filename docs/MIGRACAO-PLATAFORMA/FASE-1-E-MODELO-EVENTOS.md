# Migração de plataforma — Fase 1 (fundação) e modelo de dados de Eventos/Ingressos

> **Estado: PROPOSTA PARA APROVAÇÃO. Nenhum código foi escrito** (REGRA Nº 0.5).
> Escrita em 03/12/2026, a partir das decisões do usuário nesta conversa e da leitura do código da
> homologação (`integracao/sisgep-homologacao`, `ad904d1`). Onde algo foi **lido do código**, está
> dito; onde é **proposta ou inferência**, está dito. O que não pude ver (volumes reais, propriedades
> do script, conteúdo do Firestore) está em "O que ainda não sei".

> **Atualização de 03/12/2026 — o tamanho do Apps Script deixou de ser o motivo.** O deploy já envia um pacote enxuto (desde 24/11): 7,6 MB contra 9,9 MB de fonte, com ~2,27 MB de folga. Eu havia tratado o limite como urgente por ter medido o fonte. **Continuam valendo** os outros motivos da migração: segurança (autenticação e função pública), banco de dados de verdade, isolamento real de ambiente e a possibilidade de comercializar. **O ritmo da migração passa a ser uma escolha, não uma urgência.**

## 1. Decisões já tomadas (pelo usuário, nesta conversa)

| Decisão | Fonte |
|---|---|
| Migrar de plataforma, de forma gradual, sem parar o que funciona | "vale a pena a gente começar a fazer essa migração" |
| Trabalhar **primeiro na homologação**, depois produção | "a gente faça em homologação, ajuste ele e depois migra para a produção" |
| Em uso hoje: **Documentos (Ofícios)** diário, **Voucher**, **Eventos** em uso parcial; os demais em melhoria contínua; a **Caixa de E-mails** estava em construção, não em uso | mensagens de 02-03/12 |
| A Caixa de E-mails **nasce na plataforma nova**, não se migra | proposta aprovada ("sim") |
| Ordem: Eventos/Ingressos → Voucher → Documentos (Ofícios, por último) | proposta aprovada ("sim") |
| O Apps Script atual fica **intacto** até cada corte (REGRA Nº -3) | proposta aprovada |
| Teste se faz com a **escola de teste**, para nunca enviar nada às outras escolas | mensagem de 02/12 |

Arquitetura aprovada, nas cinco camadas: **Design System → Apresentação (Firebase Hosting) → Aplicação (Node/TypeScript no Cloud Run, um serviço por domínio) → Serviços compartilhados (login com perfis, e-mail, PDF, auditoria, configuração por ambiente) → Dados (Firestore, com camada de acesso trocável)**.

## 2. Fase 1 — a fundação

### 2.1 Objetivo
Ter, **só em homologação**, uma base sobre a qual qualquer módulo possa ser construído sem repetir os defeitos que a auditoria achou: função pública sem guarda, ambiente que não isola, e-mail que sai para quem não deve, dado sem trilha. **A Fase 1 não migra nenhum módulo.** Prova a plataforma com uma fatia fina.

### 2.2 O que a Fase 1 entrega

| # | Entregável | Por quê (achado da auditoria que ele fecha) |
|---|---|---|
| 1 | **Três ambientes separados** (desenvolvimento, homologação, produção), cada um com o seu projeto, banco e segredos | O isolamento hoje depende de uma propriedade (`SISGEP_AMBIENTE`) e de a pessoa lembrar; o ID de produção já apareceu escrito em 4 arquivos |
| 2 | **Login real** (conta Google) com **perfis**: administrador, presidência (por link), portaria (leitor) | Hoje o token de sessão fica numa propriedade do script, e uma função de diagnóstico chegou a devolvê-lo |
| 3 | **Tudo negado por padrão**: nenhuma rota responde sem credencial, e **um teste automatizado prova isso** | 189 funções públicas devolviam conteúdo sem login |
| 4 | **Regra da escola de teste**: fora da produção, **todo e-mail e WhatsApp vai só para a escola de teste**, imposto no serviço de envio (não em cada módulo) | 31 de 43 envios diretos de e-mail não checavam ambiente |
| 5 | **Trilha de auditoria** obrigatória em toda escrita: quem, quando, o quê | Só 27% das funções que gravam chegavam a uma trilha |
| 6 | **Deploy manual por GitHub Actions**, com `conferir` (não escreve nada) e `publicar`, como já é hoje; promoção homologação → produção explícita | Mantém o modo de trabalho atual |
| 7 | **Custo sob controle**: alerta de orçamento desde o primeiro dia e medição de leituras/gravações (o projeto já faz isso no Compasso) | Custo não é zero; precisa ser visível |
| 8 | **Design System** como pacote (tokens e componentes de `OficiosStyles.html`) | centenas de cores avulsas e mais de mil `!important` (medido numa base anterior, setembro) |
| 9 | **Fatia fina de ponta a ponta**: ler a lista de Eventos pela API, com login, na tela, em homologação | Prova a plataforma antes de gastar o esforço dos módulos |

### 2.3 O que NÃO entra na Fase 1
Nenhuma tela de módulo, nenhuma migração de dado real, nenhum e-mail real, nenhum deploy em produção, e **nenhuma alteração no Apps Script** (REGRA Nº -3).

### 2.4 Critérios de aceite (cada um verificável por teste ou prova)

1. Um visitante **sem credencial** recebe recusa em **todas** as rotas (teste que percorre a lista de rotas).
2. Em homologação, **nenhum e-mail sai para endereço fora da escola de teste** (teste que tenta o contrário e falha).
3. Toda escrita grava ator e hora (teste de auditoria).
4. `conferir` não altera nada; `publicar` exige confirmação explícita.
5. O alerta de orçamento existe e foi disparado de teste uma vez.
6. A fatia fina funciona em homologação, e o mesmo código sobe em produção **sem mudar uma linha** (só a configuração).
7. Nenhum segredo no repositório (o repositório atual é **público**: ver §5).

### 2.5 Propostas técnicas (podem mudar com a sua decisão)
- **Região:** São Paulo (`southamerica-east1`), pela proximidade e pela LGPD.
- **Estrutura:** repositório **novo e privado** para a plataforma, separado do Apps Script, que continua onde está.
- **Banco:** Firestore, com **camada de acesso** (repositório) para não prender o código ao banco.
- **Identificadores:** todo registro leva `organizacaoId` desde já. Custa pouco agora e evita refazer se o sistema for comercializado.
- **Testes:** emulador local do Firebase, e a suíte rodando no CI como hoje.

### 2.6 Riscos da Fase 1
| Risco | Mitigação |
|---|---|
| Gmail das contas `@gmail.com` (não Workspace) exige autorização por conta para ler/enviar por fora do Apps Script | Fase 1 só **registra** o envio (não envia de verdade); o envio real entra com o módulo que o precisa |
| Cobrança na nuvem exige conta de faturamento | Alerta de orçamento antes de qualquer uso |
| Esforço maior que o estimado | A fatia fina mede o ritmo real antes de comprometer os módulos |

## 3. Modelo de dados — Eventos/Ingressos

### 3.1 Princípios (vêm do desenho aprovado de Eventos, `docs/EVENTOS-ARQUITETURA.md`)
1. **A bilheteria é a verdade** sobre ingresso emitido, cancelado e lido na entrada. O SISGEP guarda só o que precisa para desenhar o cartão e registrar que enviou. Nada de "segunda verdade" sobre quem entrou.
2. **Estado é campo, transição é registro.** A situação da inscrição é um campo; cada mudança grava uma linha de histórico (quem, quando, motivo). Isso dá a trilha e a coluna "Situação" completa.
3. **Duplicidade avisa e deixa confirmar** (como no ofício), e a unicidade por pessoa e evento é garantida pelo banco, não por uma tela.
4. **Privacidade:** capacidade e contagens não saem na rota pública; CPF só em rotas de administrador, e em listas aparece mascarado.
5. **Gerar e enviar são dois atos:** o envio passa por fila com `PENDENTE / ENVIADO / FALHA`. É o que hoje falta no ingresso.

### 3.2 Entidades

Todas levam `organizacaoId`, `criadoEm`, `atualizadoEm`, `criadoPor`, `atualizadoPor`.

**Evento** *(lido: `EventosDominioV2.gs`, quase 1:1)*
| Campo | Observação |
|---|---|
| `eventoId`, `tipo` (FESTA · BINGO · OUTRO), `eventoVinculadoId` | um bingo pode ser avulso ou ligado a uma festa |
| `nome`, `edicao`, `ano`, `logoUrl`, `imagemCapaUrl`, `descricao` | identidade |
| `dataEvento`, `horaAbertura`, `horaInicio`, `horaEncerramento`, `localNome`, `endereco`, `orientacoes`, `informacoesImportantes` | informações gerais |
| `capacidade` | propriedade do evento, **não** indicador; nunca na rota pública |
| `status` (RASCUNHO · PROGRAMADO · INSCRICOES_ABERTAS · INSCRICOES_ENCERRADAS · EM_ANDAMENTO · ENCERRADO · CANCELADO), `motivoSituacao` | motivo obrigatório ao cancelar |

**Inscrição** *(lido em `EventosInscricaoPublica.gs`; estados: desenho aprovado)*
| Campo | Observação |
|---|---|
| `inscricaoId`, `eventoId` | |
| `nome`, `cpf`, `rg`, `email`, `whatsapp`, `cidade`, `escola`, `escolaId` | `escolaId` aponta para o cadastro de Escolas, sem duplicar |
| `categoria` | ASSOCIADO · ACOMPANHANTE_ASSOCIADO · CONVIDADO (as três decididas em 27/11/2026; o `CLAUDE.md` diz que essa mudança ainda **não foi publicada**: confirmar no código ao implementar) |
| `origem` | INSCRICAO_PUBLICA · IMPORTACAO · MANUAL |
| `situacaoAssociado` | resultado da conferência com a base de associados |
| `situacao` | A_ANALISAR · PENDENTE · VALIDADA_SEM_INGRESSO · INGRESSO_A_ENVIAR · CONFIRMADA · REPROVADA · CANCELADA · LISTA_ESPERA |
| `termoVersao`, `termoHash`, `termoAceitoEm` | aceite do termo, como hoje |
| `cpfHash` | unicidade por (`cpfHash`, `eventoId`), garantida em transação |
| subcoleção `transicoes` | `de`, `para`, `motivo`, `por`, `em` (append-only) |

**Ingresso** *(espelho da bilheteria)*
| Campo | Observação |
|---|---|
| `ingressoId`, `eventoId`, `inscricaoId` (opcional) | |
| `codigo` | o da bilheteria; é a chave natural |
| `categoria`, `titularNome`, `cpf`, `telefone` | |
| `statusBilheteria` | EMITIDO · CANCELADO · USADO, **lido** da base, nunca escrito pelo SISGEP |
| `pdfRef` | referência ao PDF guardado |
| `lidoEm` | quando o robô leu a base pela última vez |

**Envio de ingresso** *(lido: aba `Ingressos_Envios`: CODIGO, NOME, TELEFONE, CANAL, ENVIADO_EM, ENVIADO_POR)*
| Campo | Observação |
|---|---|
| `envioId`, `ingressoId`/`codigo`, `canal` (WHATSAPP · EMAIL · MANUAL) | |
| `status` (PENDENTE · ENVIADO · FALHA), `tentativas`, `erro` | **novo**: hoje não existe fila com status |
| `enviadoEm`, `enviadoPor` | |

**Pedido ao robô** *(lido: abas `Ingressos_Emissoes` e `Ingressos_Exclusoes`)*
| Campo | Observação |
|---|---|
| `pedidoId`, `tipo` (EMISSAO · EXCLUSAO), `eventoId` | |
| dados do titular, `motivo` (exclusão), `status`, `resultado`, `codigo` | |
| `pedidoEm`, `pedidoPor`, `executadoEm` | |

**Check-in** *(lido: coleções `checkinsEventos` e `checkinResumo`)*
| Campo | Observação |
|---|---|
| `checkinId`, `eventoId`, `codigo`, `resultado` (PRESENTE · RECUSADO), `motivo` | |
| `porDispositivo`, `por`, `em` | |
| regra *(desenho aprovado em `EVENTOS-ARQUITETURA.md`, não conferida no código)* | única por (`eventoId`, `codigo`): o 2º uso é recusado **dizendo quando e por quem** o 1º entrou |

**Acesso da Presidência** *(lido: `PresidenciaIngressos.gs`)*
| Campo | Observação |
|---|---|
| `acessoId`, `tokenHash`, `nome` (ou `*` para o link único), `criadoEm`, `revogadoEm` | o token **nunca** é guardado, só o hash; revogável |

**Vagas e numeração**: contador por evento, atualizado **em transação** (substitui as coleções `contadores` e `reservasEventos`).
**Auditoria**: `ator`, `acao`, `alvo`, `resumoAntesDepois`, `em`.
**Bingo** (`rodadas`, `cartelas`, `sorteios`, `vencedores`, `deteccoes`): **fora do primeiro corte**; modelo na fase seguinte.

### 3.3 De onde cada coisa vem hoje (para a migração)

| Hoje | Vira |
|---|---|
| Coleção `eventoIdentidades` | Evento |
| Coleção `inscricoesEventos` (37 usos no código) | Inscrição |
| Coleção `inscricaoUnicaEventos` | unicidade por `cpfHash` + `eventoId` (deixa de ser coleção) |
| Coleção `ingressos` (30 usos) | Ingresso |
| Coleções `checkinsEventos` + `checkinResumo` | Check-in (o resumo passa a ser derivado) |
| Coleções `contadores` + `reservasEventos` | contador de vagas por evento |
| Coleção `qrTokens` | campo do Ingresso |
| Coleção `auditoriaEventos` | Auditoria |
| Coleção `simulacoesEventos` | **descartada** (é de teste) |
| Aba `Ingressos_Envios` | Envio de ingresso |
| Abas `Ingressos_Emissoes`, `Ingressos_Exclusoes` | Pedido ao robô |
| Aba `EVENTOS_AGENDA` | Evento (calendário legado) |
| Abas `Eventos_CartoesExternos*`, `Compasso_Recibos_Lotes` | metadados do cartão e do lote de recibos (a confirmar o dono, Eventos ou Documentos) |

### 3.4 Migração e conferência
1. Um **exportador** roda dentro do Apps Script e grava arquivos no Drive; um **importador** os lê. Os dados pessoais não passam por mim.
2. O importador é **idempotente** (reexecutar não duplica): chave = id de origem.
3. **Conferência por entidade:** contagem de origem = contagem de destino; soma de verificação de campos-chave; amostra lida lado a lado. A meta é 100%, repetida na homologação até bater, antes de qualquer corte.
4. Período **em paralelo** (os dois sistemas recebem, e os resultados são comparados) antes do corte.

## 4. O que ainda não sei (e como resolver)

| Dúvida | Como resolver |
|---|---|
| Volumes reais do Firestore e das abas | o exportador conta; ou o usuário informa |
| A homologação abre a cópia de agosto ou a planilha `ATIVA`? | o usuário roda `diagnosticoAmbienteRecursos_()` no editor da homologação e me manda a saída |
| Campos completos da inscrição além dos que li, e os valores de status legados (vi `RECEBIDA`, `PRE_VALIDADA`, `EM_ANALISE`, `REPROVADA`, `CANCELADA`) | ler `EventosInscricoesV2.gs`/`EventosRepositoryV2.gs` na hora de implementar e fechar o mapa de estados |
| Dono de `Eventos_CartoesExternos*` e `Compasso_Recibos_Lotes` | decisão do usuário |
| Como a bilheteria (TickOne) será lida na plataforma nova (hoje: robô no GitHub Actions) | mantém-se o robô como está na Fase 1; reavaliar no módulo |

## 5. Decisões do usuário (respondidas em 10/12/2026)

| # | Pergunta | Resposta | Situação |
|---|---|---|---|
| 1 | Repositório novo e privado para a plataforma; o atual (público) passa a privado? | **"Correto"** — sim aos dois | Nada executado ainda. Eu **não** tenho admin no repositório atual (`admin: false`): a troca de visibilidade é do usuário (Settings › General › Danger Zone). Conferido: o código não depende de o repositório ser público (único uso de API do GitHub: o disparo do robô de ingressos, `CompassoIngressosDados.gs:729`, com token). **Não visto:** o plano da organização no GitHub — repositório privado pode limitar os minutos de Actions. O repositório novo só é criado quando o usuário pedir. |
| 2 | Conta de cobrança da nuvem, com alerta de orçamento | **Aceita** (perguntou se há opção gratuita) | **Falta o limite mensal do alerta.** O plano gratuito (Spark) **não** permite Cloud Run; precisa do Blaze (pago por uso, com cotas gratuitas). O alerta **não corta** o serviço: teto automático é uma decisão à parte. |
| 3 | Perfis e e-mails | **"Wanderson"** | Administrador: Wanderson. **Faltam:** se a Marcela também é administradora (o `CLAUDE.md` registra os dois como administradores), quem fica na portaria, e se a presidência continua por link. |
| 4 | Escola de teste e e-mail que recebe tudo fora da produção | **"Tenho uma escola de teste criada"** | **Faltam** o nome da escola e o e-mail/WhatsApp de destino. Esse dado **não** vai para o código nem para o repositório: fica em configuração privada do ambiente. |
| 5 | `organizacaoId` desde já | **"Pode sim"** | Decidido: todo dado da plataforma nova leva `organizacaoId`. |
| 6 | Região São Paulo | **"Sim, pode"** | Decidido: `southamerica-east1`. **Pendente:** confirmar o preço/cotas gratuitas dessa região no Cloud Run (a pesquisa de 10/12 não achou em qual faixa ela cai) antes de fixar. |

**Falta para começar:** limite mensal do alerta (2), perfis completos (3) e nome/e-mail da escola de teste (4). Antes de qualquer criação: **aprovação do desenho das telas** (`docs/mock-fatia-fina-plataforma.png` e `docs/mock-fatia-fina-eventos-real.png`).

## 6. Próximo passo (só depois da sua aprovação)
Detalhar o **desenho das telas da fatia fina** (REGRA Nº 0.5: layout antes de implementar) e só então criar o repositório e o projeto de homologação.

## Desenho da fatia fina — APROVADO em 10/12/2026

Imagens: docs/mock-fatia-fina-eventos-real.png e docs/mock-fatia-fina-plataforma.png (8 ajustes aplicados). Nada implementado ainda.

Bloqueios para começar a construir (dependem do usuário): limite do alerta mensal de gasto; perfis (Marcela, portaria, presidência por link); nome e e-mail da escola de teste (fora do repositório); conta de cobrança (plano Blaze); repositório novo privado e o atual passar a privado.

## Decisão de 10/12/2026 — custo zero e sem banco por enquanto

Usuário: *"Quero gastar nada por enquanto, já gasto com API e IA"* e *"não teremos nada de banco por enquanto"*.

- **Nada na nuvem com cobrança possível** sem aprovação dele. Não criar projeto, conta de cobrança nem Blaze.
- **Sem banco de dados** (Firestore adiado). O acesso a dados fica atrás da interface `RepositorioEventos` (repositório novo, `api/src/eventos.ts`); hoje só existe a implementação em memória usada nos testes.
- Efeito: a fatia fina fica em **código e testes locais**. Ligar em homologação (login Google real, tela publicada) fica adiado até ele decidir custo e banco.
- Os critérios de aceite que dependem de nuvem/banco (alerta de orçamento, gravação com auditoria em banco, mesmo código em produção) ficam **abertos**, não cumpridos.
- Apps Script e planilhas continuam sendo a única fonte de dados real.
- **Nada de emissão de boletos** (usuário, 10/12/2026): a plataforma nova não gera boleto nem faz compensação, igual ao SISGEP de hoje. Fica fora do escopo até ele pedir.

## Decisão de 10/12/2026 — Eventos: o que existe se mantém; melhora aos poucos

Usuário: a gestão completa do evento (inscrições, emissão de ingressos etc.) **não ficará pronta este ano** na plataforma nova. *"O que a gente tem, a gente mantém e vai melhorando aos poucos."*

- O módulo de Eventos **atual (Apps Script) continua sendo o que está em uso**; nenhuma migração de Eventos este ano.
- Melhorias no Eventos atual só por pedido dele, função a função, sob a REGRA Nº -3 (mostrar antes, "sim" para a função viva).
- A plataforma nova segue como **base em construção** (código e testes locais, sem custo e sem banco). A fatia fina de Eventos é prova técnica, não substituição.
- A ordem Eventos → Voucher → Documentos fica **a rever** com ele; nada migra sem pedido.

## Decisão de 10/12/2026 — os demais módulos podem ser importados

Usuário: *"Os demais, a gente pode importar, porque a gente tem um sistema em produção que ele está funcionando."*

- Leitura registrada: **os outros módulos (menos Eventos) podem ir para a plataforma nova, um de cada vez**, porque o Apps Script em produção continua funcionando como rede de segurança até cada corte.
- Vale o que já estava combinado: Apps Script intacto (REGRA Nº -3), teste com a escola de teste, nada em produção sem ordem e "PUBLICAR PRODUCAO", sem custo e sem banco por enquanto.
- **Falta decidir qual módulo vai primeiro** (e, sem banco, como ele guarda dado).

## Estado em 11/12/2026 — API de homologação publicada (custo zero)

- Repositório novo e privado: `sisgepplataforma2026/sisgepplataforma2026`. Banco: Firestore `sisgep-homologacao` (plano Spark, só dado fictício). API: Cloudflare Workers (plano gratuito), publicada por GitHub Actions manual.
- **Provado (usuário, no navegador):** `/saude` responde `{"ok":true}`; `/eventos` sem login responde `{"erro":"nao_autenticado"}`; rota desconhecida responde `nao_encontrado`.
- **Não provado:** login Google real (o Worker nega toda credencial hoje); leitura de Eventos pelo Worker (depende do login); limite de 10 ms de CPU do plano gratuito com a assinatura da chave do banco.
- Pendente de segurança: apagar na Cloudflare o token antigo `sisgep-publicar-api` (apareceu em capturas); trocar o token atual quando conveniente.
