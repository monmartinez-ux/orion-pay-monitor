import { Tag } from 'antd';
import type { PropsWithChildren, ReactNode } from 'react';
import { MARCA_CONTENIDO } from '@/hooks/useSobreContenido';
import './Pagina.css';

interface Props {
  titulo: string;
  subtitulo: ReactNode;
  extra?: ReactNode;
  /** tablero y bandeja: el encabezado termina a media tarjeta. corta: solo título. */
  variante: 'tablero' | 'bandeja' | 'corta';
}

/** Encabezado azul y contenido que lo corta por la mitad. */
export const Pagina = ({
  titulo,
  subtitulo,
  extra,
  variante,
  children,
}: PropsWithChildren<Props>) => (
  <div className={`pagina pagina--${variante}`}>
    <header className="pagina__portada">
      <p className="pagina__fecha">
        Pago a proveedores · Martes 15 de diciembre de 2026
        <Tag className="pagina__dia">Día hábil</Tag>
      </p>
      <div className="pagina__cabeza">
        <div>
          <h1>{titulo}</h1>
          <div className="pagina__subtitulo">{subtitulo}</div>
        </div>
        {extra}
      </div>
    </header>
    <div className="pagina__contenido" {...{ [MARCA_CONTENIDO]: '' }}>
      {children}
    </div>
  </div>
);
