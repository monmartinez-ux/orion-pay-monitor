/** Reglas del negocio sin estado: las usan la interfaz y el servicio simulado. */
import type {
  Borrador,
  Catalogos,
  Etapa,
  EtapaAbierta,
  Liquidacion,
  Nivel,
  Operacion,
  OperacionVista,
  Paso,
  Plazo,
  Proveedor,
  Tiempos,
  UsuarioId,
} from '@/types/pagos';
import { dinero, duracion, esHabil, fecha, hora, siguienteHabil } from './formato';
import { CONCEPTOS, ETAPAS_ABIERTAS, HOY, RETEIVA_PCT } from './parametros';

export const estaAbierta = (o: Pick<Operacion, 'etapa'>) =>
  (ETAPAS_ABIERTAS as Etapa[]).includes(o.etapa);
export const firmaPendiente = (o: Operacion, u: UsuarioId) =>
  o.firmas.some((f) => f.u === u && !f.h);
export const firmasFaltantes = (o: Operacion) => o.firmas.filter((f) => !f.h).map((f) => f.u);
export const esTareaDe = (o: Operacion, u: UsuarioId) =>
  (o.asig === u && estaAbierta(o)) || (o.etapa === 'autorizacion' && firmaPendiente(o, u));
export const porUrgencia = (a: OperacionVista, b: OperacionVista) =>
  b.plazo.nivel - a.plazo.nivel || b.valor - a.valor;
/** Paso de formulario en el que está la operación, incluso si fue devuelta. */
export const pasoDe = (o: Operacion): Paso =>
  o.etapa === 'devuelta' ? (o.paso ?? 'registro') : (o.etapa as Paso);

/** Minutos que tiene la etapa en la que está la operación. */
export const plazoDe = (o: Pick<Operacion, 'etapa'>, t: Tiempos) =>
  t.plazos[o.etapa as EtapaAbierta];

/** Nivel de alerta según los minutos que faltan para vencer. */
export function nivelSla(resta: number, t: Tiempos): Nivel {
  if (resta <= 0) return 3;
  if (resta <= t.advertencia) return 2;
  return resta <= t.informativa ? 1 : 0;
}

/** El peor entre el plazo de la etapa y el cierre bancario. */
export function calcularPlazo(o: Operacion, ahora: number, t: Tiempos): Plazo {
  if (!estaAbierta(o)) {
    const texto =
      o.etapa === 'pagada' && o.pago
        ? `Pagada ${o.dia ? fecha(o.dia).slice(0, 5) : hora(o.pago.h)}`
        : 'Cerrada';
    return { nivel: 0, porcentaje: 100, texto, cerrada: true };
  }
  const usado = ahora - o.ini;
  const total = plazoDe(o, t);
  const resta = total - usado;
  const cierre = t.cierreBanco - ahora;
  const deHoy = !o.fecha || o.fecha <= HOY;
  let nivel = nivelSla(resta, t);
  let texto = `Quedan ${duracion(resta)}`;
  if (resta === 0) texto = 'Venció ahora';
  if (resta < 0) texto = `Vencida hace ${duracion(resta)}`;

  if (deHoy && cierre <= 0) {
    nivel = 3;
    if (resta > 0) texto = 'Pasó el cierre bancario';
  } else if (deHoy && cierre <= t.avisoCierre && nivel < 2) {
    nivel = 2;
    texto = `Cierre en ${duracion(cierre)}`;
  }
  return { nivel, texto, porcentaje: Math.min(100, (usado / total) * 100), cerrada: false };
}

export function liquidar(o: Pick<Operacion, 'lineas'>, proveedor?: Proveedor): Liquidacion {
  const r: Liquidacion = {
    base: 0,
    iva: 0,
    total: 0,
    retefuente: 0,
    reteiva: 0,
    reteica: 0,
    neto: 0,
    notas: [],
  };
  o.lineas.forEach((linea, i) => {
    if (!linea) return;
    const base = Math.max(0, linea.base ?? 0);
    const concepto = CONCEPTOS[linea.concepto];
    const tarifaIva = proveedor && !proveedor.responsableIva ? 0 : linea.ivaT;
    const iva = Math.round((base * tarifaIva) / 100);
    if (concepto && proveedor && base > 0) {
      if (proveedor.autorretenedor)
        r.notas.push(`Línea ${i + 1}: sin retención en la fuente, el proveedor es autorretenedor.`);
      else if (base < concepto.baseMinima)
        r.notas.push(
          `Línea ${i + 1}: la base no llega al mínimo de ${dinero(concepto.baseMinima)} para retención en la fuente.`,
        );
      else r.retefuente += Math.round((base * concepto.retefuente) / 100);
    }
    if (proveedor && iva > 0) {
      if (proveedor.granContribuyente)
        r.notas.push(`Línea ${i + 1}: sin retención de IVA, el proveedor es gran contribuyente.`);
      else r.reteiva += Math.round((iva * RETEIVA_PCT) / 100);
    }
    if (concepto) r.reteica += Math.round((base * concepto.ica) / 1000);
    r.base += base;
    r.iva += iva;
  });
  if (proveedor && !proveedor.responsableIva)
    r.notas.push('El proveedor no es responsable de IVA.');
  r.total = r.base + r.iva;
  r.neto = r.total - r.retefuente - r.reteiva - r.reteica;
  return r;
}

