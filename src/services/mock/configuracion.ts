/** Contenido de ejemplo de cada catálogo. */
import type { TablaCatalogo } from '@/domain/configuracion';
import { fechaLarga } from '@/domain/formato';
import { FESTIVOS } from '@/domain/parametros';
import { PROVEEDORES } from './semillas';

const TABLAS: Record<string, TablaCatalogo> = {
  festivos: {
    columnas: ['Fecha', 'Festivo'],
    filas: Object.entries(FESTIVOS).map(([d, n]) => [fechaLarga(d), n]),
  },
  parametros: {
    columnas: ['Parámetro', 'Valor'],
    filas: [
      ['Firmas para autorizar un pago', '2'],
      ['Moneda principal', 'COP'],
      ['Zona horaria', 'Bogotá, GMT-5'],
      ['Cierre de sesión por inactividad', '15 min'],
    ],
  },
  mensajes: {
    columnas: ['Código', 'Mensaje', 'Dónde aparece'],
    filas: [
      ['E-014', 'Saldo insuficiente en la cuenta de origen', 'Instrucción de pago'],
      ['E-021', 'El código debe tener 96 caracteres', 'Registro de la factura'],
      ['E-030', 'La fecha no es un día hábil', 'Instrucción de pago'],
      ['E-042', 'La cuenta del proveedor no está validada', 'Instrucción de pago'],
    ],
  },
  terceros: {
    columnas: ['Nombre', 'Identificación', 'Tipo'],
    filas: Object.values(PROVEEDORES).map((p) => [p.nombre, p.documento, p.tipo]),
  },
  vincular: {
    columnas: ['Solicitud', 'Tercero', 'Paso actual'],
    filas: [
      ['VIN-0208', 'Aceros del Pacífico S.A.S.', 'Documentos'],
      ['VIN-0207', 'Lucía Herrera Gómez', 'Validación de identidad'],
      ['VIN-0205', 'Transportes La Sabana Ltda.', 'Aprobación'],
    ],
  },
  vinculacion: {
    columnas: ['Paso', 'Persona natural', 'Persona jurídica'],
    filas: [
      ['Identificación', 'Documento de identidad', 'Cámara de comercio y RUT'],
      ['Información financiera', 'Declaración de renta', 'Estados financieros'],
      ['Cuenta bancaria', 'Certificación bancaria', 'Certificación bancaria'],
    ],
  },
  cautelares: {
    columnas: ['Lista', 'Cuándo se consulta', 'Avisa desde', 'Estado'],
    filas: [
      ['OFAC (Estados Unidos)', 'Al registrar la factura', '60 % de parecido', 'Activa'],
      ['ONU, Consejo de Seguridad', 'Al registrar la factura', '60 % de parecido', 'Activa'],
      ['Lista interna de la entidad', 'Al vincular al tercero', '80 % de parecido', 'Inactiva'],
    ],
  },
  canales: {
    columnas: ['Canal', 'Uso', 'Estado'],
    filas: [
      ['Portal de proveedores', 'Recepción de facturas', 'Activo'],
      ['Correo electrónico', 'Recepción y avisos', 'Activo'],
      ['Integración (API)', 'Recepción de facturas', 'Activo'],
      ['Ventanilla', 'Recepción de facturas', 'Inactivo'],
    ],
  },
  identificacion: {
    columnas: ['Código', 'Tipo', 'Aplica a'],
    filas: [
      ['CC', 'Cédula de ciudadanía', 'Persona natural'],
      ['CE', 'Cédula de extranjería', 'Persona natural'],
      ['NIT', 'Número de identificación tributaria', 'Persona jurídica'],
      ['PA', 'Pasaporte', 'Persona natural'],
    ],
  },
  actividad: {
    columnas: ['Código', 'Actividad', 'País'],
    filas: [
      ['4111', 'Construcción de edificios residenciales', 'Colombia'],
      ['4290', 'Construcción de otras obras de ingeniería civil', 'Colombia'],
      ['6910', 'Actividades jurídicas', 'Colombia'],
      ['8010', 'Actividades de seguridad privada', 'Colombia'],
    ],
  },
  profesiones: {
    columnas: ['Profesión', 'Estado'],
    filas: [
      ['Arquitectura', 'Activo'],
      ['Contaduría', 'Activo'],
      ['Derecho', 'Activo'],
      ['Ingeniería civil', 'Activo'],
    ],
  },
  recursos: {
    columnas: ['Origen', 'Pide soporte'],
    filas: [
      ['Actividad comercial', 'Sí'],
      ['Salario', 'No'],
      ['Venta de un inmueble', 'Sí'],
      ['Herencia', 'Sí'],
    ],
  },
  monedas: {
    columnas: ['Código', 'Moneda', 'Decimales'],
    filas: [
      ['COP', 'Peso colombiano', '2'],
      ['USD', 'Dólar estadounidense', '2'],
      ['EUR', 'Euro', '2'],
      ['MXN', 'Peso mexicano', '2'],
    ],
  },
  salario: { columnas: ['Año', 'Valor mensual'], filas: [['2026', '$ 1.750.905']] },
  ubicacion: {
    columnas: ['Municipio', 'Departamento', 'País'],
    filas: [
      ['Bogotá', 'Bogotá D. C.', 'Colombia'],
      ['Medellín', 'Antioquia', 'Colombia'],
      ['Cali', 'Valle del Cauca', 'Colombia'],
      ['Barranquilla', 'Atlántico', 'Colombia'],
    ],
  },
  direccion: {
    columnas: ['Abreviatura', 'Significado'],
    filas: [
      ['CL', 'Calle'],
      ['KR', 'Carrera'],
      ['AV', 'Avenida'],
      ['TV', 'Transversal'],
    ],
  },
  estados: {
    columnas: ['Estado', 'Se puede usar'],
    filas: [
      ['Activo', 'Sí'],
      ['Inactivo', 'No'],
      ['Pendiente de validación', 'No'],
      ['Bloqueado', 'No'],
    ],
  },
  listas: {
    columnas: ['Lista', 'Opciones'],
    filas: [
      ['Tipo de documento', 'Factura electrónica, documento soporte, cuenta de cobro'],
      ['Medio de pago', 'Transferencia ACH, transferencia al mismo banco'],
      ['Tipo de cuenta', 'Ahorros, corriente'],
    ],
  },
};

export function obtenerTabla(id: string): TablaCatalogo {
  const tabla = TABLAS[id];
  if (!tabla) throw new Error(`No existe el catálogo ${id}.`);
  return structuredClone(tabla);
}
