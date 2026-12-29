import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from '@/components/ui/alert-dialog';
import { fmt } from '../utils';

export default function ReduzirTotalReceitaDialog({ alvo, pending, onClose, onConfirm }: {
  alvo: { id: string; total: number; soma: number } | null;
  pending: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return <AlertDialog open={!!alvo} onOpenChange={open => { if (!open && !pending) onClose(); }}>
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle>Reduzir o total da receita?</AlertDialogTitle>
        <AlertDialogDescription>O valor total da receita passará de {fmt(alvo?.total ?? 0)} para {fmt(alvo?.soma ?? 0)}. Use isto quando o valor do contrato foi corrigido para menos.</AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel disabled={pending}>Cancelar</AlertDialogCancel>
        <AlertDialogAction disabled={pending} onClick={event => { event.preventDefault(); onConfirm(); }}>{pending ? 'Salvando…' : 'Confirmar redução'}</AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>;
}