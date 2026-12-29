- [x] Editar aditivos com sincronização dos serviços e preservação do andamento.
- [x] Mostrar peso em todas as linhas e conferir edição pela tabela principal.
- [x] Executar testes e verificar o fluxo na tela.
- [x] Corrigir cache e recuperação de falhas de carregamento, mantendo o PWA.
- [x] Verificar testes e recuperação automática sem ciclos de recarga.
- [ ] Verificar duas versões publicadas (aguarda publicação autorizada).
- [x] Permitir assinatura individual de síndico/cliente por função protegida, sem alterar RLS existente.
- [x] Mostrar pendências e liberar PDFs assinados pela empresa, com filtro em lote.
- [x] Testar regras de pendência e download protegido (5 testes aprovados).
- [ ] Verificar assinatura/liberação com dois signatários (aguarda login no preview e contas autorizadas).
- [x] Adicionar assinatura na lista com identificação da obra/período e status individual, sem mudar liberação (5 testes aprovados).
- [ ] Conferir assinatura na lista e botões no celular com conta de síndico (aguarda login autorizado no preview).
- [x] Aplicar somente índice do caminho do PDF e INSERT de empresas exclusivo do super admin; banco confirmado e Quick security scan com alerta de Storage mantido, sem alerta de INSERT de empresas.- [x] Painel da Obra para síndico/cliente (cards, pagamentos opcionais por obra).
- [x] Laudos Técnicos: igualar acesso de cliente ao síndico e blindar assinatura externa.
- [x] Laudos: restringir rascunhos, bloquear conteúdo/fotos após duas assinaturas e fixar data de emissão sem backfill.
- [x] Testar regras de laudos em PostgreSQL isolado (11 testes aprovados).
- [x] Conferir aviso e bloqueio de laudo assinado na tela; assinatura nova validada apenas nos testes, sem alterar laudos existentes.
- [x] Laudos: lista em cartões, filtros internos, criação reaproveitada e leitura externa com índice e fotos ampliadas.
- [x] Confirmação de leitura opcional na assinatura, sem mudar o módulo Relatórios.
- [x] Testar os três estados derivados de assinatura; aplicativo sem erros de compilação.
- [x] Conferir navegação pela lista e leitura em 390px/desktop com conta interna autorizada; fotos ampliadas e PDF real conferidos.

- [x] Laudos: editor em quatro etapas, salvamento automático, checklist e prévia de capa/cliente, preservando banco e PDF.
- [x] Testar checklist/diff (7), salvamento/concorrência/retry/bloqueio (5), status (3) e segurança existente (11): 26 testes aprovados.
- [x] Conferir editor, prévia e PDF em desktop/390px e bloqueio de assinado; sem novas assinaturas ou alterações nos laudos existentes.
- [x] Laudos: divisões persistentes, orientação/rotação de fotos e ajustes de capa sem backfill.
- [x] Testar grupos, quadros, herança, persistência e segurança (35 testes + 5 autosave); conferir editor autorizado, controles bloqueados, lightbox, celular e PDF real/variantes em memória sem alterar laudos existentes.
- [x] Laudos: fotos inteiras em grade de 2/4/6/8 por página no PDF (parte 1: banco + PDF), sem alterar laudos assinados.
- [x] Testar grade de fotos (25 testes: 2/4/6/8, 4:3, 3:4, rotação 90/270) e conferir PDFs reais em 2 e 4 por página, com laudo assinado no layout antigo.
- [x] Configurar quantidade de fotos por página no editor do laudo (parte 2).
- [x] Conferir editor (seletor 2/4/6/8, sem Horizontal/Vertical, miniatura inteira, prévia A4 com Anterior/Próxima), visualização do cliente e laudo antigo sem grade; 48 testes aprovados e typecheck limpo.
- [x] Importar texto de outro laudo (etapa Conteúdo): diálogo em 2 passos, blocos acrescentados ao fim com ids novos, troca automática de obra/cliente; 58 testes aprovados, conferido no navegador e laudo de origem intacto.

- [x] Financeiro Fase 1B: cartões de caixa e valores em aberto, status e ações de pagamento, extrato e aviso de exclusão.
- [x] Testar cálculos e ações (19 testes); conferir desktop, celular, filtro e erro de exclusão com conta temporária e dados interceptados, sem alterar lançamentos reais.

- [x] Financeiro Fase 2A: agregação por período/centro, acesso exclusivo a Diretor/Admin Geral, reabertura sem duplicação e coerência na edição; sem alterar telas ou lançamentos existentes.
- [x] Testar cálculos e segurança em banco isolado (17 testes), confirmar funções preservadas e listar políticas finais.
- [ ] Executar a consulta protegida da visão geral no banco real (aguarda sessão autorizada de Diretor/Admin Geral; a consulta de inspeção não pode executar essa função).
- [x] Remover a consulta direta a despesas na confirmação da manutenção por funcionário; vínculo confirmado pela manutenção. Quatro testes aprovados e fluxo conferido como funcionário/Diretor com conta temporária e gravações simuladas, incluindo vínculo ausente.

