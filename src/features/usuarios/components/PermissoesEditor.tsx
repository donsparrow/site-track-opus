import { Shield } from 'lucide-react';
import { Switch } from '@/components/ui/switch';
import { MODULOS, MODULO_LABELS } from '@/hooks/usePermissions';
import { podeAcessarFinanceiro } from '@/features/financeiro/filtros';
import type { PermissaoState } from '../types';

interface Props {
  role: string;
  perms: PermissaoState;
  setPerms: (p: PermissaoState) => void;
  disabled?: boolean;
}

export default function PermissoesEditor({ role, perms, setPerms, disabled }: Props) {
  const toggle = (modulo: string, field: 'v' | 'c' | 'e' | 'x') => {
    if (modulo === 'financeiro' && !podeAcessarFinanceiro(role)) return;
    setPerms({
      ...perms,
      [modulo]: { ...perms[modulo], [field]: !perms[modulo][field] },
    });
  };

  return (
    <div className="border rounded-md overflow-hidden">
      <div className="bg-muted px-3 py-2 flex items-center gap-2">
        <Shield className="h-4 w-4 text-muted-foreground" />
        <span className="text-sm font-medium">Permissões de Acesso</span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b bg-muted/50">
              <th className="text-left px-3 py-2 font-medium">Módulo</th>
              <th className="text-center px-2 py-2 font-medium">Ver</th>
              <th className="text-center px-2 py-2 font-medium">Criar</th>
              <th className="text-center px-2 py-2 font-medium">Editar</th>
              <th className="text-center px-2 py-2 font-medium">Excluir</th>
            </tr>
          </thead>
          <tbody>
            {MODULOS.map(m => (
              <tr key={m} className="border-b last:border-b-0">
                <td className="px-3 py-2 text-muted-foreground">{MODULO_LABELS[m]}{m === 'financeiro' && !podeAcessarFinanceiro(role) && <p className="mt-1 text-xs text-muted-foreground">Exclusivo do diretor</p>}</td>
                <td className="text-center px-2 py-2">
                  <Switch checked={m === 'financeiro' && !podeAcessarFinanceiro(role) ? false : perms[m]?.v || false} onCheckedChange={() => toggle(m, 'v')} disabled={disabled || (m === 'financeiro' && !podeAcessarFinanceiro(role))} />
                </td>
                <td className="text-center px-2 py-2">
                  <Switch checked={m === 'financeiro' && !podeAcessarFinanceiro(role) ? false : perms[m]?.c || false} onCheckedChange={() => toggle(m, 'c')} disabled={disabled || (m === 'financeiro' && !podeAcessarFinanceiro(role))} />
                </td>
                <td className="text-center px-2 py-2">
                  <Switch checked={m === 'financeiro' && !podeAcessarFinanceiro(role) ? false : perms[m]?.e || false} onCheckedChange={() => toggle(m, 'e')} disabled={disabled || (m === 'financeiro' && !podeAcessarFinanceiro(role))} />
                </td>
                <td className="text-center px-2 py-2">
                  <Switch checked={m === 'financeiro' && !podeAcessarFinanceiro(role) ? false : perms[m]?.x || false} onCheckedChange={() => toggle(m, 'x')} disabled={disabled || (m === 'financeiro' && !podeAcessarFinanceiro(role))} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
