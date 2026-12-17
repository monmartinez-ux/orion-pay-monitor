import {
  CheckOutlined,
  ExclamationCircleOutlined,
  InboxOutlined,
  PlusOutlined,
  RollbackOutlined,
  SafetyCertificateOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import { Button, Card, Skeleton } from 'antd';
import { useNavigate } from 'react-router-dom';
import { CierreBancario } from '@/components/CierreBancario/CierreBancario';
import { ACCION } from '@/components/DetalleOperacion/PieDetalle';
import { EstadoVacio } from '@/components/EstadoVacio/EstadoVacio';
import { EtiquetaEtapa } from '@/components/EtiquetaEtapa/EtiquetaEtapa';
import { ICONO_NIVEL } from '@/components/iconos';
import { IndicadorPlazo } from '@/components/IndicadorPlazo/IndicadorPlazo';
import { Pagina } from '@/components/Pagina/Pagina';
import { TarjetaKpi } from '@/components/TarjetaKpi/TarjetaKpi';
import { dinero, plural } from '@/domain/formato';
import { NIVELES } from '@/domain/parametros';
import { esTareaDe, porUrgencia } from '@/domain/reglas';
import { useJornada } from '@/hooks/usePagos';
import { usePaneles } from '@/providers/PanelesProvider';
import { useUsuario } from '@/providers/SesionProvider';
import { useTiempoReal } from '@/providers/TiempoRealProvider';
import type { OperacionVista } from '@/types/pagos';
import './BandejaPage.css';

const suma = (l: OperacionVista[]) => l.reduce((s, o) => s + o.valor, 0);

function saludo(ahora: number) {
  if (ahora < 720) return 'Buenos días';
  return ahora < 1140 ? 'Buenas tardes' : 'Buenas noches';
}

/** Lo que la persona tiene por hacer, en orden de urgencia, y lo que ya tramitó. */
export function BandejaPage() {
  const usuario = useUsuario();
  const { data } = useJornada();
  const { verOperacion } = usePaneles();
  const navegar = useNavigate();
  const nombre = usuario.nombre.split(' ')[0];

  if (!data)
    return (
      <Pagina titulo={`Hola, ${nombre}`} subtitulo="Cargando su bandeja" variante="bandeja">
        <Skeleton active />
      </Pagina>
    );

  const u = usuario.id;
  const cola = data.operaciones.filter((o) => esTareaDe(o, u)).sort(porUrgencia);
  const hechas = data.operaciones.filter(
    (o) =>
      !esTareaDe(o, u) &&
      (o.quien.registro === u ||
        o.quien.complemento === u ||
        o.firmas.some((f) => f.u === u && f.h) ||
        (o.etapa === 'pagada' && o.asig === u)),
  );
  const deNivel = (n: number) => cola.filter((o) => o.plazo.nivel === n);

  return (
    <Pagina
      variante="bandeja"
      titulo={`${saludo(data.ahora)}, ${nombre}`}
      subtitulo={<CierreBancario ahora={data.ahora} cierre={data.tiempos.cierreBanco} />}
      extra={
        usuario.puede('registrar') && (
          <Button
            className="bandeja__nueva"
            icon={<PlusOutlined />}
            onClick={() => navegar('/operaciones/nueva')}
          >
            Nueva operación
          </Button>
        )
      }
    >
      <section className="bandeja__totales" aria-label="Resumen de su bandeja">
        <TarjetaKpi
          titulo="Por hacer"
          icono={InboxOutlined}
          color="pendiente"
          cantidad={cola.length}
          valor={suma(cola)}
        />
        <TarjetaKpi
          titulo="Críticas"
          icono={ExclamationCircleOutlined}
          color="critica"
          cantidad={deNivel(3).length}
          valor={suma(deNivel(3))}
        />
        <TarjetaKpi
          titulo="En advertencia"
          icono={WarningOutlined}
          color="advertencia"
          cantidad={deNivel(2).length}
          valor={suma(deNivel(2))}
        />
        <TarjetaKpi
          titulo="Ya tramitadas"
          icono={CheckOutlined}
          color="hecho"
          cantidad={hechas.length}
          valor={suma(hechas)}
        />
      </section>

      <section aria-labelledby="titulo-cola">
        <h2 id="titulo-cola" className="bandeja__titulo">
          Lo siguiente en su cola
        </h2>
        {cola.length ? (
          <ol className="bandeja__cola">
            {cola.map((o) => (
              <FilaCola key={o.id} operacion={o} />
            ))}
          </ol>
        ) : (
          <Card>
            <EstadoVacio
              titulo="Su bandeja está al día"
              detalle="Le avisaremos cuando reciba una operación."
            />
          </Card>
        )}
      </section>

      {hechas.length > 0 && (
        <Card
          title={<h2>Seguimiento de lo que tramitó</h2>}
          extra={plural(hechas.length, 'operación', 'operaciones')}
        >
          <ul>
            {hechas.map((o) => (
              <li key={o.id} className="bandeja__hecha">
                <Button type="link" onClick={() => verOperacion(o.id)}>
                  {o.id}
                </Button>
                <span>{o.proveedorNombre}</span>
                <EtiquetaEtapa etapa={o.etapa} />
                <span className="bandeja__valor">{dinero(o.valor)}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </Pagina>
  );
}

function FilaCola({ operacion: o }: { operacion: OperacionVista }) {
  const { verOperacion } = usePaneles();
  const { reciente } = useTiempoReal();
  const navegar = useNavigate();
  const Icono = ICONO_NIVEL[o.plazo.nivel];
  const critica = o.plazo.nivel === 3;
  const revisa = o.etapa === 'autorizacion';
  return (
    <li
      className={`bandeja__fila bandeja__fila--${NIVELES[o.plazo.nivel].clave} ${o.id === reciente ? 'bandeja__fila--reciente' : ''}`}
    >
      <span className={`bandeja__icono ${critica && !o.vista ? 'bandeja__icono--late' : ''}`}>
        <Icono />
      </span>
      <div className="bandeja__dato">
        <Button type="link" onClick={() => verOperacion(o.id)}>
          {o.proveedorNombre}
        </Button>
        <small>
          {o.id} · {o.lineas[0].desc}
        </small>
        {o.listas.resultado === 'posible' && (
          <p className="bandeja__motivo bandeja__motivo--listas">
            <SafetyCertificateOutlined /> Posible coincidencia en listas cautelares
          </p>
        )}
        {o.etapa === 'devuelta' && (
          <p className="bandeja__motivo">
            <RollbackOutlined /> {o.motivo}
          </p>
        )}
      </div>
      <IndicadorPlazo operacion={o} icono={false} barra={!critica} />
      <EtiquetaEtapa etapa={o.etapa} />
      <span className="bandeja__valor">{dinero(o.valor)}</span>
      <Button
        type="primary"
        aria-label={`${revisa ? 'Revisar y autorizar' : ACCION[o.etapa]} ${o.id}`}
        onClick={() => (revisa ? verOperacion(o.id) : navegar(`/operaciones/${o.id}`))}
      >
        {revisa ? 'Revisar' : ACCION[o.etapa]}
      </Button>
    </li>
  );
}
