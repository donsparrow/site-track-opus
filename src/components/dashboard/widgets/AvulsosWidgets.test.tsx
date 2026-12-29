import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ data: {} as any, refresh: vi.fn() }));
vi.mock('@/hooks/useDashboardData', () => ({ useDashboardData: () => mocks.data, rotaParcelaFinanceiro: () => '/financeiro' }));
vi.mock('@/hooks/useAlertasDispensados', () => ({ useAlertasDispensados: () => ({ estaOculto: () => false, registro: () => null, adiar: vi.fn(), dispensar: vi.fn(), reativar: vi.fn(), isLoading: false }) }));
vi.mock('react-router-dom', () => ({ useNavigate: () => vi.fn() }));
vi.mock('@/hooks/useValueVisibility', () => ({ useValueVisibility: () => ({ hidden: false }) }));
import RequerAtencaoWidget from './RequerAtencaoWidget';
import { ContasPagarWidget } from './KpiWidgets';
beforeEach(() => {
  mocks.data = {
    loading: false, avulsosLoading: false, avulsosError: false, refresh: mocks.refresh,
    obras: [], atividades: [], diarios: [], ferramentas: [],
    parcelasAtencao: [{ id: 'obra-parcela', obra_id: 'obra', obra_nome: 'Obra Aurora', valor: 300, status: 'pendente', data_vencimento: '2020-01-01', data_recebimento: null }],
    despesasContasPagar: [{ id: 'obra-despesa', obra_id: 'obra', valor: 120, status: 'pendente', data_vencimento: '2020-01-01' }],
  };
});
describe('Requer Atenção mantém as obras', () => {
  it.each(['ok', 'carregando', 'erro'])('com avulsos %s', estado => {
    mocks.data.avulsosLoading = estado === 'carregando';
    mocks.data.avulsosError = estado === 'erro';
    if (estado === 'ok') mocks.data.parcelasAtencao.push({ ...mocks.data.parcelasAtencao[0], id: 'avulsa', obra_id: null, obra_nome: 'J&A Administrativo · Brasil' });
    const html = renderToStaticMarkup(<RequerAtencaoWidget />);
    expect(html).toContain('Requer Atenção'); expect(html).toContain('Obra Aurora'); expect(html).toContain('300,00');
    expect(html.includes('Conferindo alertas administrativos…')).toBe(estado === 'carregando');
    expect(html.includes('Não foi possível conferir os alertas administrativos.')).toBe(estado === 'erro');
    if (estado === 'ok') expect(html).toContain('J&amp;A Administrativo · Brasil');
    if (estado === 'erro') { expect(html).toContain('Tentar novamente'); expect(html.indexOf('Não foi possível')).toBeLessThan(html.indexOf('Obra Aurora')); }
    if (estado === 'carregando') expect(html.indexOf('Conferindo alertas')).toBeGreaterThan(html.indexOf('Obra Aurora'));
  });
});
describe('Contas a Pagar mantém o total das obras', () => {
  it.each(['ok', 'carregando', 'erro'])('com avulsos %s', estado => {
    mocks.data.avulsosLoading = estado === 'carregando'; mocks.data.avulsosError = estado === 'erro';
    if (estado === 'ok') mocks.data.despesasContasPagar.push({ id: 'avulsa', obra_id: null, valor: 30, status: 'pendente', data_vencimento: '2020-01-01' });
    const html = renderToStaticMarkup(<ContasPagarWidget />);
    expect(html).toContain('Contas a Pagar'); expect(html).toContain(estado === 'ok' ? '150,00' : '120,00');
    expect(html).toContain(estado === 'ok' ? '2 pendentes' : '1 pendentes');
    expect(html.includes('Sem os lançamentos administrativos')).toBe(estado === 'erro');
    if (estado === 'erro') { expect(html).toContain('Tentar novamente'); expect(html.indexOf('Sem os lançamentos')).toBeGreaterThan(html.indexOf('1 pendentes')); }
  });
});

it.each([1, 3])('alerta da parcela única omite número, mas mantém valor e obra (total %s)', total => { mocks.data.parcelasAtencao[0] = { ...mocks.data.parcelasAtencao[0], numero_parcela: 1, total_parcelas: total }; const html=renderToStaticMarkup(<RequerAtencaoWidget />); expect(html).toContain('300,00'); expect(html).toContain('Obra Aurora'); expect(html.includes('Parcela')).toBe(total > 1); if(total > 1) expect(html).toContain('/3'); });
