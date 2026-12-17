import {
  ArrowRightOutlined,
  CheckOutlined,
  FileTextOutlined,
  MailOutlined,
  RollbackOutlined,
  TeamOutlined,
} from '@ant-design/icons';
import { Button, Form, Input, Radio } from 'antd';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { dinero } from '@/domain/formato';
import { estaAbierta, firmaPendiente } from '@/domain/reglas';
import { useCatalogos, useDecidir, useRecordar } from '@/hooks/usePagos';
import { usePaneles } from '@/providers/PanelesProvider';
import { useUsuario } from '@/providers/SesionProvider';
import type { Decision, OperacionVista, PasoCorregible } from '@/types/pagos';
import './PieDetalle.css';

export const ACCION: Record<string, string> = {
  registro: 'Registrar',
  complemento: 'Complementar',
  devuelta: 'Corregir',
  pagar: 'Confirmar pago',
};

/** Botones según lo que la persona puede hacer con la operación. */
export function PieDetalle({
  operacion: o,
  alGenerarReporte,
}: {
  operacion: OperacionVista;
  alGenerarReporte: () => void;
}) {
  const usuario = useUsuario();
  const { cerrar, abrirReasignar } = usePaneles();
  const navegar = useNavigate();
  const recordar = useRecordar();
  const [decision, setDecision] = useState<Decision | null>(null);

  const reporte = (
    <Button className="pie-detalle__reporte" icon={<FileTextOutlined />} onClick={alGenerarReporte}>
      Generar reporte
    </Button>
  );

  if (decision)
    return <FormularioDecision operacion={o} tipo={decision} alVolver={() => setDecision(null)} />;

  if (o.etapa === 'autorizacion' && firmaPendiente(o, usuario.id)) {
    return (
      <div className="pie-detalle">
        {reporte}
        <Button danger onClick={() => setDecision('rechazar')}>
          Rechazar
        </Button>
        <Button icon={<RollbackOutlined />} onClick={() => setDecision('devolver')}>
          Pedir corrección
        </Button>
        <Button type="primary" icon={<CheckOutlined />} onClick={() => setDecision('autorizar')}>
          Autorizar
        </Button>
      </div>
    );
  }
  if (o.asig === usuario.id && estaAbierta(o)) {
    return (
      <div className="pie-detalle">
        {reporte}
        <Button
          type="primary"
          icon={<ArrowRightOutlined />}
          onClick={() => {
            cerrar();
            navegar(`/operaciones/${o.id}`);
          }}
        >
          {ACCION[o.etapa]}
        </Button>
      </div>
    );
  }
  if (usuario.esJefe && o.etapa === 'autorizacion') {
    return (
      <div className="pie-detalle">
        {reporte}
        <Button
          type="primary"
          icon={<MailOutlined />}
          loading={recordar.isPending}
          onClick={() => recordar.mutate({ id: o.id, usuario: usuario.id }, { onSuccess: cerrar })}
        >
          Enviar recordatorio
        </Button>
      </div>
    );
  }
  if (usuario.esJefe && o.asig && estaAbierta(o)) {
    const de = o.asig;
    return (
      <div className="pie-detalle">
        {reporte}
        <Button type="primary" icon={<TeamOutlined />} onClick={() => abrirReasignar(de, [o.id])}>
          Reasignar
        </Button>
      </div>
    );
  }
  return (
    <div className="pie-detalle">
      {reporte}
      <Button onClick={cerrar}>Cerrar</Button>
    </div>
  );
}

const TEXTOS: Record<Decision, { campo: string; enviar: string }> = {
  autorizar: { campo: 'Observación (opcional)', enviar: 'Autorizar pago' },
  devolver: { campo: 'Qué debe corregirse', enviar: 'Enviar solicitud' },
  rechazar: { campo: 'Motivo del rechazo', enviar: 'Rechazar operación' },
};

function FormularioDecision({
  operacion: o,
  tipo,
  alVolver,
}: {
  operacion: OperacionVista;
  tipo: Decision;
  alVolver: () => void;
}) {
  const { id: usuario } = useUsuario();
  const { nombreDe } = useCatalogos();
  const { cerrar } = usePaneles();
  const decidir = useDecidir();
  const titulo = {
    autorizar: `Autorizar ${dinero(o.valor)} a ${o.proveedorNombre}`,
    devolver: 'Pedir corrección',
    rechazar: 'Rechazar definitivamente',
  }[tipo];

  return (
    <Form
      className="pie-detalle__decision"
      layout="vertical"
      requiredMark={false}
      initialValues={{ paso: 'complemento' as PasoCorregible, texto: '' }}
      onFinish={({ texto, paso = 'complemento' }: { texto: string; paso?: PasoCorregible }) =>
        decidir.mutate(
          { id: o.id, usuario, tipo, texto: texto.trim(), paso },
          { onSuccess: cerrar },
        )
      }
    >
      <h3>{titulo}</h3>
      {tipo === 'rechazar' && (
        <p>No podrá pagarse ni reabrirse. Para un error corregible, pida corrección.</p>
      )}
      {tipo === 'devolver' && (
        <Form.Item name="paso" label="Devolver a">
          <Radio.Group
            options={[
              {
                value: 'complemento',
                label: `Instrucción de pago (${nombreDe(o.quien.complemento)})`,
              },
              {
                value: 'registro',
                label: `Registro de la factura (${nombreDe(o.quien.registro)})`,
              },
            ]}
          />
        </Form.Item>
      )}
      <Form.Item
        name="texto"
        label={TEXTOS[tipo].campo}
        validateTrigger="onSubmit"
        rules={
          tipo === 'autorizar'
            ? []
            : [
                {
                  required: true,
                  whitespace: true,
                  min: 10,
                  message: 'Explique el motivo con al menos 10 caracteres.',
                },
              ]
        }
      >
        <Input.TextArea rows={2} maxLength={500} autoFocus />
      </Form.Item>
      <div className="pie-detalle">
        <Button onClick={alVolver}>Volver</Button>
        <Button
          type="primary"
          danger={tipo === 'rechazar'}
          htmlType="submit"
          loading={decidir.isPending}
        >
          {TEXTOS[tipo].enviar}
        </Button>
      </div>
    </Form>
  );
}
