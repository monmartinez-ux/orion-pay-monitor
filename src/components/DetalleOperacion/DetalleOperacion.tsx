import { MailOutlined } from '@ant-design/icons';
import { Alert, Descriptions, Modal, Skeleton, Tabs, Timeline } from 'antd';
import { useEffect, useState } from 'react';
import { DatosFactura, DatosInstruccion, Firmas } from '@/components/DatosOperacion/DatosOperacion';
import { EstadoVacio } from '@/components/EstadoVacio/EstadoVacio';
import { EtiquetaEtapa } from '@/components/EtiquetaEtapa/EtiquetaEtapa';
import { IndicadorPlazo } from '@/components/IndicadorPlazo/IndicadorPlazo';
import { RecorridoOperacion } from '@/components/RecorridoOperacion/RecorridoOperacion';
import { dinero, fecha, hora } from '@/domain/formato';
import { NIVELES } from '@/domain/parametros';
import { liquidar } from '@/domain/reglas';
import { useCatalogos, useMarcarVista, useOperacion } from '@/hooks/usePagos';
import { usePaneles } from '@/providers/PanelesProvider';
import { useUsuario } from '@/providers/SesionProvider';
import type { OperacionVista } from '@/types/pagos';
import { PieDetalle } from './PieDetalle';
import './DetalleOperacion.css';

/** Detalle de una operación, con las acciones que permite el perfil. */
export function DetalleOperacion() {
  const { panel, cerrar } = usePaneles();
  const { id: usuario } = useUsuario();
  const abierto = panel?.tipo === 'detalle';
  // Conserva la última operación mientras el diálogo termina de cerrarse
  const [id, setId] = useState<string>();
  const idActual = abierto ? panel.id : id;
  const { data: o } = useOperacion(idActual);
  const { mutate: marcarVista } = useMarcarVista();

  useEffect(() => {
    if (!abierto || !idActual) return;
    setId(idActual);
    marcarVista({ id: idActual, usuario });
  }, [abierto, idActual, usuario, marcarVista]);

  const nivel = o && !o.plazo.cerrada ? NIVELES[o.plazo.nivel].clave : 'atiempo';
  return (
    <Modal
      open={abierto}
      onCancel={cerrar}
      width="min(48rem, calc(100vw - 2rem))"
      centered
      destroyOnHidden
      className={`detalle-operacion detalle-operacion--${nivel}`}
      title={
        o && (
          <div className="detalle-operacion__cabeza">
            <div>
              {o.proveedorNombre}
              <p className="detalle-operacion__subtitulo">
                {o.id} · {o.lineas[0].desc}
              </p>
            </div>
            <p className="detalle-operacion__valor">{dinero(o.valor)}</p>
          </div>
        )
      }
      footer={o && <PieDetalle key={`${o.id}-${o.etapa}`} operacion={o} />}
    >
      {o ? (
        <>
          <div className="detalle-operacion__estado">
            <EtiquetaEtapa etapa={o.etapa} />
            <IndicadorPlazo operacion={o} />
          </div>
          <Tabs
            key={o.id}
            className="detalle-operacion__pestanas"
            items={[
              { key: 'resumen', label: 'Resumen', children: <Resumen operacion={o} /> },
              { key: 'valor', label: 'Liquidación', children: <DesgloseValor operacion={o} /> },
              { key: 'historial', label: 'Historial', children: <Historial operacion={o} /> },
              {
                key: 'correos',
                label: `Correos (${o.correos.length})`,
                children: <Correos operacion={o} />,
              },
            ]}
          />
        </>
      ) : (
        <Skeleton active paragraph={{ rows: 8 }} />
      )}
    </Modal>
  );
}

interface Props {
  operacion: OperacionVista;
}

function Resumen({ operacion: o }: Props) {
  const rechazada = o.etapa === 'rechazada';
  return (
    <div className="detalle-operacion__resumen">
      {o.motivo && (
        <Alert
          className={rechazada ? '' : 'detalle-operacion__correccion'}
          type={rechazada ? 'error' : 'info'}
          showIcon
          message={rechazada ? 'Motivo del rechazo' : 'Corrección solicitada'}
          description={o.motivo}
        />
      )}
      <RecorridoOperacion operacion={o} />
      {['autorizacion', 'pagar', 'pagada'].includes(o.etapa) && (
        <section>
          <h3>Firmas</h3>
          <Firmas operacion={o} />
        </section>
      )}
      <section>
        <h3>Factura</h3>
        <DatosFactura operacion={o} />
      </section>
      {o.cuentaOrigen && o.cuentaBen && (
        <section>
          <h3>Instrucción de pago</h3>
          <DatosInstruccion operacion={o} />
        </section>
      )}
    </div>
  );
}

function DesgloseValor({ operacion: o }: Props) {
  const { proveedores } = useCatalogos();
  const r = liquidar(o, proveedores[o.proveedor]);
  const filas: [string, string][] = [
    ['Base', dinero(r.base)],
    ['IVA', dinero(r.iva)],
    ['Total factura', dinero(r.total)],
    ['Retención en la fuente', `− ${dinero(r.retefuente)}`],
    ['Retención de IVA', `− ${dinero(r.reteiva)}`],
    ['Retención de ICA', `− ${dinero(r.reteica)}`],
    ['Neto a pagar', dinero(r.neto)],
  ];
  return (
    <>
      <Descriptions
        className="detalle-operacion__suma"
        bordered
        size="small"
        column={1}
        items={filas.map(([label, children]) => ({ key: label, label, children }))}
      />
      {r.notas.map((n) => (
        <p key={n} className="detalle-operacion__nota">
          {n}
        </p>
      ))}
    </>
  );
}

function Historial({ operacion: o }: Props) {
  const { nombreDe } = useCatalogos();
  return (
    <>
      {o.dia && <p className="detalle-operacion__dia">Movimientos del {fecha(o.dia)}</p>}
      <Timeline
        className="detalle-operacion__historial"
        items={[...o.hist].reverse().map((h, i) => ({
          key: i,
          color: h.u === 'sistema' ? 'gray' : 'blue',
          children: (
            <div className="detalle-operacion__movimiento">
              <time>{hora(h.h)}</time>
              <div>
                <strong>{h.a}</strong>
                <small>{nombreDe(h.u)}</small>
                {h.d && <p>{h.d}</p>}
              </div>
            </div>
          ),
        }))}
      />
    </>
  );
}

function Correos({ operacion: o }: Props) {
  if (!o.correos.length)
    return (
      <EstadoVacio titulo="Sin correos todavía" detalle="Aquí queda copia de cada aviso enviado." />
    );
  return (
    <ul className="detalle-operacion__correos">
      {[...o.correos].reverse().map((c, i) => (
        <li key={i}>
          <MailOutlined />
          <div>
            <strong>{c.asunto}</strong>
            <small>
              Para {c.para} · {hora(c.h)}
            </small>
          </div>
        </li>
      ))}
    </ul>
  );
}
