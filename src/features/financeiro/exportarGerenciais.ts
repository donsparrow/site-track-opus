import type { DreRow } from './relatoriosGerenciais';
import { MESES_DRE } from './relatoriosGerenciais';
import { fmt, fmtData } from './utils';
import { hojeLocal } from '@/lib/dataLocal';
export async function exportarPdfGerencial(titulo: string, contexto: string, head: string[], body: (string | number)[][], arquivo: string, paisagem = false) {
  const [{default:jsPDF},{default:autoTable},{downloadPdf},{setupPDFHelpers}] = await Promise.all([import('jspdf'),import('jspdf-autotable'),import('@/lib/pdfDownload'),import('@/lib/pdfShared')]);
  const doc = new jsPDF({orientation:paisagem?'landscape':'portrait'});
  const helpers = await setupPDFHelpers(doc,null);
  const y=helpers.addHeader();
  doc.setFontSize(14); doc.text(titulo,15,y+6); doc.setFontSize(9);
  const sub=doc.splitTextToSize(`${contexto} · Emissão: ${fmtData(hojeLocal())}`,doc.internal.pageSize.getWidth()-30);
  doc.text(sub,15,y+13);
  autoTable(doc,{startY:y+17+sub.length*4,head:[head],body:body.map(row=>row.map(v=>typeof v==='string'?v.replace(/−/g,'-'):v)),margin:{top:32,bottom:20,left:15,right:15},styles:{fontSize:paisagem?7:8},headStyles:{fillColor:[30,58,95]},didDrawPage:()=>{if(doc.getNumberOfPages()>1) helpers.addHeader();},didParseCell: cell=>{
    if(cell.section==='body' && /^-/.test(String(cell.cell.raw))) cell.cell.styles.textColor=[220,38,38];
    if(cell.section==='body' && String(cell.row.raw[0]??'').startsWith('=')) {cell.cell.styles.fillColor=[241,245,249];cell.cell.styles.fontStyle='bold';}
    if(cell.section==='body' && String(cell.row.raw[1]??'').includes('[Previsto]')) {cell.cell.styles.fontStyle='italic';cell.cell.styles.textColor=[100,116,139];}
  }});
  helpers.addAllFooters(); downloadPdf(doc,arquivo);
}
export function estruturaDre(rows: DreRow[]) {
  const head=['DRE Gerencial',...MESES_DRE,'Total','% da receita'];
  const body=rows.map(r=>[r.nome,...r.meses,r.total,r.pct===null?'—':`${r.pct.toFixed(2)}%`]);
  return {head,body};
}
export async function exportarDreExcel(rows: DreRow[], ano: number, regime: string, centro: string) {
  const XLSX=await import('xlsx'); const {head,body}=estruturaDre(rows);
  const sheet=XLSX.utils.aoa_to_sheet([[`DRE Gerencial ${ano}`],[`Regime: ${regime} · Centro: ${centro} · Emissão: ${fmtData(hojeLocal())}`],[],head,...body]);
  sheet['!cols']=[{wch:38},...Array(13).fill({wch:16}),{wch:16}];
  rows.forEach((r,i)=>r.meses.concat(r.total).forEach((_,j)=>{const cell=sheet[XLSX.utils.encode_cell({r:i+4,c:j+1})]; if(cell) cell.z='#,##0.00;[Red]-#,##0.00;"—"';}));
  const workbook=XLSX.utils.book_new(); XLSX.utils.book_append_sheet(workbook,sheet,'DRE');
  const blob=new Blob([XLSX.write(workbook,{bookType:'xlsx',type:'array'})],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
  const url=URL.createObjectURL(blob), a=document.createElement('a'); a.href=url;a.download=`dre_${ano}_${regime}.xlsx`;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
}
export const valorDrePdf = (v: number) => v === 0 ? '—' : fmt(v);
