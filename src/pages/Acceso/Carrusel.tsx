import {
  BankOutlined,
  BellOutlined,
  CaretRightOutlined,
  ExclamationCircleOutlined,
  FileTextOutlined,
  InfoCircleOutlined,
  LeftOutlined,
  PauseOutlined,
  RightOutlined,
  SafetyCertificateOutlined,
  WalletOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import { Button, Carousel } from 'antd';
import type { CarouselRef } from 'antd/es/carousel';
import { useRef, useState, type ReactNode } from 'react';
import { usePreferencias } from '@/providers/PreferenciasProvider';
import './Carrusel.css';

const menosMovimiento = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const LAMINAS: { titulo: string; texto: string; escena: ReactNode }[] = [
  {
    titulo: 'Alertas en tiempo real',
    texto: 'ORION avisa antes de que un pago se venza y escala solo cuando hace falta.',
    escena: (
      <>
        <span className="escena__campana">
          <BellOutlined />
          <b>3</b>
        </span>
        {(
          [
            ['informativa', <InfoCircleOutlined />, 'Quedan 30 min', 'PAG-000148 · Complemento'],
            [
              'advertencia',
              <WarningOutlined />,
              'Quedan 20 min',
              'Recordatorio enviado por correo',
            ],
            ['critica', <ExclamationCircleOutlined />, 'Venció el plazo', 'Escalada a jefatura'],
          ] as const
        ).map(([clave, icono, titulo, texto]) => (
          <div key={clave} className={`escena__alerta escena__alerta--${clave}`}>
            <span className="escena__icono">{icono}</span>
            <span>
              <strong>{titulo}</strong>
              <small>{texto}</small>
            </span>
          </div>
        ))}
      </>
    ),
  },
  {
    titulo: 'Cada vencimiento, a la vista',
    texto: 'Un mapa del día muestra qué vence primero y cuánto falta para el cierre del banco.',
    escena: (
      <div className="escena__mapa">
        {['Registro', 'Autorización', 'Por pagar'].map((carril, i) => (
          <div key={carril} className={`escena__carril escena__carril--${i + 1}`}>
            {carril}
            <i />
            <i />
          </div>
        ))}
        <b className="escena__ahora">Ahora</b>
        <b className="escena__cierre">Cierre</b>
      </div>
    ),
  },
  {
    titulo: 'Dos firmas, un solo recorrido',
    texto: 'Cada paso lo hace una persona distinta y queda registrado quién hizo qué.',
    escena: (
      <div className="escena__ruta">
        {(
          [
            ['Registro', <FileTextOutlined />],
            ['Complemento', <BankOutlined />],
            ['Dos firmas', <SafetyCertificateOutlined />],
            ['Pago', <WalletOutlined />],
          ] as const
        ).map(([paso, icono], i) => (
          <div key={paso} className={`escena__paso escena__paso--${i + 1}`}>
            <span>{icono}</span>
            <small>{paso}</small>
          </div>
        ))}
      </div>
    ),
  },
  {
    titulo: 'La carga del equipo, en equilibrio',
    texto: 'Vea quién tiene más pendientes y reparta las operaciones en segundos.',
    escena: (
      <div className="escena__reparto">
        {(
          [
            ['MR', 6, 'baja'],
            ['MC', 3, 'igual'],
            ['DP', 4, 'sube'],
          ] as const
        ).map(([iniciales, bloques, clave]) => (
          <div key={iniciales} className={`escena__fila escena__fila--${clave}`}>
            <span>{iniciales}</span>
            {Array.from({ length: bloques }, (_, i) => (
              <i key={i} />
            ))}
          </div>
        ))}
      </div>
    ),
  },
];

/** Presentación de ORION. Cambia cada 7 s y se puede pausar. */
export function Carrusel() {
  const { animaciones } = usePreferencias();
  const [enPausa, setEnPausa] = useState(menosMovimiento || !animaciones);
  const carrusel = useRef<CarouselRef>(null);
  return (
    <section
      className="carrusel"
      aria-roledescription="carrusel"
      aria-label="Qué puede hacer con ORION"
    >
      <Carousel
        ref={carrusel}
        effect="fade"
        autoplay={enPausa ? false : { dotDuration: true }}
        autoplaySpeed={7000}
        pauseOnHover={false}
      >
        {LAMINAS.map((l) => (
          <article key={l.titulo} className="carrusel__lamina">
            <div className="escena" aria-hidden="true">
              {l.escena}
            </div>
            <h2>{l.titulo}</h2>
            <p>{l.texto}</p>
          </article>
        ))}
      </Carousel>
      <div className="carrusel__controles">
        <Button
          ghost
          shape="circle"
          icon={<LeftOutlined />}
          aria-label="Anterior"
          onClick={() => carrusel.current?.prev()}
        />
        <Button
          ghost
          shape="circle"
          icon={enPausa ? <CaretRightOutlined /> : <PauseOutlined />}
          aria-label={enPausa ? 'Reproducir presentación' : 'Pausar presentación'}
          onClick={() => setEnPausa((p) => !p)}
        />
        <Button
          ghost
          shape="circle"
          icon={<RightOutlined />}
          aria-label="Siguiente"
          onClick={() => carrusel.current?.next()}
        />
      </div>
    </section>
  );
}
