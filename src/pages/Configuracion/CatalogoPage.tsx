import { ArrowLeftOutlined, SearchOutlined } from '@ant-design/icons';
import { Card, Input, Table } from 'antd';
import { useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { Pagina } from '@/components/Pagina/Pagina';
import { CATALOGOS, type Catalogo } from '@/domain/configuracion';
import { llano } from '@/domain/formato';
import { useTablaCatalogo } from '@/hooks/usePagos';
import { useUsuario } from '@/providers/SesionProvider';
import { BotonFavorito } from './BotonFavorito';
import { FormularioTiempos } from './FormularioTiempos';
import './CatalogoPage.css';

/** Un catálogo. Tiempos y alertas se edita aquí; los demás muestran datos de ejemplo. */
export function CatalogoPage() {
  const { id } = useParams();
  const { puede, inicio } = useUsuario();
  const catalogo = CATALOGOS.find((c) => c.id === id);

  if (!puede('configurar')) return <Navigate to={inicio} replace />;
  if (!catalogo) return <Navigate to="/configuracion" replace />;
  return (
    <Pagina variante="corta" titulo={catalogo.nombre} subtitulo={catalogo.detalle}>
      <Card
        title={
          <Link to="/configuracion">
            <ArrowLeftOutlined /> Configuración
          </Link>
        }
        extra={<BotonFavorito catalogo={catalogo} />}
      >
        {catalogo.id === 'tiempos' ? (
          <FormularioTiempos />
        ) : (
          <Consulta key={catalogo.id} catalogo={catalogo} />
        )}
      </Card>
    </Pagina>
  );
}

function Consulta({ catalogo }: { catalogo: Catalogo }) {
  const { data, isPending } = useTablaCatalogo(catalogo.id);
  const [q, setQ] = useState('');
  const filas = (data?.filas ?? []).filter((f) => llano(f.join(' ')).includes(llano(q.trim())));
  return (
    <>
      <div className="catalogo__barra">
        <Input
          allowClear
          className="catalogo__buscar"
          prefix={<SearchOutlined />}
          aria-label={`Buscar en ${catalogo.nombre}`}
          placeholder="Buscar en la lista"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <p>Datos de ejemplo. En esta maqueta se consultan, no se editan.</p>
      </div>
      <Table
        loading={isPending}
        rowKey={(f) => f.join('|')}
        dataSource={filas}
        pagination={false}
        scroll={{ x: 'max-content' }}
        columns={(data?.columnas ?? []).map((title, i) => ({
          key: title,
          title,
          render: (_: unknown, f: string[]) => f[i],
        }))}
      />
    </>
  );
}