- [x] Financeiro Fase 2B: filtros globais lembrados, aba Visão Geral com seis cards e cinco gráficos pela RPC, sem banco novo; referência de layout sem abas extras, valores fictícios ou novo botão de ocultação.
- [x] Aplicar centro administrativo nas listas e período global no extrato/PDF; preservar diálogos e destaque da parcela.
- [x] Corrigir somente Contas a Pagar, acesso exclusivo ao Financeiro e aviso de reabertura legada.
- [x] Testar filtros, cálculos, invalidação e permissões (62 testes); conferir tela, celular claro/escuro, PDF, ocultação, menus e reabertura com conta temporária e dados simulados. Revisão independente sem achados críticos/altos. Nenhuma gravação real.

- [x] Financeiro Fase 3A: filtro por empresa, grupos de despesas, revisão legada, encerramento de recorrência e receita recebida; somente banco e tipos, sem telas.
- [x] Testar regras em banco isolado (24 testes); hashes de despesas/parcelas, políticas e automações preservados; revisão independente sem achados críticos/altos. Revisão pendente: 1 despesa / R$ 1.300,00; status e totais preservados.

- [x] Financeiro Fase 3B: botão único e diálogo com receita/despesa, centros, categorias, parcelas/recorrências e anexos; sem migrations.
- [x] Atualizar edição de categoria/centro e dados do cliente avulso, preservando lançamentos automáticos e regras de parcelas.
- [x] Testar geração, validação, gravações, permissões e layout desktop/celular: 93 testes; 11 verificações no navegador com contexto/gravações simulados, anexos/erro/retry e claro/escuro, sem alterar dados reais ou criar contas. Revisão independente sem achados críticos/altos.

- [x] Financeiro Fase 3C: A Receber (Parcelas/Contratos) e A Pagar com chips, badges, busca, revisão e ações mobile; preservar links e módulos protegidos.
- [x] Conectar baixas múltiplas e encerramento à função existente; 109 testes e oito verificações no navegador com dados simulados (centro, baixa/erro/retry, revisão, recorrência, mobile claro/escuro e link legado), sem migrations ou gravações reais.

- [x] Financeiro Fase 4A: criar DRE, rentabilidade de obras e fluxo de caixa via migration e tipos; preservar dados, RLS, triggers e funções anteriores.
- [x] Conferir cálculos e isolamento: 22 testes isolados passaram; hashes de dados, políticas e funções anteriores idênticos; três funções presentes com STABLE/SECURITY INVOKER e execute exclusivo authenticated. Revisão independente sem críticos/altos. Consulta admin real indisponível: sessão própria não encontrada; nenhuma conta criada.

- [x] Financeiro Fase 4B: Fluxo de Caixa, DRE e Rentabilidade pelas funções existentes, com exportações e acesso exclusivo.
- [x] Incluir alertas avulsos da empresa e conferir link administrativo, sem mudar os demais widgets.
- [x] Testar cálculos, permissões, exportações e telas desktop/celular: 145 testes e sete fluxos no navegador aprovados; PDF e Excel baixados e inspecionados, sem contas temporárias ou gravações reais.
- [ ] Conferir Fase 4B com conta e dados reais (aguarda sessão autorizada; testes desta etapa usaram dados simulados).

- [x] Manter os dois widgets visíveis durante carregamento/falha dos avulsos, sem mudar consultas ou cálculos.
- [x] Testar sucesso/carregamento/erro em cada widget: seis testes aprovados e três cenários no navegador, com chegada dos avulsos e ambos os botões de retry conferidos; sem dados reais.

- [x] Ocultar parcela única nas listas/alertas/Fluxo e adicionar atalhos com chips na Visão Geral.
- [x] Conferir 68 testes e seis cenários no navegador; corpo da função com somente duas descrições alteradas e grants preservados; revisão sem achados críticos/altos. Dados reais não foram gravados.

- [x] Edição direta de recebível único com função transacional e preservação das travas.
- [x] Menu e edição normal das múltiplas parcelas, com abertura do contrato e confirmação de recebidas.
- [x] 22 testes e seis cenários no navegador aprovados, incluindo celular; revisão sem críticos/altos. Sem gravações reais.

- [x] Unificar edição de parcelas em Contratos/Parcelas e oferecer redução confirmada do total nos dois avisos de saldo.
- [x] 42 testes e seis cenários no navegador aprovados; função invoker e acesso confirmado, revisão sem críticos/altos. Sem alterações em lançamentos reais; uso com conta real não verificado.
