/** Formatos de texto, moneda, fecha y hora. */
import { FESTIVOS } from './parametros';

const NBSP = ' ';

export const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;
export const dinero = (n: number) => `$${NBSP}${Math.round(n || 0).toLocaleString('es-CO')}`;
export const millones = (n: number) =>
  `$${NBSP}${(n / 1e6).toLocaleString('es-CO', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}${NBSP}M`;
export const fecha = (d: string) => (d ? d.split('-').reverse().join('/') : 'Sin fecha');

/** Minutos desde la medianoche a "1:20 p. m." */
export function hora(m: number) {
  const h = Math.floor(m / 60) % 24;
  return `${h % 12 || 12}:${String(Math.floor(m % 60)).padStart(2, '0')} ${h < 12 ? 'a. m.' : 'p. m.'}`;
}
export function duracion(m: number) {
  const t = Math.abs(Math.round(m));
  const h = Math.floor(t / 60);
  const r = t % 60;
  if (!h) return `${r} min`;
  return r ? `${h} h ${r} min` : `${h} h`;
}

export function sumarDias(d: string, n: number) {
  const x = new Date(`${d}T12:00:00Z`);
  x.setUTCDate(x.getUTCDate() + n);
  return x.toISOString().slice(0, 10);
}
export function esHabil(d: string) {
  const dia = new Date(`${d}T12:00:00Z`).getUTCDay();
  return dia !== 0 && dia !== 6 && !FESTIVOS.includes(d);
}
export function siguienteHabil(d: string) {
  let x = d;
  while (!esHabil(x)) x = sumarDias(x, 1);
  return x;
}
/** Minúsculas y sin tildes, para comparar textos. */
export const llano = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
