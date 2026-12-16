import { Button } from 'antd';
import { estaAbierta, firmaPendiente } from '@/domain/reglas';
import { useRecordar } from '@/hooks/usePagos';
import { usePaneles } from '@/providers/PanelesProvider';
import { useUsuario } from '@/providers/SesionProvider';
import type { OperacionVista } from '@/types/pagos';

/** El siguiente paso útil para jefatura: revisar, recordar, reasignar o solo ver. */
export function AccionJefatura({ operacion: o }: { operacion: OperacionVista }) {
  const { id: usuario } = useUsuario();
  const { verOperacion, abrirReasignar } = usePaneles();
  const recordar = useRecordar();
  const { asig } = o;

  if (o.etapa === 'autorizacion' && firmaPendiente(o, usuario)) {
    return (
      <Button
        type="primary"
        size="small"
        aria-label={`Revisar ${o.id}`}
        onClick={() => verOperacion(o.id)}
      >
        Revisar
      </Button>
    );
  }
  if (o.etapa === 'autorizacion') {
    return (
      <Button
        size="small"
        loading={recordar.isPending}
        aria-label={`Enviar recordatorio de ${o.id}`}
        onClick={() => recordar.mutate({ id: o.id, usuario })}
      >
        Recordar
      </Button>
    );
  }
  if (asig && estaAbierta(o)) {
    return (
      <Button
        size="small"
        aria-label={`Reasignar ${o.id}`}
        onClick={() => abrirReasignar(asig, [o.id])}
      >
        Reasignar
      </Button>
    );
  }
  return (
    <Button size="small" aria-label={`Ver ${o.id}`} onClick={() => verOperacion(o.id)}>
      Ver
    </Button>
  );
}