/** Medio de pago sugerido: mismo banco o ACH. */
export function sugerirMedio(
  d: Pick<Operacion, 'negocio' | 'proveedor' | 'cuentaOrigen' | 'cuentaBen' | 'medio'>,
  c: Catalogos,
) {
  const origen = c.negocios[d.negocio]?.cuentas.find((x) => x.id === d.cuentaOrigen);
  const destino = c.proveedores[d.proveedor]?.cuentas.find((x) => x.id === d.cuentaBen);
  if (!origen || !destino) return d.medio;
  return origen.banco === destino.banco ? 'MB' : 'ACH';
}

/** Completa lo que ya se sabe de la instrucción de pago. */
export function sugerirInstruccion<T extends Operacion>(d: T, c: Catalogos): T {
  const cuentas = c.negocios[d.negocio].cuentas;
  const validadas = c.proveedores[d.proveedor].cuentas.filter((x) => x.estado === 'Validada');
  const r = {
    ...d,
    cuentaOrigen: d.cuentaOrigen || (cuentas.length === 1 ? cuentas[0].id : ''),
    cuentaBen: d.cuentaBen || (validadas.length === 1 ? validadas[0].id : ''),
    fecha: d.fecha || HOY,
    ref: d.ref || `Pago ${d.prefijo}-${d.numero}`,
  };
  return { ...r, medio: sugerirMedio(r, c) };
}

/** Errores por campo. En los conceptos la clave es "lineas.0.base". */
export type Errores = Record<string, string>;

/** Valida el paso actual. `saldos` es lo disponible en cada cuenta de origen. */
export function validar(d: Borrador, c: Catalogos, saldos: Record<string, number>): Errores {
  const e: Errores = {};
  const paso = pasoDe(d);
  if (paso === 'registro') {
    if (!d.negocio) e.negocio = 'Seleccione el fideicomiso.';
    if (!d.proveedor) e.proveedor = 'Seleccione el proveedor.';
    if (c.negocios[d.negocio]?.exigeContrato && !d.contrato.trim())
      e.contrato = 'Escriba el contrato u orden de pago.';
    if (!d.tipoDoc) e.tipoDoc = 'Seleccione el tipo de documento.';
    if (!d.numero.trim()) e.numero = 'Escriba el número de la factura.';
    if (d.tipoDoc !== 'CC' && !/^[0-9a-f]{96}$/i.test(d.cufe))
      e.cufe = 'El código debe tener 96 caracteres. Puede leerlo del XML.';
    if (!d.fEmision) e.fEmision = 'Indique la fecha de emisión.';
    else if (d.fEmision > HOY) e.fEmision = 'La emisión no puede ser posterior a hoy.';
    if (!d.fRecepcion) e.fRecepcion = 'Indique la fecha de recepción.';
    else if (d.fRecepcion < d.fEmision || d.fRecepcion > HOY)
      e.fRecepcion = 'La recepción debe estar entre la emisión y hoy.';
    if (!d.fVenc) e.fVenc = 'Indique el vencimiento.';
    else if (d.fVenc < d.fEmision) e.fVenc = 'El vencimiento no puede ser anterior a la emisión.';
    if (!d.soporte) e.soporte = 'Adjunte el soporte de la factura.';
    d.lineas.forEach((l, i) => {
      if (!l.concepto) e[`lineas.${i}.concepto`] = `Seleccione el concepto ${i + 1}.`;
      if (!l.cc) e[`lineas.${i}.cc`] = `Seleccione el centro de costo del concepto ${i + 1}.`;
      if (!((l.base ?? 0) > 0))
        e[`lineas.${i}.base`] = `El valor base del concepto ${i + 1} debe ser mayor que cero.`;
    });
  } else if (paso === 'complemento') {
    const saldo = saldos[d.cuentaOrigen] ?? 0;
    if (d.listas.resultado === 'posible')
      e.listas = 'Resuelva la posible coincidencia en listas cautelares.';
    if (!d.cuentaOrigen) e.cuentaOrigen = 'Seleccione la cuenta de origen.';
    else if (saldo < liquidar(d, c.proveedores[d.proveedor]).neto)
      e.cuentaOrigen = `Saldo insuficiente: hay ${dinero(saldo)} disponibles.`;
    if (!d.cuentaBen) e.cuentaBen = 'Seleccione la cuenta del proveedor.';
    if (!d.medio) e.medio = 'Seleccione el medio de pago.';
    if (!d.fecha) e.fecha = 'Indique la fecha de pago.';
    else if (d.fecha < HOY) e.fecha = 'La fecha no puede ser anterior a hoy.';
    else if (!esHabil(d.fecha))
      e.fecha = `No es día hábil. El siguiente es ${fecha(siguienteHabil(d.fecha))}.`;
    if (!d.ref.trim()) e.ref = 'Escriba la referencia para el proveedor.';
  } else if (d.resultado === 'no') {
    if (!d.motivoBanco) e.motivoBanco = 'Seleccione el motivo del banco.';
  } else {
    if (!d.refBanco?.trim()) e.refBanco = 'Escriba la referencia bancaria.';
    if (!d.fechaPago) e.fechaPago = 'Indique la fecha efectiva.';
    else if (d.fechaPago > HOY) e.fechaPago = 'La fecha efectiva no puede ser posterior a hoy.';
  }
  return e;
}
