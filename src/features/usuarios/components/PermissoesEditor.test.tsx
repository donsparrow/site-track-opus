import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
vi.mock('@/hooks/usePermissions',()=>({MODULOS:['financeiro','clientes'],MODULO_LABELS:{financeiro:'Financeiro',clientes:'Clientes'}}));
import PermissoesEditor from './PermissoesEditor';
const perms={financeiro:{v:true,c:true,e:true,x:true},clientes:{v:true,c:false,e:true,x:false}};
describe('Financeiro exclusivo do diretor no editor',()=>{
 it.each(['trabalhador','sindico','cliente'])('trava as quatro chaves para %s mesmo com estado true',role=>{
  const html=renderToStaticMarkup(<PermissoesEditor role={role} perms={perms} setPerms={vi.fn()}/>);
  const row=html.split('<tbody>')[1].split('</tr>')[0];
  expect(row).toContain('Exclusivo do diretor');expect((row.match(/role="switch"/g)||[])).toHaveLength(4);
  expect((row.match(/aria-checked="false"/g)||[])).toHaveLength(4);const switches=row.match(/<button[^>]*role="switch"[^>]*>/g)||[]; expect(switches).toHaveLength(4); switches.forEach(button=>expect(button).toContain(' disabled=""')); 
  const other=html.split('</tr>')[2];expect(other).toContain('Clientes');expect(other).not.toContain('disabled=""');
 });
 it.each(['admin','super_admin'])('preserva as chaves para %s',role=>{
  const html=renderToStaticMarkup(<PermissoesEditor role={role} perms={perms} setPerms={vi.fn()}/>);
  const row=html.split('<tbody>')[1].split('</tr>')[0];expect(row).not.toContain('Exclusivo do diretor');expect(row).not.toContain('disabled=""');expect((row.match(/aria-checked="true"/g)||[])).toHaveLength(4);
 });
});
