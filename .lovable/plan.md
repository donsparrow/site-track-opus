# Aba Obras: CPF/CNPJ da obra, colunas configuráveis, datas dd/mm/aaaa e ordenação

## O que muda para quem usa

- Cada obra passa a ter um campo opcional "CPF/CNPJ da obra", nos formulários Nova Obra e Editar Obra, logo abaixo de Endereço, com máscara ao digitar (aceita CNPJ com letras).
- Número com dígito verificador errado mostra o aviso em âmbar "Dígito verificador não confere — confira o número.", sem impedir o salvamento.
- Na lista de Obras, um botão "Colunas" ao lado do filtro de status permite marcar quais colunas aparecem. A escolha fica salva no navegador.
- Datas da lista aparecem como dd/mm/aaaa.
- Clicar no cabeçalho de Nome, Cliente, Início, Término ou Prazo ordena a lista (crescente, decrescente, sem ordenação).
- A busca também encontra pelo CPF/CNPJ.
- Na tela da obra (Diretor, Admin Geral), o cabeçalho mostra o CNPJ ou CPF com botão de copiar.

## Passos

1. Banco: adicionar a coluna de texto `cpf_cnpj` em `obras` (pode ficar vazia) com o comentário do pedido. Nenhuma regra de acesso, dado existente ou outra tabela é tocado.
2. `src/lib/documento.ts` (novo): `normalizarDocumento`, `formatarDocumento`, `validarDocumento`, com CNPJ alfanumérico (valor = ASCII − 48, pesos do pedido) e rejeição de sequências repetidas.
3. `src/lib/documento.test.ts` (novo): CNPJ numérico válido e inválido, CPF válido e inválido, e 12.ABC.345/01DE-35 válido.
4. `src/lib/dataLocal.ts`: só acrescentar `formatarDataBR` (parse manual da string, sem `new Date()`; vazio vira "—").
5. `src/components/NovaObraDialog.tsx`: campo novo abaixo de Endereço, máscara ao vivo, aviso âmbar, grava `normalizarDocumento(valor) || null`, limpa após criar.
6. `src/features/obras/useObrasColunas.ts` (novo): colunas opcionais na ordem fixa (cliente, cpf_cnpj, endereco, responsavel, crea_cau, inicio, termino, prazo, status), padrão igual ao de hoje, chave `gp-obras-colunas`, leitura e escrita protegidas, ids desconhecidos descartados, valor corrompido ou vazio volta ao padrão. Expõe `visiveis`, `alternar`, `restaurarPadrao`.
7. `src/pages/Obras.tsx`:
   - Editar Obra: campo novo abaixo de Endereço, carregado já formatado, mesmo aviso, gravado normalizado.
   - Botão "Colunas" (outline, min-h-10) com menu de caixas de seleção que não fecha a cada clique, separador e "Restaurar padrão".
   - Tabela: cabeçalho e células conforme colunas visíveis; Nome e Ações fixas; colSpan do vazio = 1 + visíveis + 1 se houver Ações.
   - Cartões no celular: nome e, abaixo, "Rótulo: valor" das colunas visíveis; Status como etiqueta; Ações como hoje.
   - CPF/CNPJ na lista: valor formatado + botão de copiar (copia o formatado, aviso "CPF/CNPJ copiado", não abre a obra); vazio mostra "—" sem botão.
   - Ordenação em memória pelos cabeçalhos (ícones ArrowUpDown / ArrowUp / ArrowDown), vazios por último, texto em pt-BR, datas como texto ISO, prazo numérico; vale também para os cartões.
   - Busca: novo texto de exemplo e correspondência por CPF/CNPJ a partir de 3 caracteres normalizados.
8. `src/pages/ObraDetail.tsx`: só na linha de informações sob o título, "· CNPJ" ou "· CPF" + número formatado + botão de copiar, apenas quando `mostrarCliente` for verdadeiro e houver valor.
9. Conferência: testes de `documento`, compilação e a tela de Obras como Diretor em 375, 768 e 1280 px (colunas, ordenação, busca, copiar, salvar e reabrir o CPF/CNPJ).

## Detalhes técnicos

- A migration será criada pela ferramenta do projeto em `drizzle/migrations/0017_*.sql`, não em `supabase/migrations/`: é onde as migrações deste projeto vivem desde a 0001 e a única via que aplica no banco. `types.ts` é regenerado junto. Arquivos extras do commit por causa disso: o journal e o snapshot em `drizzle/migrations/meta/`.
- As consultas de `Obras.tsx` e `ObraDetail.tsx` já trazem todas as colunas da obra, então nenhuma consulta muda.
- O hook de colunas segue o padrão de `useValueVisibility.ts` (`useSyncExternalStore` + try/catch).
- Não serão tocados: geração de PDF, `painel-cliente/`, `obra-detalhe/ClienteCard.tsx`, tabela `clientes`, `usePermissions.ts`, sidebars, rotas, RLS, `calcBizDays`/`calcBusinessDays`; os dois formulários continuam separados.
