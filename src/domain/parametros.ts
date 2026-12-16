/** Parámetros del proceso. Las tarifas de impuestos son ejemplos. */
import type { Etapa, Nivel } from '@/types/pagos';

export const HOY = '2026-12-15';
/** La demo arranca a la 1:20 p. m. */
export const HORA_INICIO = 13 * 60 + 20;
export const FESTIVOS = ['2026-12-08', '2026-12-25', '2027-01-01', '2027-01-11'];
export const RETEIVA_PCT = 15;
export const ALTO_VALOR = 50_000_000;
/** A partir de aquí se sugiere repartir la carga. */
export const CARGA_ALTA = 4;

/** Acuerdos de nivel de servicio, en minutos. Cada etapa tiene 2 horas. */
export const SLA = {
  total: 120,
  informativa: 90, // 1 h 30: aviso dentro de la plataforma
  advertencia: 100, // 1 h 40: primer correo, recordatorio
  critica: 120, // 2 h: vencida, se escala a jefatura
  recordatorioCada: 20, // recordatorio periódico de aprobación después del primero
  cierreBanco: 15 * 60, // 3:00 p. m.
  avisoCierre: 30, // media hora antes del cierre, todo lo abierto es advertencia
};

export const ETAPAS: Record<Etapa, { nombre: string; singular: string }> = {
  registro: { nombre: 'Registro', singular: 'Registro' },
  complemento: { nombre: 'Complemento', singular: 'Complemento' },
  autorizacion: { nombre: 'Autorización', singular: 'Autorización' },
  devuelta: { nombre: 'Devueltas', singular: 'Devuelta' },
  pagar: { nombre: 'Por pagar', singular: 'Por pagar' },
  pagada: { nombre: 'Pagadas', singular: 'Pagada' },
  rechazada: { nombre: 'Rechazadas', singular: 'Rechazada' },
};
export const ETAPAS_ABIERTAS: Etapa[] = [
  'registro',
  'complemento',
  'autorizacion',
  'devuelta',
  'pagar',
];
export const ETAPAS_TABLERO: Etapa[] = [...ETAPAS_ABIERTAS, 'pagada'];

export type ClaveNivel = 'atiempo' | 'informativa' | 'advertencia' | 'critica';
export const NIVELES: Record<Nivel, { clave: ClaveNivel; nombre: string }> = {
  0: { clave: 'atiempo', nombre: 'A tiempo' },
  1: { clave: 'informativa', nombre: 'Informativa' },
  2: { clave: 'advertencia', nombre: 'Advertencia' },
  3: { clave: 'critica', nombre: 'Crítica' },
};

export const CONCEPTOS: Record<
  string,
  { nombre: string; retefuente: number; baseMinima: number; ica: number }
> = {
  SERV: { nombre: 'Servicios generales', retefuente: 4, baseMinima: 199_000, ica: 9.66 },
  HON: { nombre: 'Honorarios y consultoría', retefuente: 11, baseMinima: 0, ica: 9.66 },
  OBRA: { nombre: 'Obra civil y construcción', retefuente: 2, baseMinima: 199_000, ica: 6.9 },
  VIG: { nombre: 'Vigilancia y seguridad', retefuente: 2, baseMinima: 199_000, ica: 9.66 },
  COMP: { nombre: 'Compra de bienes', retefuente: 2.5, baseMinima: 1_271_000, ica: 11.04 },
  ARR: { nombre: 'Arrendamiento de inmuebles', retefuente: 3.5, baseMinima: 1_271_000, ica: 9.66 },
};

export const TIPOS_DOC: Record<string, string> = {
  FE: 'Factura electrónica',
  DS: 'Documento soporte',
  CC: 'Cuenta de cobro',
};
export const MEDIOS: Record<string, string> = {
  ACH: 'Transferencia electrónica (ACH)',
  MB: 'Transferencia al mismo banco',
};
export const MOTIVOS_BANCO = [
  'Cuenta inexistente',
  'Cuenta cerrada o embargada',
  'La identificación del titular no coincide',
  'Fondos insuficientes en la cuenta origen',
  'Otro',
];
