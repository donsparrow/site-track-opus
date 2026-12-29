import asyncio,json,re
from pathlib import Path
from urllib.request import urlopen
from playwright.async_api import async_playwright,expect
BASE='http://localhost:8080'
ROOT=Path(__file__).parent
expect.set_options(timeout=15000)
def served(path): return urlopen(BASE+path).read().decode()
def imp(source,package): return re.search(r'from "([^"]*'+package+r'[^\"]*)"',source).group(1)
async def main():
 mainjs=served('/src/main.tsx'); finance=served('/src/pages/Financeiro.tsx'); query=served('/src/features/financeiro/hooks/useReceitas.ts')
 react=imp(finance,'react__');dom=imp(mainjs,'react-dom_client');router=imp(finance,'react-router-dom');rq=imp(query,'react-query')
 js=f'''import React from '{react}';import {{createRoot}} from '{dom}';import {{BrowserRouter}} from '{router}';import {{QueryClient,QueryClientProvider}} from '{rq}';import {{AuthContext}} from '/src/contexts/authContextObject.ts';import Financeiro from '/src/pages/Financeiro.tsx';import '/src/index.css';
 const auth={{user:{{id:'test-user'}},role:'admin',empresaId:'e',isAdmin:true,isSuperAdmin:false,loading:false,hasCheckedEmpresa:true}};
 createRoot(document.getElementById('root')).render(React.createElement(BrowserRouter,null,React.createElement(QueryClientProvider,{{client:new QueryClient({{defaultOptions:{{queries:{{retry:false}}}}}})}},React.createElement(AuthContext.Provider,{{value:auth}},React.createElement(Financeiro)))));'''
 html=served('/');html=re.sub(r'<script type="module" src="/src/main.tsx"></script>',f'<script type="module">{js}</script>',html)
 def receipt(i,desc,total,n):return dict(id=i,obra_id=None,empresa_id='e',descricao=desc,valor_total=total,forma_pagamento='pix',numero_parcelas=n,observacoes=None,categoria_id='cat',cliente_nome='Cliente Brasil',cliente_documento='52998224725',obras=None,parcelas=[{'valor':total}])
 receipts=[receipt('r1','Assessoria mensal',12500,1),receipt('r2','Contrato parcelado',300,3),receipt('r3','Serviço recebido',80,1)]
 def parcela(i,r,v,num,paid=None):return dict(id=i,receita_id=r['id'],empresa_id='e',numero_parcela=num,valor=v,data_vencimento='2026-12-01',data_recebimento=paid,forma_pagamento='pix',status='recebido' if paid else 'pendente',receitas={**r,'financeiro_categorias':{'nome':'Serviços'}})
 ps=[parcela('p1',receipts[0],11300,1),parcela('p2',receipts[1],100,1),parcela('p22',receipts[1],100,2),parcela('p23',receipts[1],100,3),parcela('p3',receipts[2],80,1,'2026-12-02')]
 receipts[0]['forma_pagamento']='avista';receipts[1]['forma_pagamento']='parcelado'
 calls=[];errors=[]
 async def rest(route):
  req=route.request;url=req.url
  if '/rpc/editar_receita_parcela_unica' in url:
   values=req.post_data_json;calls.append(values)
   p=next(p for p in ps if p['id']==values['_parcela_id']);r=next(r for r in receipts if r['id']==p['receita_id']);p['valor']=values['_valor'];p['data_vencimento']=values['_data_vencimento'];r['valor_total']=values['_valor'];r['descricao']=values['_descricao'];p['receitas']={**r,'financeiro_categorias':{'nome':'Serviços'}}
   await route.fulfill(status=200,body='null',content_type='application/json');return
  if '/rpc/ajustar_total_receita_ao_parcelado' in url:
   values=req.post_data_json;calls.append(values)
   r=next(r for r in receipts if r['id']==values['_receita_id']);r['valor_total']=sum(p['valor'] for p in ps if p['receita_id']==r['id'])
   await route.fulfill(status=200,body=json.dumps(r['valor_total']),content_type='application/json');return
  if req.method=='PATCH' and '/parcelas?' in url:
   p=next(p for p in ps if 'id=eq.'+p['id'] in url);p.update(req.post_data_json)
  if req.method not in ['GET','HEAD']: await route.fulfill(status=200,body='[]',content_type='application/json');return
  table=url.split('/rest/v1/')[1].split('?')[0]
  if table=='receitas':
   for r in receipts:r['parcelas']=[{'valor':p['valor']} for p in ps if p['receita_id']==r['id']]
   data=receipts
  elif table=='parcelas':
   data=ps
   if 'receita_id=eq.' in url:data=[p for p in ps if p['receita_id']==url.split('receita_id=eq.')[1].split('&')[0]]
   if 'offset=500' in url:data=[]
  elif table=='financeiro_categorias':data=[dict(id='cat',empresa_id='e',tipo='receita',nome='Serviços',grupo='receita',codigo='servicos',ordem=1,ativo=True)]
  else:data=[]
  offset=re.search(r'(?:[?&])offset=(\d+)',url)
  if offset and int(offset.group(1))>0:data=[]
  await route.fulfill(status=200,body=json.dumps(data),content_type='application/json')
 async with async_playwright() as pw:
  browser=await pw.chromium.launch(headless=True);ctx=await browser.new_context(viewport={'width':1280,'height':1800})
  await ctx.route('**/rest/v1/**',rest)
  await ctx.route('**/__editar_recebivel*',lambda route:route.fulfill(body=html,content_type='text/html'))
  page=await ctx.new_page();page.on('pageerror',lambda e:errors.append(str(e)))
  page.on('requestfailed',lambda r: errors.append('REQFAIL '+r.url) if r.url.startswith(BASE) and 'ERR_ABORTED' not in (r.failure or '') else None)
  page.on('response',lambda r: errors.append('HTTP '+str(r.status)+' '+r.url) if r.url.startswith(BASE) and r.status>=400 and not (r.status==504 and '/node_modules/.vite/' in r.url) else None)
  page.on('console',lambda m:print('CONSOLE ERROR:',m.text) if m.type=='error' else None)
  try:
   await page.goto(BASE+'/__editar_recebivel?aba=receber',wait_until='domcontentloaded')
   await page.get_by_role('button',name='Contratos',exact=True).click()
   row=page.get_by_role('row').filter(has_text='Assessoria mensal').filter(visible=True)
   await expect(row).to_contain_text('À vista')
   await row.click()
   p1=page.locator('[data-parcela-id="p1"]').filter(visible=True)
   await expect(p1).to_be_visible();await p1.get_by_role('button',name='Editar',exact=True).click()
   d=page.get_by_role('dialog',name='Editar recebível',exact=True);await expect(d).to_be_visible()
   await expect(d.get_by_label('Valor (R$)',exact=True)).to_have_value('11300')
   await d.get_by_label('Valor (R$)',exact=True).fill('11200');await d.get_by_role('button',name='Salvar alterações',exact=True).click()
   await expect(d).not_to_be_visible();await expect(row).to_contain_text('11.200,00');await expect(page.get_by_text('Esta receita tem',exact=False).filter(visible=True)).to_have_count(0)
   assert calls[-1]['_valor']==11200
   print('check 1 ok: lápis de parcela única abre recebível e corrige total junto')
   r2=page.get_by_role('row').filter(has_text='Contrato parcelado').filter(visible=True);await expect(r2).to_contain_text('Parcelado');await r2.click()
   p2=page.locator('[data-parcela-id="p2"]').filter(visible=True);await expect(p2).to_be_visible();await p2.get_by_role('button',name='Editar',exact=True).click()
   normal=page.get_by_role('dialog',name='Editar Parcela',exact=True);await expect(normal).to_contain_text('Máximo permitido para esta parcela:');await expect(normal).to_contain_text('R$ 100,00')
   await normal.locator('input[type="number"]').fill('80');await normal.get_by_role('button',name='Salvar Alterações',exact=True).click()
   saldo=page.get_by_role('dialog',name='Saldo sem parcela',exact=True);await expect(saldo).to_be_visible()
   await expect(saldo.get_by_role('button',name='Criar parcela',exact=True)).to_be_visible()
   await saldo.get_by_role('button',name=re.compile('Reduzir o total para')).click()
   confirm=page.get_by_role('alertdialog',name='Reduzir o total da receita?',exact=True);await expect(confirm).to_contain_text('300,00');await expect(confirm).to_contain_text('280,00');await expect(confirm).to_contain_text('Use isto quando o valor do contrato foi corrigido para menos.')
   before=len(calls);await confirm.get_by_role('button',name='Cancelar',exact=True).click();await expect(confirm).not_to_be_visible();assert len(calls)==before
   print('check 2 ok: múltipla mantém limite e saldo, cancelar não grava')
   await saldo.get_by_role('button',name=re.compile('Reduzir o total para')).click();await confirm.get_by_role('button',name='Confirmar redução',exact=True).click()
   await expect(confirm).not_to_be_visible();await expect(saldo).not_to_be_visible();await expect(r2).to_contain_text('280,00');await expect(page.get_by_text('Saldo não parcelado:',exact=False).filter(visible=True)).to_have_count(0)
   assert calls[-1]=={'_receita_id':'r2'}
   print('check 3 ok: alternativa no saldo reduz total pela nova função')
   receipts[0]['valor_total']=12500
   await page.goto(BASE+'/__editar_recebivel?aba=receber',wait_until='domcontentloaded');await page.get_by_role('button',name='Contratos',exact=True).click();await page.get_by_role('row').filter(has_text='Assessoria mensal').filter(visible=True).click()
   await expect(page.get_by_role('button',name='Criar parcela com o saldo',exact=True).filter(visible=True)).to_be_visible()
   await page.get_by_role('button',name=re.compile('Reduzir o total para')).filter(visible=True).click();await expect(confirm).to_contain_text('12.500,00');await expect(confirm).to_contain_text('11.200,00')
   await confirm.get_by_role('button',name='Confirmar redução',exact=True).click();await expect(confirm).not_to_be_visible();await expect(page.get_by_role('row').filter(has_text='Assessoria mensal').filter(visible=True)).to_contain_text('11.200,00')
   print('check 4 ok: aviso existente oferece criar parcela ou reduzir o total')
   await page.get_by_role('button',name='Parcelas',exact=True).click();await page.get_by_role('button',name='Assessoria mensal',exact=True).filter(visible=True).click();await expect(d).to_be_visible();await d.get_by_role('button',name='Close',exact=True).click()
   print('check 5 ok: visão Parcelas continua com o mesmo diálogo')
   receipts[0]['valor_total']=12500
   await page.set_viewport_size({'width':390,'height':844});await page.goto(BASE+'/__editar_recebivel?aba=receber',wait_until='domcontentloaded');await page.get_by_role('button',name='Contratos',exact=True).click()
   card=page.locator(r'div.md\:hidden').get_by_role('heading',name='Assessoria mensal',exact=True).locator('..')
   await card.get_by_role('button',name='Ver parcelas',exact=True).click();await card.get_by_role('button',name=re.compile('Reduzir o total para')).click();await expect(confirm).to_be_visible();await expect(confirm).to_have_css('opacity','1');await page.screenshot(path=str(ROOT/'mobile.png'));await confirm.get_by_role('button',name='Cancelar',exact=True).click()
   await card.locator('[data-parcela-id="p1"]').get_by_role('button',name='Editar',exact=True).click();await expect(d).to_be_visible();await expect(d).to_have_css('opacity','1');await page.screenshot(path=str(ROOT/'mobile-edicao.png'))
   print('check 6 ok: confirmação e edição única no celular');assert not errors,errors
  except Exception:
   print('FAILED at',page.url);print(await page.locator('body').aria_snapshot());await page.screenshot(path=str(ROOT/'failure.png'));raise
  finally:await browser.close()
asyncio.run(main())
