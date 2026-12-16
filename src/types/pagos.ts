/** Tipos del dominio. Son el contrato entre la interfaz y la API. */

export type UsuarioId = string;
export type Etapa =
  'registro' | 'complemento' | 'autorizacion' | 'devuelta' | 'pagar' | 'pagada' | 'rechazada';
/** Paso que hace una persona con formulario. */
export type Paso = 'registro' | 'complemento' | 'pagar';
export type PasoCorregible = 'registro' | 'complemento';
export type Permiso = 'supervisar' | 'autorizar' | 'registrar' | 'complementar' | 'pagar';
export type Grupo = 'jefe' | 'autoriza' | 'analista' | 'tesoreria';
/** 0 a tiempo, 1 informativa, 2 advertencia, 3 crítica. */
export type Nivel = 0 | 1 | 2 | 3;

export interface Usuario {
  nombre: string;
  iniciales: string;
  rol: string;
  grupo: Grupo;
  permisos: Permiso[];
}

export interface CuentaNegocio {
  id: string;
  banco: string;
  tipo: string;
  num: string;
  saldo: number;
}
export interface CuentaProveedor {
  id: string;
  banco: string;
  tipo: string;
  num: string;
  estado: string;
}

export interface Negocio {
  nombre: string;
  cliente: string;
  exigeContrato: boolean;
  cuentas: CuentaNegocio[];
  centrosCosto: string[];
}

export interface Proveedor {
  nombre: string;
  documento: string;
  tipo: string;
  responsableIva: boolean;
  autorretenedor: boolean;
  granContribuyente: boolean;
  plazo: number;
  cuentas: CuentaProveedor[];
}

export interface Catalogos {
  usuarios: Record<UsuarioId, Usuario>;
  negocios: Record<string, Negocio>;
  proveedores: Record<string, Proveedor>;
}

export interface Linea {
  concepto: string;
  desc: string;
  cc: string;
  base: number | null;
  ivaT: number;
}

export interface Firma {
  u: UsuarioId;
  h: number | null;
}
/** h: hora en minutos desde la medianoche; u: quién; a: acción; d: detalle. */
export interface Movimiento {
  h: number;
  u: UsuarioId;
  a: string;
  d: string;
}
export interface Correo {
  h: number;
  para: string;
  asunto: string;
}
export interface Pago {
  ref: string;
  fecha: string;
  egreso: string;
  h: number;
}

export interface Operacion {
  id: string;
  negocio: string;
  proveedor: string;
  etapa: Etapa;
  asig: UsuarioId | null;
  /** Minuto en el que empezó la etapa actual. */
  ini: number;
  /** En una operación devuelta, el paso que debe corregirse. */
  paso: PasoCorregible | null;
  tipoDoc: string;
  prefijo: string;
  numero: string;
  cufe: string;
  fEmision: string;
  fRecepcion: string;
  fVenc: string;
  moneda: string;
  contrato: string;
  lineas: Linea[];
  soporte: string;
  obs: string;
  cuentaOrigen: string;
  cuentaBen: string;
  medio: string;
  fecha: string;
  ref: string;
  firmas: Firma[];
  motivo: string;
  pago: Pago | null;
  quien: Record<PasoCorregible, UsuarioId | null>;
  /** Alguien ya la abrió desde su última alerta: la animación se detiene. */
  vista: boolean;
  /** Solo en operaciones de días anteriores. */
  dia?: string;
  hist: Movimiento[];
  correos: Correo[];
}

/** Operación más los datos del formulario de pago, que no se guardan como tales. */
export interface Borrador extends Operacion {
  resultado?: 'si' | 'no';
  motivoBanco?: string;
  refBanco?: string;
  fechaPago?: string;
}

export interface Plazo {
  nivel: Nivel;
  texto: string;
  porcentaje: number;
  cerrada: boolean;
}

/** Lo que entrega la API: la operación y sus datos calculados. */
export interface OperacionVista extends Operacion {
  valor: number;
  plazo: Plazo;
  responsable: string;
  proveedorNombre: string;
  proveedorTipo: string;
  negocioNombre: string;
  cliente: string;
}

export interface Liquidacion {
  base: number;
  iva: number;
  total: number;
  retefuente: number;
  reteiva: number;
  reteica: number;
  neto: number;
  notas: string[];
}

export interface Jornada {
  ahora: number;
  operaciones: OperacionVista[];
}

export type Orden = 'urgencia' | 'valor' | 'recientes';
export interface Filtros {
  q: string;
  etapa: Etapa | '';
  dia: 'hoy' | 'antes' | '';
  /** '2+' reúne advertencias y críticas. */
  nivel: '0' | '1' | '2' | '3' | '2+' | '';
  asig: UsuarioId;
  negocio: string;
  tipo: string;
  cliente: string;
}
export interface ConsultaOperaciones {
  filtros: Filtros;
  orden: Orden;
  pagina: number;
  porPagina: number;
}
export interface PaginaOperaciones {
  filas: OperacionVista[];
  total: number;
  universo: number;
}

export interface Alerta {
  id: number;
  op: string | null;
  nivel: Exclude<Nivel, 0>;
  msg: string;
  para: UsuarioId[];
  correo: string;
  h: number;
  leida: boolean;
  proveedorNombre: string;
  valor: number;
}

export interface MovimientoHistorico extends Movimiento {
  op: string;
  proveedorNombre: string;
}
export interface Historico {
  total: number;
  movimientos: MovimientoHistorico[];
}

export type TipoAviso = 'exito' | 'info' | 'advertencia' | 'critica';
export interface Aviso {
  tipo: TipoAviso;
  titulo: string;
  msg: string;
  op?: string;
}
/** Toda acción devuelve los avisos que la interfaz debe mostrar. */
export interface Resultado {
  avisos: Aviso[];
}
export interface Sincronizacion extends Resultado {
  noticia: string;
  reciente: string;
}

export type Decision = 'autorizar' | 'devolver' | 'rechazar';

/** Respuesta del asistente. En el texto, **así** es negrita. */
export interface RespuestaAsistente {
  texto: string;
  operaciones?: Pick<OperacionVista, 'id' | 'proveedorNombre' | 'valor' | 'plazo'>[];
  restantes?: number;
  explicaNiveles?: boolean;
  accion?: { tipo: 'ver' | 'repartir' | 'nueva' | 'alertas'; texto: string; id?: string };
  sugiere?: boolean;
}
