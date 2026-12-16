import { AppstoreOutlined, HistoryOutlined, InboxOutlined } from '@ant-design/icons';
import type { ReactNode } from 'react';
import { Numeral } from '@/components/Numeral/Numeral';
import { esTareaDe } from '@/domain/reglas';
import { useJornada } from '@/hooks/usePagos';
import { useUsuario } from '@/providers/SesionProvider';
import type { Nivel } from '@/types/pagos';

export interface Seccion {
  ruta: string;
  nombre: string;
  icono: ReactNode;
  pendientes: number;
}

/** Secciones que ve cada perfil, con sus pendientes. */
export function useSecciones(): Seccion[] {
  const usuario = useUsuario();
  const { data } = useJornada();
  const mias = data?.operaciones.filter((o) => esTareaDe(o, usuario.id)) ?? [];
  const nivel = mias.reduce<Nivel>((n, o) => (o.plazo.nivel > n ? o.plazo.nivel : n), 0);
  const late = mias.some((o) => o.plazo.nivel === 3 && !o.vista);
  const secciones: Seccion[] = [
    {
      ruta: '/bandeja',
      nombre: 'Mi bandeja',
      pendientes: mias.length,
      icono: (
        <Numeral cuenta={mias.length} nivel={nivel} late={late}>
          <InboxOutlined />
        </Numeral>
      ),
    },
    { ruta: '/historico', nombre: 'Histórico', icono: <HistoryOutlined />, pendientes: 0 },
  ];
  return usuario.esJefe
    ? [
        { ruta: '/tablero', nombre: 'Tablero', icono: <AppstoreOutlined />, pendientes: 0 },
        ...secciones,
      ]
    : secciones;
}

/** Los formularios pertenecen a la bandeja. */
export const seccionActiva = (ruta: string) =>
  ruta.startsWith('/operaciones') ? '/bandeja' : ruta;
