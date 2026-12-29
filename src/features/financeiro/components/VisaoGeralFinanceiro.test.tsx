import React from 'react';
import { expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ hidden: false }));
vi.mock('../hooks/useVisaoGeral', () => ({ useVisaoGeral: () => ({ data: { kpis: { a_receber_vencido_qtd: 1, a_pagar_vencido_qtd: 1, a_pagar_sem_vencimento_qtd: 1 }, mensal: [], projecao: { pontos: [] }, despesas_categoria: [], receitas_categoria: [], margem_obras: [] }, isLoading: false, isError: false }) }));
vi.mock('@/hooks/useValueVisibility', () => ({ useValueVisibility: () => ({ hidden: mocks.hidden }) }));
import VisaoGeralFinanceiro from './VisaoGeralFinanceiro';
function buttons(node: any): any[] { if (!node || typeof node !== 'object') return []; if (Array.isArray(node)) return node.flatMap(buttons); return [...(node.type === 'button' ? [node] : []), ...buttons(node.props?.children)]; }
it.each([false, true])('atalhos enviam aba e chip corretos (ocultação %s)', hidden => {
  mocks.hidden = hidden;
  const onAbrir = vi.fn();
  const tree = VisaoGeralFinanceiro({ inicio: '2026-12-01', fim: '2026-12-31', centro: 'todos', onAbrir });
  const links = buttons(tree);
  expect(links.map(b => b.props['aria-label'])).toEqual(['Ver parcelas vencidas', 'Ver despesas vencidas', 'Ver despesas sem vencimento']);
  links.forEach(b => b.props.onClick());
  expect(onAbrir.mock.calls).toEqual([['receber', 'vencidas'], ['pagar', 'vencidas'], ['pagar', 'aberto']]);
});
