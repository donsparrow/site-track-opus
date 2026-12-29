import { beforeEach, describe, expect, it, vi } from 'vitest';
const state=vi.hoisted(()=>({auth:{user:{id:'u'},role:'admin',empresaId:'e'},options:null as any,rpc:vi.fn()}));
vi.mock('@/contexts/AuthContext',()=>({useAuth:()=>state.auth}));
vi.mock('@tanstack/react-query',()=>({keepPreviousData:()=>{},useQuery:(o:any)=>{state.options=o;return o;}}));
vi.mock('@/integrations/supabase/client',()=>({supabase:{rpc:state.rpc}}));
import {useFluxoCaixa,useDre,useRentabilidade} from './useRelatoriosGerenciais';
describe('Consultas gerenciais protegidas',()=>{
 beforeEach(()=>{state.auth.role='admin';state.rpc.mockReset();});
 it.each(['trabalhador','sindico','cliente'])('não consulta como %s',(role)=>{state.auth.role=role;useFluxoCaixa('2026-01-01','2026-12-31','todos',true);expect(state.options.enabled).toBe(false);useDre(2026,'todos','caixa');expect(state.options.enabled).toBe(false);useRentabilidade('todos');expect(state.options.enabled).toBe(false);});
 it('envia período, centro e previstos para a função correta',async()=>{state.rpc.mockResolvedValue({data:{saldo_inicial:500,movimentos:[]}});useFluxoCaixa('2026-01-01','2026-12-31','administrativo',false);await state.options.queryFn();expect(state.rpc).toHaveBeenCalledWith('financeiro_fluxo_caixa',{_inicio:'2026-01-01',_fim:'2026-12-31',_centro:'administrativo',_previstos:false});expect(state.options.queryKey).toContain('u');expect(state.options.queryKey).toContain('e');});
 it('envia ano e regime sem alterar funções existentes',async()=>{state.rpc.mockResolvedValue({data:{linhas:[]}});useDre(2025,'todos','competencia');await state.options.queryFn();expect(state.rpc).toHaveBeenCalledWith('financeiro_dre',{_ano:2025,_centro:'todos',_regime:'competencia'});});
 it('erro da consulta não vira lista vazia',async()=>{state.rpc.mockResolvedValue({error:new Error('Sem permissão')});useRentabilidade('todos');await expect(state.options.queryFn()).rejects.toThrow('Sem permissão');});
 it('não consulta período inválido',()=>{useFluxoCaixa('2026-12-31','2026-01-01','todos',true);expect(state.options.enabled).toBe(false);});
});
