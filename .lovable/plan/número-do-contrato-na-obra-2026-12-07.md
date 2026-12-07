# Número do contrato na obra

## O que muda para quem usa

- Cada obra passa a ter um campo opcional "Nº do contrato" (formato número/ano, ex.: 807/2026), em Nova Obra e Editar Obra, ao lado do CPF/CNPJ da obra (empilhados no celular).
- Ao sair do campo, o valor é arrumado sozinho: 807-2026, 807.2026, " 807 / 2026 " e 807/26 viram 807/2026. Zeros à esquerda são mantidos (045/2026).
- Fora do padrão, aparece em âmbar "Formato esperado: número/ano (ex.: 807/2026)." Se outra obra já usa o mesmo número, aparece "Contrato já usado na obra NOME_DA_OBRA." Nenhum dos dois avisos impede o salvamento.
- Na lista de Obras, nova coluna opcional "Contrato" (desligada até ser marcada no botão Colunas), ordenável, e a busca passa a encontrar pelo contrato.
- Na tela da obra (Diretor, Admin Geral), o cabeçalho mostra "· Contrato 807/2026" antes do CPF/CNPJ.
- Não há numeração automática nem sugestão de próximo número.

## Passos

1. Banco: migration 0018 adicionando a coluna de texto `numero_contrato` em `obras`, com o comentário do pedido. Sem índice único, sem restrição, sem mudança de regras de acesso ou de dados existentes.
2. `src/lib/contrato.ts` (novo): `normalizarContrato`, `contratoValido` (1 a 6 dígitos, barra, 4 dígitos) e `chaveOrdemContrato` (ano × 1.000.000 + número; nulo se vazio ou inválido).
3. `src/lib/contrato.test.ts` (novo) com os sete casos do pedido: 807/2026; 807/26; "807-2026"; " 807 / 2026 "; 045/2026 mantém o zero; "abc" inválido; 95/2027 com chave maior que 807/2026.
4. `src/components/NovaObraDialog.tsx`:
   - CPF/CNPJ e "Nº do contrato" num grid de 2 colunas a partir de sm; texto de exemplo "Ex.: 807/2026".
   - Ao sair do campo: normaliza o valor exibido e, se válido, procura outra obra com o mesmo número.
   - Avisos de formato e de duplicidade em âmbar, com estado de foco próprio.
   - Salva o valor normalizado ou vazio; após criar, limpa campo e avisos.
5. `src/pages/Obras.tsx`:
   - Editar Obra: mesmo campo, mesmo grid e mesmos avisos; carrega o valor salvo; a busca de duplicidade ignora a própria obra; salva normalizado ou vazio.
   - Lista: célula "Contrato" com o número ou "—"; cabeçalho ordenável pela chave do contrato, vazios e inválidos por último.
   - Busca: também encontra quando o texto digitado está contido no número do contrato; texto de exemplo "Buscar por obra, cliente, CPF/CNPJ ou contrato".
6. `src/features/obras/useObrasColunas.ts`: item `contrato` ("Contrato") logo depois de `cpf_cnpj`, fora do padrão. Preferências já salvas no navegador continuam valendo.
7. `src/pages/ObraDetail.tsx`: só no cabeçalho, "· Contrato N" antes do CPF/CNPJ, quando `mostrarCliente` for verdadeiro e houver valor. Sem botão de copiar.
8. Conferência: testes de `contrato`, compilação e a tela de Obras em 375, 768 e 1280 px (grid dos dois campos, normalização ao sair, avisos, coluna, ordenação e busca), sem salvar dados reais.

## Detalhes técnicos

- A consulta de duplicidade roda só ao sair do campo, por `queryClient.fetchQuery` com chave própria (número + id ignorado), colunas `id, nome` e limite 1, seguindo as regras de React Query do projeto. Ela enxerga apenas as obras que o usuário logado pode ver.
- Um resultado de duplicidade que chegue depois de o valor mudar é descartado, para o aviso não ficar desatualizado.
- A ordenação reaproveita o mecanismo atual da lista (`CampoOrdem`/`valorOrdem`), só acrescentando o campo contrato.
- As consultas da lista e da tela da obra já trazem todas as colunas da obra; nenhuma muda.
- Não serão tocados: geração de PDF, Laudos Técnicos e `relatorios_finais.contrato`, `painel-cliente/`, `src/lib/documento.ts`, comportamento do CPF/CNPJ (só a posição), permissões, sidebar, rotas e RLS.

## Limite da conferência

- O Admin Geral não tem permissão no banco para criar nem editar obras. Sem uma obra com contrato preenchido, o salvamento, o aviso de duplicidade com nome real e o cabeçalho da tela da obra ficam para você conferir como Diretor.
