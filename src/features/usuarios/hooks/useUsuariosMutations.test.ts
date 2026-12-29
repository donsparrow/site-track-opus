import { beforeEach, describe, expect, it, vi } from 'vitest';
const m=vi.hoisted(()=>({inserts:[] as {table:string;rows:any}[],signUp:vi.fn()}));
vi.mock('@tanstack/react-query',()=>({useMutation:(o:any)=>o,useQueryClient:()=>({invalidateQueries:vi.fn()})}));
vi.mock('sonner',()=>({toast:{success:vi.fn(),error:vi.fn()}}));
vi.mock('@/hooks/usePermissions',()=>({MODULOS:['financeiro','clientes']}));
vi.mock('@/integrations/supabase/client',()=>({supabase:{auth:{signUp:m.signUp},from:(table:string)=>{const chain:any={};chain.delete=()=>chain;chain.update=()=>chain;chain.select=()=>chain;chain.eq=()=>chain;chain.maybeSingle=async()=>({data:{email:'test@example.com'},error:null});chain.insert=(rows:any)=>{m.inserts.push({table,rows});return chain;};chain.then=(resolve:any)=>Promise.resolve({error:null}).then(resolve);return chain;}}}));
import { useUsuariosMutations } from './useUsuariosMutations';
const perms={financeiro:{v:true,c:true,e:true,x:true},clientes:{v:true,c:false,e:true,x:false}};
beforeEach(()=>{m.inserts=[];m.signUp.mockResolvedValue({data:{user:{id:'u'}},error:null});vi.useFakeTimers();});
describe('Salvamento financeiro nos três fluxos',()=>{
 it.each(['criar','editar','permissoes'].flatMap(fluxo=>['trabalhador','sindico','cliente','admin','super_admin'].map(role=>({fluxo,role}))))('$fluxo como $role',async({fluxo,role})=>{
  const hooks=useUsuariosMutations() as any;
  const promise=fluxo==='criar'?hooks.criarUsuario.mutationFn({nome:'Teste',email:'test@example.com',senha:'simulada',tipo:role,empresaId:'e',obraIds:[],perms}):fluxo==='editar'?hooks.editarUsuario.mutationFn({userId:'u',nome:'Teste',email:'test@example.com',tipo:role,obraIds:[],perms}):hooks.salvarPermissoes.mutationFn({userId:'u',role,perms});
  await vi.runAllTimersAsync();await promise;
  const rows=m.inserts.find(i=>i.table==='permissoes_usuario')!.rows;
  const permitted=['admin','super_admin'].includes(role);
  expect(rows.find((r:any)=>r.modulo==='financeiro')).toEqual({user_id:'u',modulo:'financeiro',pode_visualizar:permitted,pode_criar:permitted,pode_editar:permitted,pode_excluir:permitted});
  expect(rows.find((r:any)=>r.modulo==='clientes')).toEqual({user_id:'u',modulo:'clientes',pode_visualizar:true,pode_criar:false,pode_editar:true,pode_excluir:false});
  vi.useRealTimers();
 });
});
