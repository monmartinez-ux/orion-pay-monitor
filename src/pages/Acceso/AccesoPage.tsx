import { ArrowRightOutlined } from '@ant-design/icons';
import { Button, Card, Form, Input, Radio } from 'antd';
import { useNavigate } from 'react-router-dom';
import { useCatalogosQuery } from '@/hooks/usePagos';
import { useSesion } from '@/providers/SesionProvider';
import { llano } from '@/domain/formato';
import { Carrusel } from './Carrusel';
import './AccesoPage.css';

const PERFIL_INICIAL = 'emoreno';
const PERFILES = [
  { id: 'psalazar', nombre: 'Gerencia', detalle: 'Sigue los resultados y tendencias del mes' },
  { id: 'emoreno', nombre: 'Jefe de operaciones', detalle: 'Ve el tablero, reasigna y autoriza' },
  { id: 'mcastro', nombre: 'Analista', detalle: 'Registra, complementa y corrige' },
  { id: 'lgomez', nombre: 'Autorizadora', detalle: 'Da la segunda firma' },
  { id: 'jrios', nombre: 'Tesorero', detalle: 'Confirma el pago del banco' },
];

/** Acceso de demostración: se elige un perfil, sin contraseña. */
export function AccesoPage() {
  const { entrar } = useSesion();
  const { data } = useCatalogosQuery();
  const navegar = useNavigate();
  const [form] = Form.useForm<{ perfil: string }>();
  const perfil = Form.useWatch('perfil', form) ?? PERFIL_INICIAL;
  const usuario = llano(data?.usuarios[perfil]?.nombre ?? '').replace(' ', '.');

  return (
    <main className="acceso">
      <div className="acceso__marca">
        <Orbitas />
        <img
          className="acceso__logo"
          src="./img/ORION_logo_negativo.svg"
          alt="ORION, by Kilonova Soft"
          width={249}
          height={140}
        />
        <Carrusel />
      </div>
      <Card className="acceso__panel" variant="borderless">
        <Form
          form={form}
          layout="vertical"
          className="acceso__formulario"
          requiredMark={false}
          initialValues={{ perfil: PERFIL_INICIAL }}
          onFinish={(v) => {
            entrar(v.perfil);
            navegar('/');
          }}
        >
          <h1>Bienvenido</h1>
          <p className="acceso__nota">
            Esta es una maqueta: elija un perfil para recorrer el flujo. No escriba contraseñas
            reales.
          </p>
          <Form.Item name="perfil" label="Entrar como">
            <Radio.Group className="acceso__perfiles">
              {PERFILES.map((p) => (
                <Radio key={p.id} value={p.id} className="acceso__perfil">
                  <strong>{p.nombre}</strong>
                  <small>{p.detalle}</small>
                </Radio>
              ))}
            </Radio.Group>
          </Form.Item>
          <Form.Item
            label="Usuario"
            htmlFor="acceso-usuario"
            extra="Se completa según el perfil elegido."
          >
            <Input id="acceso-usuario" value={usuario} readOnly />
          </Form.Item>
          <Button
            type="primary"
            size="large"
            block
            htmlType="submit"
            icon={<ArrowRightOutlined />}
            iconPosition="end"
          >
            Iniciar sesión
          </Button>
        </Form>
      </Card>
    </main>
  );
}

/** Órbitas de fondo, tomadas del anillo del logo. */
const ESTRELLAS = [
  [90, 120, 3],
  [690, 90, 2.5],
  [730, 610, 3],
  [60, 560, 2.5],
  [300, 60, 2],
  [520, 750, 3],
  [210, 300, 2],
  [600, 250, 2],
];
const Orbitas = () => (
  <svg className="orbitas" viewBox="0 0 800 800" aria-hidden="true" focusable="false">
    <g className="orbitas__anillo">
      <circle className="orbitas__linea" cx="400" cy="400" r="250" />
      <circle className="orbitas__astro" cx="650" cy="400" r="5" />
    </g>
    <g className="orbitas__anillo orbitas__anillo--lento">
      <circle className="orbitas__linea" cx="400" cy="400" r="370" />
      <circle className="orbitas__astro orbitas__astro--naranja" cx="400" cy="30" r="7" />
      <circle className="orbitas__astro" cx="138" cy="662" r="4" />
    </g>
    <g className="orbitas__cielo">
      {ESTRELLAS.map(([cx, cy, r]) => (
        <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={r} />
      ))}
    </g>
  </svg>
);
