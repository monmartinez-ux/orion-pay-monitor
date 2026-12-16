import { duracion } from '@/domain/formato';
import { SLA } from '@/domain/parametros';

export function CierreBancario({ ahora }: { ahora: number }) {
  const m = SLA.cierreBanco - ahora;
  return m > 0 ? (
    <p>
      Faltan <strong>{duracion(m)}</strong> para el cierre bancario
    </p>
  ) : (
    <p>
      El banco cerró hace <strong>{duracion(m)}</strong>
    </p>
  );
}
