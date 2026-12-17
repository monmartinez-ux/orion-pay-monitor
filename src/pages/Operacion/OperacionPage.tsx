import { Skeleton } from 'antd';
import { useState } from 'react';
import { Navigate, useParams } from 'react-router-dom';
import { Pagina } from '@/components/Pagina/Pagina';
import { SIN_CONSULTAR } from '@/domain/listas';
import { HOY } from '@/domain/parametros';
import { estaAbierta, pasoDe, sugerirInstruccion } from '@/domain/reglas';
import { useCatalogos, useOperacion } from '@/hooks/usePagos';
import { useUsuario } from '@/providers/SesionProvider';
import type { Borrador, UsuarioId } from '@/types/pagos';
import { FormularioOperacion } from './FormularioOperacion';

function operacionNueva(asig: UsuarioId): Borrador {
  return {
    id: '',
    negocio: '',
    proveedor: '',
    etapa: 'registro',
    asig,
    ini: 0,
    paso: null,
    tipoDoc: 'FE',
    prefijo: '',
    numero: '',
    cufe: '',
    fEmision: '',
    fRecepcion: HOY,
    fVenc: '',
    moneda: 'COP',
    contrato: '',
    lineas: [{ concepto: '', desc: '', cc: '', base: null, ivaT: 19 }],
    soporte: '',
    obs: '',
    cuentaOrigen: '',
    cuentaBen: '',
    medio: 'ACH',
    fecha: '',
    ref: '',
    firmas: [
      { u: 'emoreno', h: null },
      { u: 'lgomez', h: null },
    ],
    motivo: '',
    pago: null,
    listas: SIN_CONSULTAR,
    quien: { registro: null, complemento: null },
    vista: false,
    hist: [],
    correos: [],
  };
}

/** Formulario del paso en el que está la operación: registro, complemento o pago. */
export function OperacionPage() {
  const { id } = useParams();
  const usuario = useUsuario();
  const catalogos = useCatalogos();
  // Quien abrió el formulario: cambiar de perfil no lo cierra antes de guardar
  const [responsable] = useState(usuario.id);
  const { data, isError } = useOperacion(id);

  if (!id) {
    return usuario.puede('registrar') || responsable !== usuario.id ? (
      <FormularioOperacion inicial={operacionNueva(responsable)} responsable={responsable} />
    ) : (
      <Navigate to="/bandeja" replace />
    );
  }
  if (isError) return <Navigate to="/bandeja" replace />;
  if (!data)
    return (
      <Pagina titulo="Operación" subtitulo="Cargando datos" variante="corta">
        <Skeleton active />
      </Pagina>
    );
  return <Existente key={data.id} datos={data} responsable={responsable} catalogos={catalogos} />;
}

function Existente({
  datos,
  responsable,
  catalogos,
}: {
  datos: Borrador;
  responsable: UsuarioId;
  catalogos: ReturnType<typeof useCatalogos>;
}) {
  // El formulario parte de los datos del momento en que se abrió, aunque la consulta se refresque
  const [inicial] = useState<Borrador | null>(() => {
    if (datos.asig !== responsable || !estaAbierta(datos)) return null;
    const paso = pasoDe(datos);
    if (paso === 'complemento') return sugerirInstruccion(datos, catalogos);
    return paso === 'pagar'
      ? { ...datos, resultado: 'si', refBanco: '', fechaPago: HOY, motivoBanco: '' }
      : datos;
  });
  return inicial ? (
    <FormularioOperacion inicial={inicial} responsable={responsable} />
  ) : (
    <Navigate to="/bandeja" replace />
  );
}
