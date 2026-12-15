import { describe, expect, it } from 'vitest';
import type { Funcionario, PontoRegistro } from './types';
import { estaAfastadoEm, resolverCelula } from './utils';

const base: Funcionario = {
  id: 'f1', empresa_id: 'e1', nome: 'João', funcao: null, telefone: null, foto_url: null,
  valor_diaria: 100, dias_padrao: [1, 2, 3, 4, 5], obra_atual_id: 'o1', obra_atual_texto: null,
  ativo: true, inativo_desde: null, created_at: '', updated_at: '',
};
// 2026-12-14 é segunda-feira; 2026-12-16 é quarta-feira.
const afastado: Funcionario = { ...base, ativo: false, inativo_desde: '2026-12-16', obra_atual_id: null };

describe('afastamento de funcionário', () => {
  it('ativo sem data não está afastado e gera diária implícita no dia padrão', () => {
    expect(estaAfastadoEm(base, '2026-12-14')).toBe(false);
    expect(resolverCelula(base, '2026-12-14', undefined)).toMatchObject({ status: 'integral', obraId: 'o1' });
  });

  it('antes da data do afastamento não está afastado; a partir dela, sim', () => {
    expect(estaAfastadoEm(afastado, '2026-12-15')).toBe(false);
    expect(estaAfastadoEm(afastado, '2026-12-16')).toBe(true);
    expect(estaAfastadoEm(afastado, '2026-12-17')).toBe(true);
  });

  it('inativo sem data está afastado em qualquer dia', () => {
    expect(estaAfastadoEm({ ativo: false, inativo_desde: null }, '2020-01-01')).toBe(true);
  });

  it('dia implícito a partir do afastamento vira "na", sem obra', () => {
    expect(resolverCelula(afastado, '2026-12-16', undefined)).toEqual({
      status: 'na', implicito: true, registro: null, obraId: null, obraTexto: null, motivo: null,
    });
    expect(resolverCelula(afastado, '2026-12-15', undefined).status).toBe('integral');
  });

  it('registro explícito prevalece mesmo após o afastamento', () => {
    const registro = {
      id: 'r1', funcionario_id: 'f1', empresa_id: 'e1', data: '2026-12-17', status: 'meio',
      motivo: null, obra_id: 'o2', obra_texto: null, observacao: null,
    } as PontoRegistro;
    expect(resolverCelula(afastado, '2026-12-17', registro)).toMatchObject({
      status: 'meio', implicito: false, obraId: 'o2',
    });
  });
});
