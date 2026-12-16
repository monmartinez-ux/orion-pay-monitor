/* ==========================================================================
   ORION · Pago a proveedores — Lógica de la maqueta
   Índice: 1 Utilidades · 2 Estado · 3 Reglas (SLA, impuestos, saldos)
           4 Alertas · 5 Transiciones del flujo · 6 Piezas de interfaz
           7 Vistas · 8 Formularios · 9 Diálogos · 10 Tiempo real · 11 Eventos
   ========================================================================== */
'use strict';

/* ============================ 1. Utilidades ============================ */
const $ = (s, raiz = document) => raiz.querySelector(s);
const $$ = (s, raiz = document) => [...raiz.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ico = (n, clase = '') => `<svg class="ico ${clase}" aria-hidden="true"><use href="#i-${n}"/></svg>`;
const num = v => parseFloat(v) || 0;
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
const dinero = n => '$\u00a0' + Math.round(+n || 0).toLocaleString('es-CO');
const millones = n => '$\u00a0' + (n / 1e6).toLocaleString('es-CO', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' M';
const fecha = d => d ? d.split('-').reverse().join('/') : 'Sin fecha';
const hora = m => {
  const h = Math.floor(m / 60) % 24, mm = String(Math.floor(m % 60)).padStart(2, '0');
  return `${h % 12 || 12}:${mm} ${h < 12 ? 'a. m.' : 'p. m.'}`;
};
const duracion = m => {
  m = Math.abs(Math.round(m));
  const h = Math.floor(m / 60), r = m % 60;
  return h ? `${h} h${r ? ` ${r} min` : ''}` : `${r} min`;
};
const sumarDias = (d, n) => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const esHabil = d => { const w = new Date(d + 'T12:00:00Z').getUTCDay(); return w !== 0 && w !== 6 && !FESTIVOS.includes(d); };
const siguienteHabil = d => { while (!esHabil(d)) d = sumarDias(d, 1); return d; };
const hexadecimal = n => Array.from({ length: n }, () => '0123456789abcdef'[Math.floor(Math.random() * 16)]).join('');
const nombre = u => u === 'sistema' ? 'ORION (automático)' : USUARIOS[u]?.nombre || 'Sin asignar';

/* ============================== 2. Estado ============================== */
const S = {
  usuario: null, vista: 'tablero', ahora: HORA_INICIO,
  ops: [], alertas: [], seq: 130, egresos: 2210,
  filtros: { q: '', etapa: '', asig: '', nivel: '', negocio: '', tipo: '', cliente: '', dia: '' },
  archivo: [], pag: { n: 1, por: 25, clave: '' }, menuFijo: false,
  orden: 'urgencia', corte: 'negocio', hist: { q: '', u: '' },
  borrador: null, errores: {}, sucio: false,
  vivo: { conectado: navigator.onLine, sinc: Date.now(), noticia: '', hasta: 0, eventos: 0, ultima: '', recien: '', callado: false }
};
const FILTROS_VACIOS = { ...S.filtros };
const op = id => S.ops.find(o => o.id === id) || S.archivo.find(o => o.id === id);
const puede = p => USUARIOS[S.usuario].permisos.includes(p);
const esJefe = () => puede('supervisar');
const abierta = o => ETAPAS_ABIERTAS.includes(o.etapa);
const anotar = (o, u, a, d = '', h = S.ahora) => o.hist.push({ h, u, a, d });
const escribir = (o, para, asunto, h = S.ahora) => o.correos.push({ h, para, asunto });

function sembrar() {
  S.ops = []; S.alertas = []; S.seq = 130; S.ahora = HORA_INICIO;
  Object.assign(S.vivo, { eventos: 0, hasta: 0, sinc: Date.now() });
  Object.assign(S.filtros, FILTROS_VACIOS);
  SEMILLAS.forEach(([negocio, proveedor, desc, base, etapa, asig, min, x], i) => {
    const p = PROVEEDORES[proveedor], n = NEGOCIOS[negocio], listo = etapa !== 'registro';
    const conInstruccion = ['autorizacion', 'pagar', 'pagada', 'rechazada'].includes(etapa) || x.paso;
    const ini = S.ahora - min, emision = sumarDias(HOY, -4);
    const o = {
      id: 'PAG-' + String(++S.seq).padStart(6, '0'), negocio, proveedor, etapa, asig, ini, paso: x.paso || null,
      tipoDoc: proveedor === 'P3' ? 'DS' : 'FE', prefijo: listo ? 'FV' : '', numero: listo ? String(3300 + i * 17) : '', cufe: listo ? hexadecimal(96) : '',
      fEmision: listo ? emision : '', fRecepcion: HOY, fVenc: listo ? sumarDias(emision, p.plazo) : '', moneda: 'COP',
      contrato: listo && n.exigeContrato ? 'CTO-0' + (41 + i) : '',
      lineas: [{ concepto: CONCEPTO_USUAL[proveedor], desc, cc: listo ? n.cc[n.cc.length - 1] : '', base, ivaT: p.respIVA ? 19 : 0 }],
      soporte: listo ? 'factura.pdf, factura.xml' : '', obs: '',
      cuentaOrigen: conInstruccion ? n.cuentas[0].id : '', cuentaBen: conInstruccion ? p.cuentas[0].id : '', medio: 'ACH',
      fecha: conInstruccion ? HOY : '', ref: conInstruccion ? 'Pago ' + desc : '',
      firmas: AUTORIZADORES.map(u => ({ u, h: null })), motivo: x.motivo || '', pago: null,
      quien: { registro: x.reg || null, complemento: x.com || (x.paso === 'complemento' ? asig : null) },
      nivelPrevio: 0, vista: false, hist: [], correos: [], recordada: 0
    };
    // Historial coherente con la etapa en la que está cada operación
    const t0 = ini - (listo ? (conInstruccion ? 64 : 26) : 0);
    anotar(o, 'sistema', 'Solicitud recibida', 'Factura enviada por el proveedor', t0);
    if (listo) { anotar(o, x.reg, 'Registró la factura', '', t0 + 26); anotar(o, 'sistema', 'Validó la solicitud', 'Datos completos', t0 + 26); }
    if (conInstruccion) anotar(o, x.com || asig, 'Completó la instrucción de pago', 'Enviada a autorización', t0 + 52);
    if (x.motivo) anotar(o, x.por, etapa === 'rechazada' ? 'Rechazó' : 'Pidió corrección', x.motivo, ini);
    if (etapa === 'autorizacion') (x.firmas || []).forEach(u => { const f = o.firmas.find(f => f.u === u); f.h = ini + 22; anotar(o, u, 'Autorizó', 'Primera de dos firmas', f.h); });
    if (['pagar', 'pagada'].includes(etapa)) o.firmas.forEach((f, k) => { f.h = ini - 8 + k * 8; anotar(o, f.u, 'Autorizó', k ? 'Segunda de dos firmas' : 'Primera de dos firmas', f.h); });
    if (etapa === 'pagada') {
      o.pago = { ref: 'BCO' + (40218800 + i * 137), fecha: HOY, egreso: 'EGR-2026-00' + (++S.egresos), h: ini + 12 };
      anotar(o, asig, 'Confirmó el pago', `Referencia ${o.pago.ref}`, ini + 12);
      escribir(o, p.nombre, 'Su pago fue realizado', ini + 12);
    }
    S.ops.push(o);
  });
  sembrarArchivo();
  evaluar(true);
}
/** Pagos de días anteriores: solo aparecen en "Todas las operaciones", no en los totales de hoy. */
function sembrarArchivo() {
  const base = S.ops.filter(o => o.etapa === 'pagada'), texto = { P1: 'Avance de obra', P2: 'Honorarios jurídicos', P3: 'Mantenimiento', P5: 'Materiales eléctricos', P6: 'Arriendo' };
  let dia = HOY;
  S.archivo = Array.from({ length: 60 }, (_, i) => {
    if (i % 5 === 0) do dia = sumarDias(dia, -1); while (!esHabil(dia));
    const o = clonar(base[i % base.length]), ref = 'BCO' + (40218700 - i * 91);
    Object.assign(o, { id: 'PAG-' + String(130 - i).padStart(6, '0'), dia, numero: String(3290 - i * 7), fecha: dia, fRecepcion: dia, fEmision: sumarDias(dia, -4), fVenc: sumarDias(dia, PROVEEDORES[o.proveedor].plazo - 4), correos: [], vista: true });
    Object.assign(o.lineas[0], { desc: `${texto[o.proveedor]}, pago ${60 - i}`, base: 2400000 + (i * 7919 % 48) * 950000 });
    o.ref = 'Pago ' + o.lineas[0].desc; o.pago = { ...o.pago, ref, fecha: dia, egreso: 'EGR-2026-00' + (2210 - i) };
    o.hist.forEach(h => { if (h.a === 'Confirmó el pago') h.d = 'Referencia ' + ref; });
    return o;
  });
}

/* ============================== 3. Reglas ============================== */
/** Nivel de alerta: el peor entre el SLA de la etapa y el cierre bancario. */
function nivel(o) {
  if (!abierta(o)) return { n: 0, pct: 100, txt: o.etapa === 'pagada' ? `Pagada ${o.dia ? fecha(o.dia).slice(0, 5) : hora(o.pago.h)}` : 'Cerrada', fin: true };
  const usado = S.ahora - o.ini, resta = SLA.total - usado, cierre = SLA.cierreBanco - S.ahora;
  const deHoy = !o.fecha || o.fecha <= HOY;
  let n = usado >= SLA.critica ? 3 : usado >= SLA.advertencia ? 2 : usado >= SLA.informativa ? 1 : 0;
  let txt = resta <= 0 ? (resta === 0 ? 'Venció ahora' : `Vencida hace ${duracion(resta)}`) : `Quedan ${duracion(resta)}`;
  if (deHoy && cierre <= 0) { n = 3; if (resta > 0) txt = 'Pasó el cierre bancario'; }
  else if (deHoy && cierre <= SLA.avisoCierre && n < 2) { n = 2; txt = `Cierre en ${duracion(cierre)}`; }
  return { n, txt, pct: Math.min(100, usado / SLA.total * 100) };
}

function liquidar(o) {
  const p = PROVEEDORES[o.proveedor], r = { base: 0, iva: 0, rf: 0, riva: 0, rica: 0, lineas: [], notas: [] };
  o.lineas.forEach((l, i) => {
    const b = Math.max(0, num(l.base)), c = CONCEPTOS[l.concepto];
    const ivaT = p && !p.respIVA ? 0 : num(l.ivaT), iva = Math.round(b * ivaT / 100);
    let rf = 0, riva = 0;
    if (c && p && b > 0) {
      if (p.autoret) r.notas.push(`Línea ${i + 1}: sin retención en la fuente, el proveedor es autorretenedor.`);
      else if (b < c.baseMin) r.notas.push(`Línea ${i + 1}: la base no llega al mínimo de ${dinero(c.baseMin)} para retención en la fuente.`);
      else rf = Math.round(b * c.rf / 100);
    }
    if (p && iva > 0) { if (p.granC) r.notas.push(`Línea ${i + 1}: sin retención de IVA, el proveedor es gran contribuyente.`); else riva = Math.round(iva * RETEIVA_PCT / 100); }
    const rica = c ? Math.round(b * c.ica / 1000) : 0;
    r.base += b; r.iva += iva; r.rf += rf; r.riva += riva; r.rica += rica;
    r.lineas.push({ b, iva, rf, riva, rica });
  });
  if (p && !p.respIVA) r.notas.push('El proveedor no es responsable de IVA.');
  r.total = r.base + r.iva; r.ret = r.rf + r.riva + r.rica; r.neto = r.total - r.ret;
  return r;
}
const valor = o => liquidar(o).neto;
const cuentaNegocio = id => Object.values(NEGOCIOS).flatMap(n => n.cuentas).find(c => c.id === id);
const cuentaProveedor = o => PROVEEDORES[o.proveedor]?.cuentas.find(c => c.id === o.cuentaBen);
function disponible(cuenta, excepto) {
  const c = cuentaNegocio(cuenta);
  return c ? c.saldo - S.ops.filter(o => o.id !== excepto && o.cuentaOrigen === cuenta && ['autorizacion', 'pagar'].includes(o.etapa)).reduce((s, o) => s + valor(o), 0) : 0;
}
const tareas = u => S.ops.filter(o => o.asig === u && abierta(o) || o.etapa === 'autorizacion' && firmaPendiente(o, u));
const firmaPendiente = (o, u) => o.firmas.some(f => f.u === u && !f.h);
const faltan = o => o.firmas.filter(f => !f.h).map(f => f.u);
const responsable = o => o.etapa === 'autorizacion' ? (faltan(o).length > 1 ? 'Faltan ' : 'Falta ') + faltan(o).map(nombre).join(' y ') : o.asig ? nombre(o.asig) : 'Nadie';
const porUrgencia = (a, b) => nivel(b).n - nivel(a).n || valor(b) - valor(a);
/** La persona con menos operaciones abiertas del grupo. */
function menosCarga(grupo, ...excluir) {
  return Object.keys(USUARIOS).filter(u => USUARIOS[u].grupo === grupo && !excluir.includes(u)).sort((a, b) => tareas(a).length - tareas(b).length)[0];
}
const ACCION = { registro: 'Registrar', complemento: 'Complementar', devuelta: 'Corregir', pagar: 'Confirmar pago' };

/* ============================== 4. Alertas ============================== */
function alertar(o, n, msg, para, correo, h = S.ahora) {
  S.alertas.unshift({ op: o?.id, n, msg, para, correo, h, leida: false });
}
/** Revisa los umbrales; se ejecuta cada vez que avanza el reloj. */
function evaluar(inicial = false) {
  const nuevas = [];
  S.ops.filter(abierta).forEach(o => {
    const usado = S.ahora - o.ini, sla = usado >= SLA.critica ? 3 : usado >= SLA.advertencia ? 2 : usado >= SLA.informativa ? 1 : 0;
    const quienes = o.etapa === 'autorizacion' ? faltan(o) : [o.asig], e = nombreEtapa(o.etapa);
    for (let n = o.nivelPrevio + 1; n <= sla; n++) {
      const h = o.ini + [0, SLA.informativa, SLA.advertencia, SLA.critica][n];
      if (n === 1) alertar(o, 1, `${e}: quedan 30 min del plazo`, quienes, '', h);
      if (n === 2) {
        alertar(o, 2, `${e}: quedan 20 min del plazo`, quienes, 'Recordatorio a ' + quienes.map(nombre).join(' y '), h);
        escribir(o, quienes.map(nombre).join(', '), `Recordatorio: ${o.id} vence en 20 min`, h);
        anotar(o, 'sistema', 'Envió recordatorio', 'A ' + quienes.map(nombre).join(' y '), h);
        o.recordada = h;
      }
      if (n === 3) {
        alertar(o, 3, `${e}: venció el plazo de 2 horas`, quienes, 'Escalada a Edgar Moreno', h);
        escribir(o, 'Edgar Moreno', `Escalamiento: ${o.id} está vencida`, h);
        anotar(o, 'sistema', 'Escaló por demora', 'A Edgar Moreno', h);
        nuevas.push(o);
      }
      o.vista = false;
    }
    o.nivelPrevio = Math.max(o.nivelPrevio, sla);
    // Recordatorio periódico: queda en historial y correo, sin sumar otra alerta
    while (o.etapa === 'autorizacion' && o.recordada && S.ahora - o.recordada >= SLA.recordatorioCada) {
      o.recordada += SLA.recordatorioCada;
      escribir(o, faltan(o).map(nombre).join(', '), `Recordatorio: ${o.id} espera su autorización`, o.recordada);
      anotar(o, 'sistema', 'Envió recordatorio periódico', 'A ' + faltan(o).map(nombre).join(' y '), o.recordada);
    }
  });
  S.ops.forEach(o => o.hist.sort((a, b) => a.h - b.h));
  if (!inicial && !S.avisoCierre && S.ahora >= SLA.cierreBanco - SLA.avisoCierre) {
    S.avisoCierre = true;
    const n = S.ops.filter(abierta).length;
    if (n) { alertar(null, 2, `${plural(n, 'operación sigue abierta', 'operaciones siguen abiertas')} cerca del cierre bancario`, Object.keys(USUARIOS), 'Aviso a todo el equipo'); aviso('advertencia', 'El banco cierra pronto', `${plural(n, 'operación abierta', 'operaciones abiertas')}. Cierre: 3:00 p. m.`); }
  }
  S.alertas.sort((a, b) => b.h - a.h);
  const mias = nuevas.filter(o => esVisible(o));
  if (!inicial && mias.length) {
    const uno = mias.length === 1 ? mias[0] : null;
    aviso('critica', uno ? `${uno.id} pasó a crítica` : `${mias.length} operaciones pasaron a críticas`,
      uno ? `${PROVEEDORES[uno.proveedor].nombre} · ${responsable(uno)}` : 'Están al inicio de su lista.', uno && uno.id);
  }
}
const esVisible = o => esJefe() || tareas(S.usuario).includes(o);
const misAlertas = () => S.alertas.filter(a => esJefe() || a.para.includes(S.usuario));

/* ======================= 5. Transiciones del flujo ======================= */
function mover(o, etapa, asig) { Object.assign(o, { etapa, asig, ini: S.ahora, nivelPrevio: 0, vista: false, recordada: 0 }); }

function enviarRegistro(o) {
  const corrige = o.etapa === 'devuelta';
  o.quien.registro = S.usuario;
  anotar(o, S.usuario, corrige ? 'Corrigió el registro' : 'Registró la factura', dinero(valor(o)));
  anotar(o, 'sistema', corrige ? 'Revalidó la solicitud' : 'Validó la solicitud', 'Datos completos');
  const sig = o.quien.complemento && o.quien.complemento !== S.usuario ? o.quien.complemento : menosCarga('analista', S.usuario);
  o.motivo = ''; o.paso = null; mover(o, 'complemento', sig);
  anotar(o, 'sistema', 'Asignó el complemento', `A ${nombre(sig)}`);
  alertar(o, 1, 'Nueva operación asignada para complementar', [sig], `Asignación a ${nombre(sig)}`);
  escribir(o, nombre(sig), `${o.id} espera su instrucción de pago`);
  aviso('exito', 'Registro enviado', `${nombre(sig)} continúa con la instrucción de pago.`, o.id);
}
function enviarComplemento(o) {
  const corrige = o.etapa === 'devuelta';
  o.quien.complemento = S.usuario;
  anotar(o, S.usuario, corrige ? 'Corrigió la instrucción de pago' : 'Completó la instrucción de pago', 'Enviada a autorización');
  anotar(o, 'sistema', corrige ? 'Revalidó la solicitud' : 'Validó la solicitud', 'Datos completos y saldo suficiente');
  o.firmas.forEach(f => f.h = null); o.motivo = ''; o.paso = null; mover(o, 'autorizacion', null);
  alertar(o, 1, 'Nueva operación por autorizar', [...AUTORIZADORES], 'Aviso a ' + AUTORIZADORES.map(nombre).join(' y '));
  escribir(o, AUTORIZADORES.map(nombre).join(', '), `${o.id} espera su autorización`);
  aviso('exito', 'Enviada a autorización', `Deben firmar ${AUTORIZADORES.map(nombre).join(' y ')}.`, o.id);
}
function autorizar(o, obs) {
  o.firmas.find(f => f.u === S.usuario).h = S.ahora;
  const quedan = faltan(o);
  anotar(o, S.usuario, 'Autorizó', (quedan.length ? 'Primera de dos firmas' : 'Segunda de dos firmas') + (obs ? `. ${obs}` : ''));
  if (quedan.length) return aviso('exito', 'Autorización registrada', `Falta la firma de ${quedan.map(nombre).join(' y ')}.`);
  const t = menosCarga('tesoreria'), firmaron = o.firmas.map(f => nombre(f.u)).join(' y ');
  mover(o, 'pagar', t);
  alertar(o, 1, 'Autorizada y lista para pagar', [t, o.quien.registro, o.quien.complemento], `Aviso a ${nombre(t)} y al proveedor`);
  escribir(o, `${nombre(t)}, ${PROVEEDORES[o.proveedor].nombre}`, `${o.id} fue autorizada por ${firmaron}`);
  aviso('exito', 'Operación autorizada', `${nombre(t)} confirma el pago en tesorería.`, o.id);
}
function devolver(o, paso, motivo) {
  const a = o.quien[paso] || menosCarga('analista');
  anotar(o, S.usuario, 'Pidió corrección', motivo);
  o.paso = paso; o.motivo = motivo; mover(o, 'devuelta', a);
  alertar(o, 2, 'Le devolvieron una operación para corregir', [a], `Solicitud de corrección a ${nombre(a)}`);
  escribir(o, nombre(a), `${o.id} requiere corrección: ${motivo}`);
  aviso('advertencia', 'Corrección solicitada', `${nombre(a)} recibió el motivo por correo.`);
}
function rechazar(o, motivo) {
  anotar(o, S.usuario, 'Rechazó', motivo); o.motivo = motivo; mover(o, 'rechazada', null);
  alertar(o, 1, 'La operación fue rechazada', [o.quien.registro, o.quien.complemento], 'Aviso a quienes la tramitaron');
  escribir(o, [o.quien.registro, o.quien.complemento].filter(Boolean).map(nombre).join(', '), `${o.id} fue rechazada: ${motivo}`);
  aviso('advertencia', 'Operación rechazada', 'Quedó cerrada y no podrá pagarse.');
}
function pagar(o, ref, f) {
  cuentaNegocio(o.cuentaOrigen).saldo -= valor(o);
  o.pago = { ref, fecha: f, egreso: 'EGR-2026-00' + (++S.egresos), h: S.ahora };
  anotar(o, S.usuario, 'Confirmó el pago', `Referencia ${ref}. Egreso ${o.pago.egreso}`);
  o.etapa = 'pagada';
  alertar(o, 1, 'Pago confirmado', [o.quien.registro, o.quien.complemento], `Comprobante a ${PROVEEDORES[o.proveedor].nombre}`);
  escribir(o, PROVEEDORES[o.proveedor].nombre, `Su pago por ${dinero(valor(o))} fue realizado`);
  aviso('exito', 'Pago confirmado', `${dinero(valor(o))} a ${PROVEEDORES[o.proveedor].nombre}.`, o.id);
}
function reasignar(ids, destino) {
  const deQuien = {};
  ids.forEach(id => {
    const o = op(id), antes = o.asig; deQuien[antes] = 1;
    anotar(o, S.usuario, 'Reasignó', `De ${nombre(antes)} a ${nombre(destino)}`);
    o.asig = destino; // el plazo no se reinicia: la urgencia es la misma
    alertar(o, 1, 'Le reasignaron una operación', [destino], `Asignación a ${nombre(destino)}`);
    escribir(o, nombre(destino), `${o.id} ahora está a su cargo`);
  });
  aviso('exito', `${plural(ids.length, 'operación reasignada', 'operaciones reasignadas')}`, `Ahora a cargo de ${nombre(destino)}. El plazo no se reinicia.`);
}

/* ========================= 6. Piezas de interfaz ========================= */
const chipEtapa = o => `<span class="etapa etapa--${o.etapa}">${ico(ETAPAS[o.etapa].icono)}${nombreEtapa(o.etapa)}</span>`;
/** Semáforo de plazo: icono + texto + barra. Solo late si es crítica y nadie la ha abierto. */
function plazo(o, barra = true, icono = true) {
  const v = nivel(o);
  if (v.fin) return `<span class="plazo plazo--fin">${ico(o.etapa === 'pagada' ? 'check' : 'x')}<span>${v.txt}</span></span>`;
  const k = NIVELES[v.n];
  return `<span class="plazo plazo--${k.clave}">${icono ? `<span class="plazo__icono ${v.n === 3 && !o.vista ? 'late' : ''}">${ico(k.icono)}</span>` : ''}
    <span class="plazo__texto"><strong class="solo-lector">${k.nombre}.</strong> ${v.txt}</span>
    ${barra ? `<span class="plazo__barra" aria-hidden="true"><i style="--p:${v.pct}%"></i></span>` : ''}</span>`;
}
/** Cinturón de Orión: los tres pasos son las tres estrellas; la autorización es el punto ámbar entre la 2 y la 3. */
function cinturon(o) {
  const e = o.etapa, pos = { registro: 0, complemento: 1, autorizacion: 2, pagar: 3, pagada: 4, rechazada: 2 }[e] ?? (o.paso === 'registro' ? 0 : 1);
  const firmas = o.firmas.filter(f => f.h).length;
  const pasos = [
    ['1', 'Registro', o.quien.registro ? nombre(o.quien.registro) : o.asig && pos === 0 ? nombre(o.asig) : 'Analista'],
    ['2', 'Complemento', pos === 1 ? nombre(o.asig) : o.quien.complemento ? nombre(o.quien.complemento) : 'Otra persona'],
    ['', 'Autorización', `${pos > 2 ? 2 : firmas} de 2 firmas`],
    ['3', 'Pago', pos >= 3 ? nombre(o.asig) : 'Tesorería']];
  return `<ol class="cinturon" aria-label="Avance de la operación">${pasos.map(([n, t, q], i) => {
    const est = i < pos ? 'hecho' : i === pos ? (e === 'devuelta' ? 'devuelto' : e === 'rechazada' ? 'rechazado' : 'actual') : 'pendiente';
    const dice = { hecho: 'Completado', actual: 'En curso', devuelto: 'Por corregir', rechazado: 'Rechazado', pendiente: 'Pendiente' }[est];
    const dentro = est === 'hecho' ? ico('check') : est === 'devuelto' ? ico('devolver') : est === 'rechazado' ? ico('x') : n || ico('escudo');
    return `<li class="cinturon__paso es-${est} ${n ? '' : 'cinturon__paso--firma'}" ${i === pos ? 'aria-current="step"' : ''}>
      <span class="cinturon__estrella">${dentro}</span><strong>${t}</strong><small>${esc(q)}</small><span class="solo-lector">${dice}</span></li>`;
  }).join('')}</ol>`;
}
const boton = (txt, act, id = '', tipo = 'suave', icono = '', extra = '') =>
  `<button type="button" class="boton boton--${tipo}" data-act="${act}" data-id="${id}" ${extra}>${icono ? ico(icono) : ''}${txt}</button>`;
const vacio = (t, d) => `<div class="vacio">${ico('check')}<strong>${t}</strong><p>${d}</p></div>`;

let relojAviso = 0;
function aviso(tipo, titulo, msg, id) {
  if (S.vivo.callado) return; // lo hizo otra persona del equipo
  const el = document.createElement('div');
  el.className = `aviso aviso--${tipo}`;
  el.innerHTML = `<span class="ficha">${ico({ critica: 'critica', advertencia: 'advertencia', exito: 'check', info: 'info' }[tipo])}</span>
    <div><strong>${esc(titulo)}</strong><p>${esc(msg)}</p>${id ? `<button type="button" class="enlace" data-act="ver" data-id="${id}">Ver operación</button>` : ''}</div>
    <button type="button" class="boton-icono" data-act="cerrar-aviso" aria-label="Cerrar aviso">${ico('x')}</button>`;
  $('#avisos').append(el);
  while ($('#avisos').children.length > 3) $('#avisos').firstChild.remove();
  if (tipo === 'critica') $('#voz').textContent = `${titulo}. ${msg}`; // lo crítico no desaparece solo
  else setTimeout(() => el.remove(), 8000);
}

/** Repinta un contenedor sin perder el foco ni la posición del cursor. */
function pintar(el, html) {
  const a = document.activeElement, dentro = el.contains(a);
  const sel = dentro && (a.id ? '#' + CSS.escape(a.id) : a.dataset.act ? `[data-act="${a.dataset.act}"][data-id="${CSS.escape(a.dataset.id || '')}"]` : '');
  let pos = null; try { pos = a.selectionStart; } catch { /* no aplica */ }
  el.innerHTML = html;
  if (sel) { const n = $(sel, el); if (n) { n.focus({ preventScroll: true }); if (pos != null && n.setSelectionRange) try { n.setSelectionRange(pos, pos); } catch { /* fechas y números */ } } }
}

/* =============================== 7. Vistas =============================== */
/** Numeral de pendientes: toma el color de lo más urgente y late si hay algo crítico sin abrir. */
const numeral = (n, niveles, late, dice) => n ? `<b class="cuenta cuenta--${NIVELES[Math.max(0, ...niveles)].clave} ${late ? 'sonar' : ''}">${n}<span class="solo-lector"> ${dice}</span></b>` : '';
function pintarMarco() {
  const u = USUARIOS[S.usuario], mias = tareas(S.usuario), nuevas = misAlertas().filter(a => !a.leida), crit = nuevas.filter(a => a.n === 3).length;
  pintar($('#demo-usuario'), Object.entries(USUARIOS).map(([k, v]) => `<option value="${k}" ${k === S.usuario ? 'selected' : ''}>${v.nombre} · ${v.rol}</option>`).join(''));
  $('#demo-usuario').value = S.usuario;
  $('#demo-hora').textContent = hora(S.ahora);
  const item = (v, t, i, cuenta = '') => `<li><button type="button" data-act="ir" data-id="${v}" ${S.vista === v ? 'aria-current="page"' : ''}>${ico(i)}<span>${t}</span>${cuenta}</button></li>`;
  pintar($('#riel-lista'), (esJefe() ? item('tablero', 'Tablero', 'tablero') : '')
    + item('bandeja', 'Mi bandeja', 'bandeja', numeral(mias.length, mias.map(o => nivel(o).n), mias.some(o => nivel(o).n === 3 && !o.vista), 'pendientes'))
    + item('historico', 'Histórico', 'historial'));
  pintar($('#barra-acciones'), `<button type="button" class="barra__alertas" data-act="alertas" data-id="" aria-haspopup="dialog">${ico('campana')}<span>Alertas</span>${numeral(nuevas.length, nuevas.map(a => a.n), crit > 0, `sin leer${crit ? `, ${plural(crit, 'crítica', 'críticas')}` : ''}`)}</button>${usuarioBarra()}`);
  pintarVivo();
  document.title = `${crit ? `(${plural(crit, "crítica", "críticas")}) ` : ''}ORION · Pago a proveedores`;
  return u;
}
function pintarTodo() {
  pintarMarco();
  const c = $('#contenido');
  if (S.vista === 'operacion') return;
  pintar(c, { tablero: vistaTablero, bandeja: vistaBandeja, historico: vistaHistorico }[S.vista]());
}
function ir(v) {
  if (S.vista === 'operacion') guardarAlSalir();
  S.vista = v; S.borrador = null; pintarTodo(); entrar();
}
let relojEntrada = 0;
function entrar() {
  const c = $('#contenido'); c.classList.remove('entra'); void c.offsetWidth; c.classList.add('entra');
  // La animación es solo para el cambio de vista: si la clase se queda, cada repintado la repite y la página salta
  clearTimeout(relojEntrada); relojEntrada = setTimeout(() => c.classList.remove('entra'), 400);
  window.scrollTo(0, 0); c.focus({ preventScroll: true });
}
const usuarioBarra = () => { const u = USUARIOS[S.usuario]; return `<div class="barra-usuario">
  <button type="button" class="boton-icono" data-act="animacion" aria-pressed="${document.body.dataset.mov === 'no'}" aria-label="Pausar animaciones" title="Pausar animaciones">${ico('pausa')}</button>
  <button type="button" class="boton-icono" data-act="tema" aria-pressed="${document.documentElement.dataset.theme === 'dark'}" aria-label="Tema oscuro" title="Tema oscuro">${ico('luna')}</button>
  <p class="usuario"><span class="usuario__cara" aria-hidden="true">${u.ini}</span><span><strong>${u.nombre}</strong><small>${u.rol}</small></span></p></div>`; };
const portada = (titulo, sub, extra = '', clase = '') => `<header class="portada ${clase}">
  <div class="portada__alto"><p class="portada__fecha">Pago a proveedores · Martes 15 de diciembre de 2026 <span class="pastilla">Día hábil</span></p></div>
  <div class="portada__cuerpo"><div><h1>${titulo}</h1><p class="portada__sub">${sub}</p></div>${extra}</div></header>`;

/* ---- Tablero de jefatura ---- */
function textoCierre() {
  const m = SLA.cierreBanco - S.ahora;
  return m > 0 ? `Faltan <strong>${duracion(m)}</strong> para el cierre bancario` : `El banco cerró hace <strong>${duracion(m)}</strong>`;
}
/** Mapa de vencimientos: cada estrella es una operación abierta, ubicada en la hora en que vence. */
function cielo() {
  const desde = 690, hasta = 960, x = m => Math.max(1, Math.min(99, (m - desde) / (hasta - desde) * 100));
  const max = Math.max(...S.ops.map(valor)), marcas = [12, 13, 14, 15, 16];
  return `<figure class="cielo" aria-label="Vencimiento de cada operación abierta. La tabla de abajo contiene los mismos datos.">
    <figcaption>Cuándo vence cada operación</figcaption>
    <div class="cielo__mapa" aria-hidden="true">
      ${ETAPAS_ABIERTAS.map(e => `<div class="cielo__carril"><span>${ETAPAS[e].nombre}</span><div>${S.ops.filter(o => o.etapa === e).map(o => {
        const v = nivel(o), t = 10 + 12 * Math.sqrt(valor(o) / max);
        return `<button type="button" tabindex="-1" class="estrella estrella--${NIVELES[v.n].clave} ${v.n === 3 && !o.vista ? 'late' : ''}" style="left:${x(o.ini + SLA.total)}%;--t:${t}px" data-act="ver" data-id="${o.id}" title="${o.id} · ${esc(PROVEEDORES[o.proveedor].nombre)} · ${dinero(valor(o))} · ${v.txt}">${v.n === 3 ? '!' : ''}</button>`;
      }).join('')}</div></div>`).join('')}
      <div class="cielo__tiempo"><i class="cielo__vencido" style="width:${x(S.ahora)}%"></i><i class="cielo__ahora" style="left:${x(S.ahora)}%"><b>Ahora</b></i><i class="cielo__cierre" style="left:${x(SLA.cierreBanco)}%"><b>Cierre</b></i></div>
      <div class="cielo__horas">${marcas.map(h => `<span style="left:${x(h * 60)}%">${hora(h * 60).replace(':00', '')}</span>`).join('')}</div>
    </div>
    <ul class="cielo__leyenda" aria-hidden="true"><li><i class="estrella--critica">!</i>Crítica</li><li><i class="estrella--advertencia"></i>Advertencia</li><li><i></i>En plazo</li><li>Más grande, más valor</li></ul>
  </figure>`;
}
function vistaTablero() {
  const todas = S.ops, pagadas = todas.filter(o => o.etapa === 'pagada'), vivas = todas.filter(o => o.etapa !== 'rechazada');
  const crit = todas.filter(o => nivel(o).n === 3), adv = todas.filter(o => nivel(o).n === 2), pct = Math.round(pagadas.length / vivas.length * 100);
  const avance = `<div class="avance"><div class="avance__barra" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100" aria-label="Operaciones pagadas hoy"><i style="width:${pct}%"></i></div>
    <p><strong>${pagadas.length} de ${vivas.length}</strong> pagadas, ${millones(pagadas.reduce((s, o) => s + valor(o), 0))} de ${millones(vivas.reduce((s, o) => s + valor(o), 0))}</p></div>`;
  return portada('Pagos de hoy', textoCierre() + avance, cielo(), 'portada--tablero') + `
  <section class="kpis kpis--seis" aria-label="Operaciones por etapa. Elija una para filtrar la tabla.">${ETAPAS_TABLERO.map(e => {
    const l = todas.filter(o => o.etapa === e), c = l.filter(o => nivel(o).n === 3).length, a = l.filter(o => nivel(o).n === 2).length;
    const color = !l.length ? 'cero' : { devuelta: 'devuelta', pagada: 'hecho' }[e] || 'pendiente';
    return `<button type="button" class="kpi kpi--${color} ${S.vivo.recien && op(S.vivo.recien).etapa === e ? 'recien' : ''}" data-act="filtrar-etapa" data-id="${e}" aria-pressed="${S.filtros.etapa === e}">
      <span class="kpi__icono">${ico(ETAPAS[e].icono)}</span>
      <span class="kpi__alerta">${c ? `<b class="marca-nivel marca-nivel--critica">${ico('critica')}${c}<span class="solo-lector"> críticas</span></b>` : ''}${a ? `<b class="marca-nivel marca-nivel--advertencia">${ico('advertencia')}${a}<span class="solo-lector"> en advertencia</span></b>` : ''}</span>
      <span class="kpi__dato"><strong>${l.length}</strong> ${ETAPAS[e].nombre}</span>
      <span class="kpi__valor">${l.length ? millones(l.reduce((s, o) => s + valor(o), 0)) : 'Ninguna'}</span>${ico(ETAPAS[e].icono, 'kpi__fondo')}</button>`;
  }).join('')}</section>
  <div class="rejilla-tablero">
    <section class="panel panel--atencion" aria-labelledby="t-atencion"><header class="panel__cabeza"><h2 id="t-atencion">Requieren atención</h2>
      <p>${crit.length || adv.length ? `${crit.length ? plural(crit.length, 'crítica', 'críticas') : 'Ninguna crítica'}, ${adv.length} en advertencia` : 'Todo en plazo'}</p></header>${listaAtencion([...crit, ...adv])}</section>
    <section class="panel" aria-labelledby="t-carga"><header class="panel__cabeza"><h2 id="t-carga">Carga por persona</h2><p>Operaciones abiertas</p></header>${listaCarga()}</section>
    <section class="panel" aria-labelledby="t-corte"><header class="panel__cabeza"><h2 id="t-corte">Abiertas por</h2>
      <div class="selector" role="group" aria-label="Agrupar por">${[['negocio', 'Negocio'], ['tipo', 'Proveedor'], ['cliente', 'Cliente']].map(([k, t]) => `<button type="button" data-act="corte" data-id="${k}" aria-pressed="${S.corte === k}">${t}</button>`).join('')}</div></header>${listaCorte()}</section>
  </div>
  <section class="panel" aria-labelledby="t-tabla"><header class="panel__cabeza"><h2 id="t-tabla" tabindex="-1">Todas las operaciones</h2><p id="conteo" role="status"></p></header>
    ${barraFiltros()}<div id="resultados">${tablaOps()}</div></section>`;
}
function listaAtencion(l) {
  if (!l.length) return vacio('Nada urgente', 'Las alertas aparecen aquí a 20 minutos del vencimiento.');
  l.sort(porUrgencia);
  return `<ul class="atencion">${l.slice(0, 5).map(o => {
    const mia = o.etapa === 'autorizacion' && firmaPendiente(o, S.usuario);
    return `<li class="atencion__fila atencion__fila--${NIVELES[nivel(o).n].clave}"><button type="button" class="atencion__dato" data-act="ver" data-id="${o.id}"><strong>${esc(PROVEEDORES[o.proveedor].nombre)}</strong><small>${o.id} · ${nombreEtapa(o.etapa)} · ${responsable(o)}</small></button>
      <span class="atencion__valor">${dinero(valor(o))}</span>${plazo(o, false)}
      ${mia ? boton('Revisar', 'ver', o.id, 'primario boton--chico', '', `aria-label="Revisar ${o.id}"`) : o.etapa === 'autorizacion' ? boton('Recordar', 'recordar', o.id, 'suave boton--chico', '', `aria-label="Enviar recordatorio de ${o.id}"`) : boton('Reasignar', 'reasignar', o.id, 'suave boton--chico', '', `aria-label="Reasignar ${o.id}"`)}</li>`;
  }).join('')}</ul>${l.length > 5 ? `<button type="button" class="enlace panel__pie" data-act="ver-alertadas">Ver las ${l.length} en la tabla</button>` : ''}`;
}
function listaCarga() {
  const gente = Object.keys(USUARIOS).filter(u => ['analista', 'tesoreria'].includes(USUARIOS[u].grupo)).map(u => ({ u, t: tareas(u) })).sort((a, b) => b.t.length - a.t.length);
  const max = Math.max(5, ...gente.map(g => g.t.length));
  return `<ul class="carga">${gente.map(({ u, t }) => {
    const c = [3, 2].map(n => t.filter(o => nivel(o).n === n).length), resto = t.length - c[0] - c[1];
    const dice = [c[0] && plural(c[0], 'crítica', 'críticas'), c[1] && `${c[1]} en advertencia`].filter(Boolean).join(', ');
    return `<li><button type="button" class="carga__persona" data-act="filtrar-persona" data-id="${u}" aria-pressed="${S.filtros.asig === u}" ${dice ? `title="${dice}"` : ''}>
      <span class="carga__nombre">${nombre(u)}</span><span class="carga__barra" aria-hidden="true" style="--max:${max}">${'<i class="critica"></i>'.repeat(c[0])}${'<i class="advertencia"></i>'.repeat(c[1])}${'<i></i>'.repeat(resto)}</span>
      <span class="carga__numero">${t.length}<span class="solo-lector"> abiertas${dice ? `: ${dice}` : ''}</span></span></button>
      ${t.length >= CARGA_ALTA ? boton('Repartir', 'repartir', u, 'suave boton--chico', '', `aria-label="Repartir la carga de ${nombre(u)}"`) : `<small class="carga__nota">${t.length ? '' : 'Disponible'}</small>`}</li>`;
  }).join('')}</ul>`;
}
const claveCorte = { negocio: o => o.negocio, tipo: o => PROVEEDORES[o.proveedor].tipo, cliente: o => NEGOCIOS[o.negocio].cliente };
function listaCorte() {
  const g = {};
  S.ops.filter(abierta).forEach(o => { const k = claveCorte[S.corte](o); (g[k] ??= { n: 0, v: 0 }).n++; g[k].v += valor(o); });
  const l = Object.entries(g).sort((a, b) => b[1].v - a[1].v), max = l[0]?.[1].v || 1;
  return l.length ? `<ul class="corte">${l.map(([k, d]) => `<li><button type="button" data-act="filtrar-corte" data-id="${esc(k)}" aria-pressed="${S.filtros[S.corte] === k}">
    <span>${esc(S.corte === 'negocio' ? NEGOCIOS[k].nombre : k)}</span><strong>${millones(d.v)}</strong><span class="corte__barra" aria-hidden="true"><i style="width:${d.v / max * 100}%"></i></span><small>${plural(d.n, 'operación', 'operaciones')}</small></button></li>`).join('')}</ul>` : vacio('Sin operaciones abiertas', 'Todo lo de hoy quedó cerrado.');
}
function barraFiltros() {
  const f = S.filtros, sel = (k, t, ops) => `<label class="filtro">${t}<select id="f-${k}" data-filtro="${k}"><option value="">Todas</option>${ops.map(([v, n]) => `<option value="${esc(v)}" ${f[k] === v ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label>`;
  return `<div class="filtros" role="search" aria-label="Filtrar operaciones">
    <label class="filtro filtro--buscar">Buscar<span class="buscar">${ico('buscar')}<input id="f-q" type="search" data-filtro="q" value="${esc(f.q)}" placeholder="Número, proveedor o NIT"></span></label>
    ${sel('etapa', 'Etapa', Object.keys(ETAPAS).map(e => [e, nombreEtapa(e)]))}
    ${sel('dia', 'Fecha', [['hoy', 'Hoy'], ['antes', 'Días anteriores']])}
    ${sel('nivel', 'Alerta', [3, 2, 1, 0].map(n => [String(n), NIVELES[n].nombre]))}
    ${sel('asig', 'Responsable', Object.keys(USUARIOS).map(u => [u, nombre(u)]))}
    ${sel('negocio', 'Negocio', Object.entries(NEGOCIOS).map(([k, n]) => [k, n.nombre]))}
    <label class="filtro">Ordenar por<select id="f-orden" data-orden><option value="urgencia">Urgencia</option><option value="valor" ${S.orden === 'valor' ? 'selected' : ''}>Mayor valor</option><option value="recientes" ${S.orden === 'recientes' ? 'selected' : ''}>Más recientes</option></select></label>
    ${Object.values(f).some(Boolean) ? boton('Quitar filtros', 'limpiar', '', 'texto', 'x') : ''}</div>`;
}
function filtradas() {
  const f = S.filtros, q = f.q.trim().toLowerCase();
  return [...S.ops, ...S.archivo].filter(o => {
    const p = PROVEEDORES[o.proveedor];
    return (!f.etapa || o.etapa === f.etapa) && (!f.dia || (f.dia === 'antes') === !!o.dia) && (!f.asig || tareas(f.asig).includes(o)) && (!f.nivel || abierta(o) && (f.nivel === '2+' ? nivel(o).n >= 2 : nivel(o).n === +f.nivel)) &&
      (!f.negocio || o.negocio === f.negocio) && (!f.tipo || p.tipo === f.tipo && abierta(o)) && (!f.cliente || NEGOCIOS[o.negocio].cliente === f.cliente && abierta(o)) &&
      (!q || `${o.id} ${p.nombre} ${p.id} ${o.prefijo}-${o.numero} ${o.lineas[0].desc}`.toLowerCase().includes(q));
  }).sort(S.orden === 'valor' ? (a, b) => valor(b) - valor(a) : S.orden === 'recientes' ? (a, b) => b.id.localeCompare(a.id) : (a, b) => abierta(b) - abierta(a) || (abierta(a) ? porUrgencia(a, b) : b.id.localeCompare(a.id)));
}
/** Números visibles: todos si son pocos; si no, primera, última y las vecinas de la actual. */
function numeros(n, total) {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const v = [...new Set([1, n - 1, n, n + 1, total, ...(n < 4 ? [2, 3, 4] : []), ...(n > total - 3 ? [total - 3, total - 2, total - 1] : [])])].filter(x => x > 0 && x <= total).sort((a, b) => a - b);
  return v.flatMap((x, i) => i && x - v[i - 1] > 1 ? [0, x] : [x]); // 0 = puntos suspensivos
}
function paginado(total) {
  const { n, por } = S.pag, paginas = Math.ceil(total / por), ir = (p, t, dice) => `<button type="button" data-act="pagina" data-id="${p}" aria-label="${dice}" ${p < 1 || p > paginas ? 'disabled' : ''}>${t}</button>`;
  return `<nav class="paginado" aria-label="Páginas de operaciones">
    <label class="paginado__por">Mostrar <select id="por-pagina" data-porpagina>${[10, 25, 50].map(x => `<option ${x === por ? 'selected' : ''}>${x}</option>`).join('')}</select></label>
    <p>${(n - 1) * por + 1}–${Math.min(total, n * por)} de ${total} operaciones · Página ${n} de ${paginas}</p>
    <div class="paginado__botones">${ir(n - 1, ico('atras'), 'Página anterior')}${numeros(n, paginas).map(x => x ? `<button type="button" data-act="pagina" data-id="${x}" aria-label="Página ${x}" ${x === n ? 'aria-current="page"' : ''}>${x}</button>` : '<span aria-hidden="true">…</span>').join('')}${ir(n + 1, ico('flecha'), 'Página siguiente')}</div></nav>`;
}
function tablaOps() {
  const todas = filtradas(), universo = S.ops.length + S.archivo.length, max = Math.max(1, ...S.ops.map(valor));
  // Al cambiar un filtro o el orden se vuelve a la primera página
  const clave = JSON.stringify([S.filtros, S.orden, S.usuario]);
  if (clave !== S.pag.clave) Object.assign(S.pag, { clave, n: 1 });
  S.pag.n = Math.max(1, Math.min(S.pag.n, Math.ceil(todas.length / S.pag.por)));
  const l = todas.slice((S.pag.n - 1) * S.pag.por, S.pag.n * S.pag.por);
  queueMicrotask(() => { const c = $('#conteo'); const t = todas.length === universo ? `${universo} operaciones` : `${todas.length} de ${universo} operaciones`; if (c && c.textContent !== t) c.textContent = t; });
  if (!l.length) return vacio('Ninguna operación coincide', 'Quite un filtro o busque con otro dato.');
  const td = (t, h, c = '') => `<td role="cell" data-col="${t}" class="${c}">${h}</td>`;
  return `<div class="tabla-marco"><table class="tabla" role="table"><caption class="solo-lector">Operaciones de pago, ordenadas por ${S.orden}</caption>
  <thead role="rowgroup"><tr role="row">${['Plazo', 'Operación', 'Proveedor', 'Etapa', 'Responsable', 'Valor neto', 'Acciones'].map((t, i) => `<th role="columnheader" scope="col" class="${i === 5 ? 'der' : ''}">${t}</th>`).join('')}</tr></thead>
  <tbody role="rowgroup">${l.map(o => { const p = PROVEEDORES[o.proveedor], v = valor(o), n = nivel(o); return `<tr role="row" class="${n.fin ? '' : 'fila--' + NIVELES[n.n].clave} ${S.vivo.recien === o.id ? 'recien' : ''}">
    ${td('Plazo', plazo(o))}${td('Operación', `<button type="button" class="enlace" data-act="ver" data-id="${o.id}">${o.id}</button><small>${esc(o.lineas[0].desc)}</small>`)}
    ${td('Proveedor', `${esc(p.nombre)}<small>${esc(NEGOCIOS[o.negocio].nombre)}</small>`)}${td('Etapa', chipEtapa(o))}${td('Responsable', abierta(o) ? responsable(o) : o.etapa === 'pagada' ? nombre(o.asig) : 'Cerrada')}
    ${td('Valor neto', `<span class="cifra">${dinero(v)}</span><span class="peso" aria-hidden="true"><i style="width:${v / max * 100}%"></i></span>${v >= ALTO_VALOR ? '<small>Alto valor</small>' : ''}`, 'der')}
    ${td('Acciones', o.asig && abierta(o) && esJefe() ? boton('Reasignar', 'reasignar', o.id, 'suave boton--chico', '', `aria-label="Reasignar ${o.id}"`) : o.etapa === 'autorizacion' && firmaPendiente(o, S.usuario) ? boton('Revisar', 'ver', o.id, 'primario boton--chico', '', `aria-label="Revisar ${o.id}"`) : boton('Ver', 'ver', o.id, 'suave boton--chico', '', `aria-label="Ver ${o.id}"`))}</tr>`; }).join('')}</tbody></table></div>${paginado(todas.length)}`;
}

/* ---- Bandeja personal (analista, autorizador, tesorería) ---- */
function vistaBandeja() {
  const l = tareas(S.usuario).sort(porUrgencia), u = S.usuario, nom = nombre(u).split(' ')[0];
  const hechas = S.ops.filter(o => !l.includes(o) && (o.quien.registro === u || o.quien.complemento === u || o.firmas.some(f => f.u === u && f.h) || o.etapa === 'pagada' && o.asig === u));
  const de = k => l.filter(o => nivel(o).n === k);
  const datos = [['Por hacer', l, 'bandeja', 'pendiente'], ['Críticas', de(3), 'critica', 'critica'], ['En advertencia', de(2), 'advertencia', 'advertencia'], ['Ya tramitadas', hechas, 'check', 'hecho']];
  const saludo = S.ahora < 720 ? 'Buenos días' : S.ahora < 1140 ? 'Buenas tardes' : 'Buenas noches';
  return portada(`${saludo}, ${nom}`, textoCierre(), puede('registrar') ? boton('Nueva operación', 'nueva', '', 'claro', 'mas') : '', 'portada--bandeja') + `
  <section aria-label="Resumen de su bandeja"><ul class="kpis">${datos.map(([t, ops, i, k]) => `<li class="kpi kpi--${ops.length ? k : 'cero'}"><span class="kpi__icono">${ico(i)}</span>
    <p class="kpi__dato"><strong>${ops.length}</strong> ${t}</p><p class="kpi__valor">${ops.length ? millones(ops.reduce((s, o) => s + valor(o), 0)) : 'Ninguna'}</p>${ico(i, 'kpi__fondo')}</li>`).join('')}</ul></section>
  <section aria-labelledby="t-cola"><h2 class="titulo-seccion" id="t-cola">Lo siguiente en su cola</h2>
  ${l.length ? `<ol class="cola">${l.map(o => { const p = PROVEEDORES[o.proveedor], n = nivel(o).n, k = NIVELES[n]; return `<li class="cola__fila cola__fila--${k.clave} ${S.vivo.recien === o.id ? 'recien' : ''}">
      <span class="ficha ${n === 3 && !o.vista ? 'late' : ''}">${ico(k.icono)}</span><div class="cola__dato"><button type="button" class="enlace" data-act="ver" data-id="${o.id}">${esc(p.nombre)}</button><small>${o.id} · ${esc(o.lineas[0].desc)}</small>${o.etapa === 'devuelta' ? `<p class="cola__motivo">${ico('devolver')}${esc(o.motivo)}</p>` : ''}</div>
      ${plazo(o, n < 3, false)}${chipEtapa(o)}<span class="cola__valor">${dinero(valor(o))}</span>
      ${o.etapa === 'autorizacion' ? boton('Revisar', 'ver', o.id, 'primario', '', `aria-label="Revisar y autorizar ${o.id}"`) : boton(ACCION[o.etapa], 'trabajar', o.id, 'primario', '', `aria-label="${ACCION[o.etapa]} ${o.id}"`)}</li>`; }).join('')}</ol>` : `<div class="panel">${vacio('Su bandeja está al día', 'Le avisaremos cuando reciba una operación.')}</div>`}</section>
  ${hechas.length ? `<section class="panel" aria-labelledby="t-hechas"><header class="panel__cabeza"><h2 id="t-hechas">Seguimiento de lo que tramitó</h2><p>${plural(hechas.length, 'operación', 'operaciones')}</p></header>
    <ul class="seguimiento">${hechas.map(o => `<li><button type="button" class="enlace" data-act="ver" data-id="${o.id}">${o.id}</button><span>${esc(PROVEEDORES[o.proveedor].nombre)}</span>${chipEtapa(o)}<span class="cifra">${dinero(valor(o))}</span></li>`).join('')}</ul></section>` : ''}`;
}

/* ---- Histórico ---- */
function filasHistorico() {
  const { q, u } = S.hist, b = q.trim().toLowerCase();
  const l = S.ops.flatMap(o => o.hist.map(h => ({ ...h, o }))).filter(h => (!u || h.u === u) && (!b || `${h.o.id} ${PROVEEDORES[h.o.proveedor].nombre} ${h.a} ${h.d}`.toLowerCase().includes(b))).sort((x, y) => y.h - x.h);
  return `<p class="texto-suave" role="status">${plural(l.length, 'movimiento', 'movimientos')}${l.length > 60 ? '. Se muestran los 60 más recientes' : ''}</p>` + (l.length ? `<ul class="movimientos">${l.slice(0, 60).map(h => `<li><time>${hora(h.h)}</time><div><strong>${esc(h.a)}</strong><small>${esc(nombre(h.u))}${h.d ? ` · ${esc(h.d)}` : ''}</small></div><button type="button" class="enlace" data-act="ver" data-id="${h.o.id}">${h.o.id}</button><span>${esc(PROVEEDORES[h.o.proveedor].nombre)}</span></li>`).join('')}</ul>` : vacio('Sin movimientos', 'Pruebe con otra persona u otro texto.'));
}
const vistaHistorico = () => portada('Histórico', 'Quién hizo qué, y a qué hora', '', 'portada--corta') + `
  <section class="panel panel--sube"><div class="filtros" role="search" aria-label="Filtrar el histórico"><label class="filtro filtro--buscar">Buscar<span class="buscar">${ico('buscar')}<input id="h-q" type="search" data-hist="q" value="${esc(S.hist.q)}" placeholder="Operación, proveedor o acción"></span></label>
  <label class="filtro">Persona<select id="h-u" data-hist="u"><option value="">Todas</option>${['sistema', ...Object.keys(USUARIOS)].map(u => `<option value="${u}" ${S.hist.u === u ? 'selected' : ''}>${nombre(u)}</option>`).join('')}</select></label></div><div id="movimientos">${filasHistorico()}</div></section>`;

/* ============================= 8. Formularios ============================= */
const clonar = o => JSON.parse(JSON.stringify(o));
function nueva() {
  S.borrador = { id: null, negocio: '', proveedor: '', etapa: 'registro', asig: S.usuario, ini: S.ahora, paso: null, tipoDoc: 'FE', prefijo: '', numero: '', cufe: '', fEmision: '', fRecepcion: HOY, fVenc: '', moneda: 'COP', contrato: '',
    lineas: [{ concepto: '', desc: '', cc: '', base: '', ivaT: 19 }], soporte: '', obs: '', cuentaOrigen: '', cuentaBen: '', medio: 'ACH', fecha: '', ref: '', firmas: AUTORIZADORES.map(u => ({ u, h: null })), motivo: '', pago: null, quien: { registro: null, complemento: null }, nivelPrevio: 0, vista: false, hist: [], correos: [], recordada: 0 };
  abrirFormulario();
}
function trabajar(id) {
  const o = op(id);
  if (o.asig !== S.usuario || !abierta(o)) return aviso('info', 'Esta tarea ya no está en su bandeja', 'La lista se actualizó.');
  o.vista = true; S.borrador = clonar(o);
  if (pasoDe(o) === 'complemento') sugerirCuentas(S.borrador);
  cerrarDialogos(); abrirFormulario();
}
const pasoDe = o => o.etapa === 'devuelta' ? o.paso : o.etapa;
function abrirFormulario() { S.vista = 'operacion'; S.errores = {}; S.sucio = false; pintarMarco(); pintarFormulario(); entrar(); }
function sugerirCuentas(d) {
  const n = NEGOCIOS[d.negocio], ok = PROVEEDORES[d.proveedor].cuentas.filter(c => c.estado === 'Validada');
  d.cuentaOrigen ||= n.cuentas.length === 1 ? n.cuentas[0].id : ''; d.cuentaBen ||= ok.length === 1 ? ok[0].id : '';
  d.fecha ||= HOY; d.ref ||= `Pago ${d.prefijo}-${d.numero}`; sugerirMedio(d);
}
const sugerirMedio = d => { const a = cuentaNegocio(d.cuentaOrigen), b = cuentaProveedor(d); if (a && b) d.medio = a.banco === b.banco ? 'MB' : 'ACH'; };

/** Campo con etiqueta, ayuda y error enlazados para lectores de pantalla. */
function campo(id, et, control, { req, ayuda, ancho } = {}) {
  const e = S.errores[id], desc = [e && `${id}-e`, ayuda && `${id}-a`].filter(Boolean).join(' ');
  const attrs = `id="${id}" ${desc ? `aria-describedby="${desc}"` : ''} ${e ? 'aria-invalid="true"' : ''} ${req ? 'aria-required="true"' : ''}`;
  return `<div class="campo ${ancho ? 'campo--' + ancho : ''}"><label for="${id}">${et}${req ? '' : ' <span class="opcional">(opcional)</span>'}</label>${control(attrs)}${e ? `<p class="campo__error" id="${id}-e">${ico('critica')}${esc(e)}</p>` : ''}${ayuda ? `<p class="campo__ayuda" id="${id}-a">${ayuda}</p>` : ''}</div>`;
}
const entrada = (k, v, tipo = 'text', x = '') => a => `<input type="${tipo}" ${a} data-campo="${k}" value="${esc(v)}" ${x}>`;
const lista = (k, v, ops, x = '') => a => `<select ${a} data-campo="${k}" data-repinta ${x}><option value="">Seleccione…</option>${ops.map(([i, t, off]) => `<option value="${esc(i)}" ${String(v) === String(i) ? 'selected' : ''} ${off ? 'disabled' : ''}>${esc(t)}</option>`).join('')}</select>`;

function pintarFormulario() {
  const d = S.borrador, paso = pasoDe(d), n = Object.keys(S.errores).length;
  const t = { registro: ['Registrar factura', 'Al terminar, otra persona del equipo completa la instrucción de pago.'], complemento: ['Completar instrucción de pago', 'Al terminar, pasa a autorización con dos firmas.'], pagar: ['Confirmar pago', 'Registre la respuesta del banco para cerrar la operación.'] }[paso];
  const enviar = { registro: 'Enviar a complemento', complemento: 'Enviar a autorización', pagar: 'Registrar resultado' }[paso];
  pintar($('#contenido'), portada(t[0], `${d.id ? `${d.id}. ` : ''}${t[1]}`, '', 'portada--corta') + `
  <div class="operacion"><div class="panel panel--sube operacion__pasos">${cinturon(d)}</div>
  <form class="operacion__form" id="form-op" novalidate>
    ${n ? `<div class="mensaje mensaje--error" id="resumen-errores" tabindex="-1" role="alert">${ico('critica')}<div><strong>${n === 1 ? 'Falta corregir un dato' : `Falta corregir ${n} datos`}</strong><ul>${Object.entries(S.errores).map(([k, e]) => `<li><a href="#${k}">${esc(e)}</a></li>`).join('')}</ul></div></div>` : ''}
    ${d.etapa === 'devuelta' ? `<div class="mensaje mensaje--devuelta">${ico('devolver')}<div><strong>Corrección solicitada</strong><p>${esc(d.motivo)}</p></div></div>` : ''}
    ${{ registro: formRegistro, complemento: formComplemento, pagar: formPago }[paso](d)}
    <div class="operacion__acciones">${boton(paso === 'pagar' ? 'Volver' : 'Guardar y salir', 'guardar', '', 'suave')}<button type="submit" class="boton boton--primario">${enviar}${ico('flecha')}</button></div>
  </form><aside class="liquidacion" id="liquidacion" aria-label="Liquidación">${resumenLiquidacion(d)}</aside></div>`);
}
function resumenLiquidacion(d) {
  const r = liquidar(d), f = (t, v, c = '') => `<div class="${c}"><dt>${t}</dt><dd>${v}</dd></div>`;
  return `<h2>Liquidación</h2><dl>${f('Base', dinero(r.base))}${f('IVA', dinero(r.iva))}${f('Total factura', dinero(r.total), 'liquidacion__corte')}${f('Retención en la fuente', '− ' + dinero(r.rf))}${f('Retención de IVA', '− ' + dinero(r.riva))}${f('Retención de ICA', '− ' + dinero(r.rica))}</dl>
    <p class="liquidacion__neto">Neto a pagar <strong>${dinero(r.neto)}</strong></p>${r.notas.length ? `<ul class="liquidacion__notas">${r.notas.map(n => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}<p class="liquidacion__nota">Tarifas de ejemplo, parametrizables.</p>`;
}
function formRegistro(d) {
  const n = NEGOCIOS[d.negocio], p = PROVEEDORES[d.proveedor];
  return `<fieldset class="panel"><legend>Quién paga y a quién</legend><div class="campos">
    ${campo('negocio', 'Fideicomiso', lista('negocio', d.negocio, Object.entries(NEGOCIOS).map(([k, v]) => [k, `${v.nombre} (${k})`])), { req: 1, ancho: 'medio' })}
    ${campo('proveedor', 'Proveedor', lista('proveedor', d.proveedor, Object.entries(PROVEEDORES).map(([k, v]) => [k, v.nombre])), { req: 1, ancho: 'medio', ayuda: p ? `${p.id}. ${p.respIVA ? 'Responsable de IVA' : 'No responsable de IVA'}${p.autoret ? ', autorretenedor' : ''}${p.granC ? ', gran contribuyente' : ''}.` : '' })}
    ${campo('contrato', 'Contrato u orden de pago', entrada('contrato', d.contrato, 'text', 'maxlength="30"'), { req: n?.exigeContrato, ancho: 'medio', ayuda: n?.exigeContrato ? 'Este fideicomiso lo exige.' : '' })}
    ${campo('moneda', 'Moneda', a => `<select ${a} data-campo="moneda"><option value="COP">Peso colombiano (COP)</option></select>`, { req: 1, ancho: 'medio' })}</div></fieldset>
  <fieldset class="panel"><legend>Factura</legend>
    <div class="carga-xml"><p>Cargue el XML y completamos número, CUFE, fechas y valor.</p>${boton('Leer XML de ejemplo', 'xml', '', 'suave', 'doc')}</div><div class="campos">
    ${campo('tipoDoc', 'Tipo de documento', lista('tipoDoc', d.tipoDoc, Object.entries(TIPOS_DOC)), { req: 1, ancho: 'medio' })}
    ${campo('prefijo', 'Prefijo', entrada('prefijo', d.prefijo, 'text', 'maxlength="10"'), { ancho: 'cuarto' })}${campo('numero', 'Número', entrada('numero', d.numero, 'text', 'maxlength="20"'), { req: 1, ancho: 'cuarto' })}
    ${d.tipoDoc === 'CC' ? '' : campo('cufe', d.tipoDoc === 'DS' ? 'CUDE' : 'CUFE', entrada('cufe', d.cufe, 'text', 'maxlength="96" spellcheck="false"'), { req: 1, ayuda: 'Son 96 caracteres; normalmente viene en el XML.' })}
    ${campo('fEmision', 'Emisión', entrada('fEmision', d.fEmision, 'date', `max="${HOY}"`), { req: 1, ancho: 'tercio' })}${campo('fRecepcion', 'Recepción', entrada('fRecepcion', d.fRecepcion, 'date', `max="${HOY}"`), { req: 1, ancho: 'tercio' })}${campo('fVenc', 'Vencimiento', entrada('fVenc', d.fVenc, 'date'), { req: 1, ancho: 'tercio' })}
    ${campo('soporte', 'Soporte (PDF y XML)', a => `<input type="file" ${a} accept=".pdf,.xml" multiple data-soporte>`, { req: 1, ayuda: d.soporte ? `Adjunto: ${esc(d.soporte)}` : 'Sin archivos adjuntos.' })}</div></fieldset>
  <fieldset class="panel"><legend>Conceptos</legend>${d.lineas.map((l, i) => `<div class="campos linea" role="group" aria-label="Concepto ${i + 1}">
    ${campo(`l${i}-concepto`, 'Concepto', lista(`${i}.concepto`, l.concepto, Object.entries(CONCEPTOS).map(([k, c]) => [k, c.nombre])), { req: 1, ancho: 'medio' })}${campo(`l${i}-cc`, 'Centro de costo', lista(`${i}.cc`, l.cc, (n?.cc || []).map(c => [c, c])), { req: 1, ancho: 'medio', ayuda: n ? '' : 'Elija antes el fideicomiso.' })}
    ${campo(`l${i}-desc`, 'Descripción', entrada(`${i}.desc`, l.desc, 'text', 'maxlength="200"'), { ancho: 'medio' })}${campo(`l${i}-base`, 'Valor base', entrada(`${i}.base`, l.base, 'number', 'min="0" step="1" inputmode="numeric"'), { req: 1, ancho: 'cuarto' })}
    ${campo(`l${i}-iva`, 'IVA', a => `<select ${a} data-campo="${i}.ivaT" ${p && !p.respIVA ? 'disabled' : ''}>${[0, 5, 19].map(t => `<option value="${t}" ${(p && !p.respIVA ? 0 : +l.ivaT) === t ? 'selected' : ''}>${t} %</option>`).join('')}</select>`, { req: 1, ancho: 'cuarto' })}
    ${d.lineas.length > 1 ? boton('Quitar concepto', 'quitar-linea', i, 'texto', 'x', `aria-label="Quitar concepto ${i + 1}"`) : ''}</div>`).join('')}${boton('Agregar concepto', 'agregar-linea', '', 'suave', 'mas')}</fieldset>
  <fieldset class="panel"><legend>Observaciones</legend>${campo('obs', 'Nota para el equipo', a => `<textarea ${a} data-campo="obs" maxlength="500" rows="3">${esc(d.obs)}</textarea>`)}</fieldset>`;
}
const resumenFactura = d => `<details class="panel previo"><summary>Paso 1, registro: ${TIPOS_DOC[d.tipoDoc]} ${esc(d.prefijo)}-${esc(d.numero)}</summary>${datosFactura(d)}</details>`;
const dato = (t, v) => `<div><dt>${t}</dt><dd>${v}</dd></div>`;
const datosFactura = o => `<dl class="datos">${dato('Fideicomiso', esc(NEGOCIOS[o.negocio].nombre))}${dato('Proveedor', `${esc(PROVEEDORES[o.proveedor].nombre)}<small>${PROVEEDORES[o.proveedor].id}</small>`)}${dato('Documento', o.numero ? `${TIPOS_DOC[o.tipoDoc]} ${esc(o.prefijo)}-${esc(o.numero)}` : 'Por registrar')}${dato('Concepto', esc(o.lineas.map(l => l.desc).join(', ')))}${dato('Vencimiento', fecha(o.fVenc))}${dato('Contrato', esc(o.contrato) || 'No aplica')}${dato('Soporte', esc(o.soporte) || 'Sin adjuntos')}</dl>`;
const datosInstruccion = o => { const a = cuentaNegocio(o.cuentaOrigen), b = cuentaProveedor(o); return a && b ? `<dl class="datos">${dato('Sale de', `${a.banco} ${a.num}<small>${a.tipo}</small>`)}${dato('Llega a', `${b.banco} ${b.num}<small>${b.tipo}, cuenta validada</small>`)}${dato('Medio', MEDIOS[o.medio])}${dato('Fecha de pago', fecha(o.fecha))}${dato('Referencia', esc(o.ref))}${o.pago ? dato('Confirmación', `${esc(o.pago.ref)}<small>Egreso ${o.pago.egreso}</small>`) : ''}</dl>` : ''; };
function formComplemento(d) {
  const n = NEGOCIOS[d.negocio], p = PROVEEDORES[d.proveedor], v = valor(d), s = d.cuentaOrigen ? disponible(d.cuentaOrigen, d.id) : 0;
  return resumenFactura(d) + `<fieldset class="panel"><legend>De dónde sale y a dónde llega</legend><div class="campos">
    ${campo('cuentaOrigen', 'Cuenta de origen', lista('cuentaOrigen', d.cuentaOrigen, n.cuentas.map(c => [c.id, `${c.banco} ${c.tipo} ${c.num}`])), { req: 1, ancho: 'medio', ayuda: d.cuentaOrigen ? `Disponible: ${dinero(s)}. ${s >= v ? 'Alcanza para este pago.' : 'No alcanza para este pago.'}` : '' })}
    ${campo('cuentaBen', 'Cuenta del proveedor', lista('cuentaBen', d.cuentaBen, p.cuentas.map(c => [c.id, `${c.banco} ${c.tipo} ${c.num}${c.estado === 'Validada' ? '' : ` (${c.estado.toLowerCase()})`}`, c.estado !== 'Validada'])), { req: 1, ancho: 'medio', ayuda: `Titular: ${esc(p.nombre)}. Solo se usan cuentas validadas.` })}
    ${campo('medio', 'Medio de pago', lista('medio', d.medio, Object.entries(MEDIOS)), { req: 1, ancho: 'medio', ayuda: 'Se sugiere según los bancos.' })}
    ${campo('fecha', 'Fecha de pago', entrada('fecha', d.fecha, 'date', `min="${HOY}"`), { req: 1, ancho: 'medio', ayuda: 'Día hábil. Para hoy, antes de las 3:00 p. m.' })}
    ${campo('ref', 'Referencia para el proveedor', entrada('ref', d.ref, 'text', 'maxlength="80"'), { req: 1, ayuda: 'Aparece en el extracto del proveedor.' })}</div></fieldset>
  <section class="panel firmantes"><h2>Quiénes autorizan</h2><p class="texto-suave">Ambas personas reciben un correo al enviar.</p><ul>${d.firmas.map(f => `<li><span class="usuario__cara" aria-hidden="true">${USUARIOS[f.u].ini}</span><span><strong>${nombre(f.u)}</strong><small>${USUARIOS[f.u].rol}</small></span></li>`).join('')}</ul></section>`;
}
function formPago(d) {
  const no = d.resultado === 'no';
  return `<section class="panel"><h2>Instrucción autorizada</h2>${datosInstruccion(d)}${listaFirmas(d)}</section>
  <fieldset class="panel"><legend>Respuesta del banco</legend><div class="opciones" role="radiogroup" aria-label="Resultado">
    <label class="opcion"><input type="radio" id="res-si" name="resultado" value="si" ${no ? '' : 'checked'} data-resultado><span>${ico('check')}Pagado</span></label><label class="opcion"><input type="radio" id="res-no" name="resultado" value="no" ${no ? 'checked' : ''} data-resultado><span>${ico('x')}Rechazado por el banco</span></label></div>
    <div class="campos">${no ? campo('motivoBanco', 'Motivo', lista('motivoBanco', d.motivoBanco || '', MOTIVOS_BANCO.map(m => [m, m])), { req: 1, ayuda: 'La operación vuelve a quien completó la instrucción.' })
    : campo('refBanco', 'Referencia bancaria', entrada('refBanco', d.refBanco || '', 'text', 'maxlength="30"'), { req: 1, ancho: 'medio' }) + campo('fechaPago', 'Fecha efectiva', entrada('fechaPago', d.fechaPago ?? HOY, 'date', `max="${HOY}"`), { req: 1, ancho: 'medio' })}</div></fieldset>`;
}

function validar(d) {
  const e = {}, paso = pasoDe(d), n = NEGOCIOS[d.negocio], p = PROVEEDORES[d.proveedor];
  if (paso === 'registro') {
    if (!d.negocio) e.negocio = 'Seleccione el fideicomiso.';
    if (!d.proveedor) e.proveedor = 'Seleccione el proveedor.';
    if (n?.exigeContrato && !d.contrato.trim()) e.contrato = 'Escriba el contrato u orden de pago.';
    if (!d.tipoDoc) e.tipoDoc = 'Seleccione el tipo de documento.';
    if (!d.numero.trim()) e.numero = 'Escriba el número de la factura.';
    if (d.tipoDoc !== 'CC' && !/^[0-9a-f]{96}$/i.test(d.cufe)) e.cufe = 'El código debe tener 96 caracteres. Puede leerlo del XML.';
    if (!d.fEmision) e.fEmision = 'Indique la fecha de emisión.'; else if (d.fEmision > HOY) e.fEmision = 'La emisión no puede ser posterior a hoy.';
    if (!d.fRecepcion) e.fRecepcion = 'Indique la fecha de recepción.'; else if (d.fRecepcion < d.fEmision || d.fRecepcion > HOY) e.fRecepcion = 'La recepción debe estar entre la emisión y hoy.';
    if (!d.fVenc) e.fVenc = 'Indique el vencimiento.'; else if (d.fVenc < d.fEmision) e.fVenc = 'El vencimiento no puede ser anterior a la emisión.';
    if (!d.soporte) e.soporte = 'Adjunte el soporte de la factura.';
    d.lineas.forEach((l, i) => {
      if (!l.concepto) e[`l${i}-concepto`] = `Seleccione el concepto ${i + 1}.`;
      if (!l.cc) e[`l${i}-cc`] = `Seleccione el centro de costo del concepto ${i + 1}.`;
      if (!(num(l.base) > 0)) e[`l${i}-base`] = `El valor base del concepto ${i + 1} debe ser mayor que cero.`;
    });
    const doble = S.ops.find(o => o.id !== d.id && o.etapa !== 'rechazada' && o.proveedor === d.proveedor && o.numero && o.tipoDoc === d.tipoDoc && o.numero === d.numero.trim() && o.prefijo === d.prefijo.trim().toUpperCase());
    if (doble) e.numero = `Esta factura ya existe como ${doble.id}.`;
  } else if (paso === 'complemento') {
    if (!d.cuentaOrigen) e.cuentaOrigen = 'Seleccione la cuenta de origen.';
    else if (disponible(d.cuentaOrigen, d.id) < valor(d)) e.cuentaOrigen = `Saldo insuficiente: hay ${dinero(disponible(d.cuentaOrigen, d.id))} disponibles.`;
    if (!d.cuentaBen) e.cuentaBen = 'Seleccione la cuenta del proveedor.';
    if (!d.medio) e.medio = 'Seleccione el medio de pago.';
    if (!d.fecha) e.fecha = 'Indique la fecha de pago.'; else if (d.fecha < HOY) e.fecha = 'La fecha no puede ser anterior a hoy.';
    else if (!esHabil(d.fecha)) e.fecha = `No es día hábil. El siguiente es ${fecha(siguienteHabil(d.fecha))}.`;
    if (!d.ref.trim()) e.ref = 'Escriba la referencia para el proveedor.';
  } else if (d.resultado === 'no') { if (!d.motivoBanco) e.motivoBanco = 'Seleccione el motivo del banco.'; }
  else {
    if (!d.refBanco?.trim()) e.refBanco = 'Escriba la referencia bancaria.';
    const f = d.fechaPago ?? HOY;
    if (!f) e.fechaPago = 'Indique la fecha efectiva.'; else if (f > HOY) e.fechaPago = 'La fecha efectiva no puede ser posterior a hoy.';
  }
  return e;
}
/** Lleva el borrador a la lista de operaciones y devuelve la operación real. */
function consolidar(d) {
  d.prefijo = d.prefijo.trim().toUpperCase(); d.numero = d.numero.trim();
  if (!d.id) { d.id = 'PAG-' + String(++S.seq).padStart(6, '0'); anotar(d, S.usuario, 'Creó la operación'); S.ops.push(d); return d; }
  // Solo los datos del formulario: el reloj pudo cambiar alertas o historial mientras tanto
  const real = op(d.id), { hist, correos, nivelPrevio, vista, recordada, ...datos } = d;
  return Object.assign(real, datos);
}
function enviarFormulario() {
  const d = S.borrador, paso = pasoDe(d);
  S.errores = validar(d);
  if (Object.keys(S.errores).length) { pintarFormulario(); $('#resumen-errores').focus(); return; }
  const o = consolidar(d); S.sucio = false;
  if (paso === 'registro') enviarRegistro(o);
  else if (paso === 'complemento') enviarComplemento(o);
  else if (d.resultado === 'no') devolver(o, 'complemento', `El banco rechazó el pago: ${d.motivoBanco.toLowerCase()}.`);
  else pagar(o, d.refBanco.trim(), d.fechaPago ?? HOY);
  delete o.resultado;
  S.borrador = null; S.vista = 'bandeja'; pintarTodo(); entrar();
}
function guardarAlSalir() {
  const d = S.borrador;
  if (!d || !S.sucio || pasoDe(d) === 'pagar') return;
  S.sucio = false;
  if (!d.negocio || !d.proveedor) return aviso('info', 'No se guardó la operación', 'Para guardar un borrador elija fideicomiso y proveedor.');
  consolidar(d); aviso('exito', 'Avance guardado', 'Lo encuentra en su bandeja.');
}
/** Datos que traería el XML de la factura. Lo usan el botón de ejemplo y la actividad en vivo. */
function completarFactura(d) {
  const p = PROVEEDORES[d.proveedor], l = d.lineas[0];
  Object.assign(d, { tipoDoc: d.proveedor === 'P3' ? 'DS' : 'FE', prefijo: 'FV', numero: String(5000 + Math.floor(Math.random() * 4999)), cufe: hexadecimal(96), fEmision: sumarDias(HOY, -3), fRecepcion: HOY, fVenc: sumarDias(HOY, p.plazo - 3), soporte: 'factura.xml, factura.pdf' });
  l.concepto ||= CONCEPTO_USUAL[d.proveedor]; l.base ||= 8400000; l.desc ||= 'Factura leída del XML'; l.ivaT = p.respIVA ? 19 : 0;
}
function leerXml() {
  const d = S.borrador, p = PROVEEDORES[d.proveedor];
  if (!p) { S.errores = { proveedor: 'Seleccione el proveedor antes de leer el XML.' }; pintarFormulario(); return $('#proveedor').focus(); }
  completarFactura(d);
  S.errores = {}; S.sucio = true; pintarFormulario(); aviso('exito', 'XML leído (simulado)', 'Revise el centro de costo y el contrato.');
}

/* ============================== 9. Diálogos ============================== */
const dlg = $('#dialogo'), dlgAlertas = $('#panel-alertas');
function cerrarDialogos() { [dlg, dlgAlertas].forEach(d => d.open && d.close()); }
let origenFoco = "";
function mostrar(d, html) {
  const a = document.activeElement;
  if (!dlg.open && !dlgAlertas.open && a?.dataset.act) origenFoco = `[data-act="${a.dataset.act}"][data-id="${CSS.escape(a.dataset.id || "")}"]`;
  d.innerHTML = html;
  if (!d.open) d.showModal();
}
// Al cerrar, el foco vuelve al botón que abrió el diálogo aunque la vista se haya repintado
[dlg, dlgAlertas].forEach(d => d.addEventListener("close", () => {
  if (dlg.open || dlgAlertas.open || S.vista === "operacion" || (document.activeElement !== document.body && !d.contains(document.activeElement))) return;
  ((origenFoco && $$(origenFoco).find(e => e.checkVisibility() && e.tabIndex >= 0)) || $("#contenido")).focus({ preventScroll: true });
}));
const listaFirmas = o => `<ul class="firmas">${o.firmas.map(f => `<li class="${f.h ? 'firmada' : ''}">${ico(f.h ? 'check' : 'reloj')}<span><strong>${nombre(f.u)}</strong><small>${f.h ? `Autorizó a las ${hora(f.h)}` : 'Pendiente'}</small></span></li>`).join('')}</ul>`;
const cabezaDlg = (t, s, extra = '') => `<header class="dialogo__cabeza"><div><h2 id="dlg-titulo">${t}</h2><p>${s}</p></div>${extra}<button type="button" class="boton-icono" data-act="cerrar" aria-label="Cerrar">${ico('x')}</button></header>`;

const PESTANAS = { resumen: 'Resumen', valor: 'Liquidación', historial: 'Historial', correos: 'Correos' };
function cuerpoPestana(o, pest) {
  const r = liquidar(o);
  return {
    resumen: () => `${o.motivo ? `<div class="mensaje mensaje--${o.etapa === 'rechazada' ? 'error' : 'devuelta'}">${ico(o.etapa === 'rechazada' ? 'x' : 'devolver')}<div><strong>${o.etapa === 'rechazada' ? 'Motivo del rechazo' : 'Corrección solicitada'}</strong><p>${esc(o.motivo)}</p></div></div>` : ''}${cinturon(o)}
      ${['autorizacion', 'pagar', 'pagada'].includes(o.etapa) ? `<h3>Firmas</h3>${listaFirmas(o)}` : ''}<h3>Factura</h3>${datosFactura(o)}${datosInstruccion(o) ? `<h3>Instrucción de pago</h3>${datosInstruccion(o)}` : ''}`,
    valor: () => `<dl class="datos datos--suma">${dato('Base', dinero(r.base))}${dato('IVA', dinero(r.iva))}${dato('Total factura', dinero(r.total))}${dato('Retención en la fuente', '− ' + dinero(r.rf))}${dato('Retención de IVA', '− ' + dinero(r.riva))}${dato('Retención de ICA', '− ' + dinero(r.rica))}${dato('Neto a pagar', `<strong>${dinero(r.neto)}</strong>`)}</dl>${r.notas.map(n => `<p class="texto-suave">${esc(n)}</p>`).join('')}`,
    historial: () => `${o.dia ? `<p class="texto-suave linea-tiempo__dia">Movimientos del ${fecha(o.dia)}</p>` : ''}<ol class="linea-tiempo">${[...o.hist].reverse().map(h => `<li class="${h.u === 'sistema' ? 'auto' : ''}"><time>${hora(h.h)}</time><div><strong>${esc(h.a)}</strong><small>${esc(nombre(h.u))}</small>${h.d ? `<p>${esc(h.d)}</p>` : ''}</div></li>`).join('')}</ol>`,
    correos: () => o.correos.length ? `<ul class="correos">${[...o.correos].reverse().map(c => `<li>${ico('correo')}<div><strong>${esc(c.asunto)}</strong><small>Para ${esc(c.para)} · ${hora(c.h)}</small></div></li>`).join('')}</ul>` : vacio('Sin correos todavía', 'Aquí queda copia de cada aviso enviado.')
  }[pest]();
}
/** Botones del pie según lo que la persona puede hacer con la operación. */
function pieDetalle(o) {
  const mia = o.etapa === 'autorizacion' && firmaPendiente(o, S.usuario);
  const pie = mia ? boton('Rechazar', 'decidir', 'rechazar', 'peligro') + boton('Pedir corrección', 'decidir', 'devolver', 'suave', 'devolver') + boton('Autorizar', 'decidir', 'autorizar', 'primario', 'check')
    : o.asig === S.usuario && abierta(o) ? boton(ACCION[o.etapa], 'trabajar', o.id, 'primario', 'flecha')
    : esJefe() && o.etapa === 'autorizacion' ? boton('Enviar recordatorio', 'recordar', o.id, 'primario', 'correo')
    : esJefe() && o.asig && abierta(o) ? boton('Reasignar', 'reasignar', o.id, 'primario', 'repartir') : '';
  return pie || boton('Cerrar', 'cerrar', '', 'suave');
}
/** Cambia solo el contenido de la pestaña: ni la página de atrás ni el resto del diálogo se repintan. */
function cambiarPestana(k) {
  const panel = $('#tab-panel');
  dlg.dataset.pest = k;
  $$('[role="tab"]', dlg).forEach(t => { const activa = t.dataset.id === k; t.setAttribute('aria-selected', activa); t.tabIndex = activa ? 0 : -1; });
  panel.setAttribute('aria-labelledby', 'tab-' + k);
  panel.innerHTML = cuerpoPestana(op(dlg.dataset.op), k); panel.scrollTop = 0;
  $('#tab-' + k).focus();
}
function verOperacion(id) {
  const o = op(id), pest = 'resumen'; if (!o) return;
  if (dlgAlertas.open) dlgAlertas.close();
  o.vista = true; S.alertas.forEach(a => { if (a.op === id && (esJefe() || a.para.includes(S.usuario))) a.leida = true; });
  const p = PROVEEDORES[o.proveedor], v = nivel(o);
  Object.assign(dlg.dataset, { op: id, pest, nivel: v.fin ? 'fin' : NIVELES[v.n].clave });
  mostrar(dlg, cabezaDlg(esc(p.nombre), `${o.id} · ${esc(o.lineas[0].desc)}`, `<p class="dialogo__valor">${dinero(valor(o))}</p>`) + `
    <div class="dialogo__estado">${chipEtapa(o)}${plazo(o, false)}</div>
    <div class="pestanas" role="tablist" aria-label="Detalle de la operación">${Object.entries(PESTANAS).map(([k, t]) => `<button type="button" role="tab" id="tab-${k}" aria-controls="tab-panel" aria-selected="${k === pest}" tabindex="${k === pest ? 0 : -1}" data-act="pestana" data-id="${k}">${t}${k === 'correos' ? ` (${o.correos.length})` : ''}</button>`).join('')}</div>
    <div class="dialogo__cuerpo" id="tab-panel" role="tabpanel" aria-labelledby="tab-${pest}" tabindex="0">${cuerpoPestana(o, pest)}</div>
    <footer class="dialogo__pie" id="dlg-pie">${pieDetalle(o)}</footer>`);
  if (S.vista === 'operacion') pintarMarco(); else pintarTodo();
}
function decidir(tipo) {
  const o = op(dlg.dataset.op), p = PROVEEDORES[o.proveedor];
  const t = { autorizar: [`Autorizar ${dinero(valor(o))} a ${esc(p.nombre)}`, 'Observación', 'Autorizar pago', 'primario'], devolver: ['Pedir corrección', 'Qué debe corregirse', 'Enviar solicitud', 'primario'], rechazar: ['Rechazar definitivamente', 'Motivo del rechazo', 'Rechazar operación', 'peligro-solido'] }[tipo];
  $('#dlg-pie').innerHTML = `<form class="decision" id="form-decision" data-tipo="${tipo}" novalidate><h3 tabindex="-1">${t[0]}</h3>
    ${tipo === 'rechazar' ? '<p>No podrá pagarse ni reabrirse. Para un error corregible, pida corrección.</p>' : ''}
    ${tipo === 'devolver' ? `<div class="opciones" role="radiogroup" aria-label="Devolver a">${[['complemento', 'Instrucción de pago'], ['registro', 'Registro de la factura']].map(([k, n], i) => `<label class="opcion"><input type="radio" name="paso" value="${k}" ${i ? '' : 'checked'}><span>${n} <small>${nombre(o.quien[k])}</small></span></label>`).join('')}</div>` : ''}
    <div class="campo"><label for="dec-texto">${t[1]}${tipo === 'autorizar' ? ' <span class="opcional">(opcional)</span>' : ''}</label><textarea id="dec-texto" rows="2" maxlength="500" ${tipo === 'autorizar' ? '' : 'aria-required="true"'}></textarea><p class="campo__error" id="dec-error" hidden></p></div>
    <div class="decision__botones">${boton('Volver', 'volver', tipo, 'suave')}<button type="submit" class="boton boton--${t[3]}">${t[2]}</button></div></form>`;
  (tipo === 'autorizar' ? $('#form-decision h3') : $('#dec-texto')).focus();
}
function confirmarDecision(f) {
  const o = op(dlg.dataset.op), tipo = f.dataset.tipo, txt = $('#dec-texto').value.trim();
  if (o.etapa !== 'autorizacion' || !firmaPendiente(o, S.usuario)) { cerrarDialogos(); return aviso('info', 'Esta operación ya fue decidida', 'La lista se actualizó.'); }
  if (tipo !== 'autorizar' && txt.length < 10) {
    const e = $('#dec-error'); e.hidden = false; e.textContent = 'Explique el motivo con al menos 10 caracteres.';
    $('#dec-texto').setAttribute('aria-invalid', 'true'); $('#dec-texto').setAttribute('aria-describedby', 'dec-error'); return $('#dec-texto').focus();
  }
  const paso = new FormData(f).get('paso'); cerrarDialogos();
  if (tipo === 'autorizar') autorizar(o, txt); else if (tipo === 'devolver') devolver(o, paso, txt); else rechazar(o, txt);
  pintarTodo();
}
function dialogoReasignar(ops, de) {
  const grupo = USUARIOS[de].grupo, gente = Object.keys(USUARIOS).filter(u => USUARIOS[u].grupo === grupo && u !== de).sort((a, b) => tareas(a).length - tareas(b).length), varias = ops.length > 1;
  Object.assign(dlg.dataset, { op: '', nivel: '' });
  mostrar(dlg, cabezaDlg(varias ? `Repartir la carga de ${nombre(de)}` : 'Reasignar operación', varias ? `Tiene ${ops.length} operaciones abiertas` : `${ops[0].id}, hoy a cargo de ${nombre(de)}`) + `
  <form class="dialogo__form" id="form-reasignar" novalidate><div class="dialogo__cuerpo">
    <fieldset class="lista-elegir"><legend>${varias ? 'Qué operaciones pasan a otra persona' : 'Operación'}</legend>${ops.sort(porUrgencia).map((o, i) => `<label class="elegir"><input type="checkbox" name="op" value="${o.id}" ${!varias || i < Math.floor(ops.length / 2) ? 'checked' : ''}><span class="elegir__dato"><strong>${esc(PROVEEDORES[o.proveedor].nombre)}</strong><small>${o.id} · ${nombreEtapa(o.etapa)} · ${dinero(valor(o))}</small></span>${plazo(o, false)}</label>`).join('')}</fieldset>
    <fieldset class="lista-elegir"><legend>Quién las recibe</legend>${gente.map((u, i) => `<label class="elegir"><input type="radio" name="destino" value="${u}" ${i ? '' : 'checked'}><span class="elegir__dato"><strong>${nombre(u)}</strong><small>${plural(tareas(u).length, 'operación abierta', 'operaciones abiertas')}</small></span>${i ? '' : '<span class="etiqueta">Menor carga</span>'}</label>`).join('')}</fieldset>
    <p class="campo__error" id="rea-error" role="alert" hidden></p></div>
    <footer class="dialogo__pie">${boton('Cancelar', 'cerrar', '', 'suave')}<button type="submit" class="boton boton--primario">${ico('repartir')}Reasignar</button></footer></form>`);
}
function confirmarReasignar(f) {
  const d = new FormData(f), ids = d.getAll('op'), a = d.get('destino'), falla = t => { const e = $('#rea-error'); e.hidden = false; e.textContent = t; };
  if (!ids.length) return falla('Elija al menos una operación.');
  // Segregación: quien registró no completa la misma operación
  const choque = ids.map(op).find(o => pasoDe(o) === 'complemento' && o.quien.registro === a);
  if (choque) return falla(`${nombre(a)} registró ${choque.id}, así que otra persona debe completarla. Quítela de la lista o elija a alguien más.`);
  cerrarDialogos(); reasignar(ids, a); pintarTodo();
}
function recordar(id) {
  const o = op(id), a = faltan(o).filter(u => u !== S.usuario).map(nombre).join(' y ');
  if (!a) return verOperacion(id);
  anotar(o, S.usuario, 'Envió recordatorio', `A ${a}`); escribir(o, a, `Recordatorio: ${id} espera su autorización`); o.vista = true;
  alertar(o, 2, 'Le recuerdan autorizar esta operación', faltan(o), `Recordatorio a ${a}`);
  cerrarDialogos(); aviso('exito', 'Recordatorio enviado', `${a} lo recibió por correo.`); pintarTodo();
}
function panelAlertas(f = '') {
  const t = misAlertas(), l = t.filter(a => !f || a.n === +f), c = n => t.filter(a => a.n === n).length;
  dlgAlertas.dataset.f = f;
  mostrar(dlgAlertas, `<header class="dialogo__cabeza"><div><h2 id="alertas-titulo">Alertas</h2><p>${plural(t.filter(a => !a.leida).length, 'sin leer', 'sin leer')}</p></div><button type="button" class="boton-icono" data-act="cerrar" aria-label="Cerrar alertas">${ico('x')}</button></header>
  <div class="selector selector--ancho" role="group" aria-label="Filtrar por nivel">${[['', 'Todas', t.length], ['3', 'Críticas', c(3)], ['2', 'Advertencias', c(2)], ['1', 'Informativas', c(1)]].map(([k, n, q]) => `<button type="button" data-act="alertas-filtro" data-id="${k}" aria-pressed="${f === k}">${n} ${q}</button>`).join('')}</div>
  <div class="dialogo__cuerpo">${l.length ? `<ul class="alertas">${l.map(a => { const o = a.op && op(a.op), k = NIVELES[a.n]; return `<li class="alerta alerta--${k.clave} ${a.leida ? 'leida' : ''}"><span class="alerta__icono pista" data-pista="${k.nombre}">${ico(k.icono)}<span class="solo-lector">${k.nombre}${a.leida ? '' : ', sin leer'}.</span></span>
      <div><p>${esc(a.msg)}</p>${o ? `<small>${esc(PROVEEDORES[o.proveedor].nombre)} · ${dinero(valor(o))}</small>` : ''}${a.correo ? `<small>${ico('correo')}${esc(a.correo)}</small>` : ''}</div>
      <div class="alerta__lado"><time>${fecha(HOY).slice(0, 5)} · ${hora(a.h)}</time>${o ? boton('Ver', 'ver', o.id, 'suave boton--chico', '', `aria-label="Ver ${o.id}"`) : ''}</div></li>`; }).join('')}</ul>` : vacio('Sin alertas', 'No hay avisos de este nivel.')}
    <details class="reglas"><summary>Cuándo se genera cada alerta</summary><dl>${dato('Informativa', 'A 1 h 30 min de iniciada la etapa, y en cada asignación. Solo en la plataforma.')}${dato('Advertencia', 'A 1 h 40 min. Correo de recordatorio, que en autorización se repite cada 20 min.')}${dato('Crítica', 'A las 2 h. Se escala por correo a jefatura.')}${dato('Cierre bancario', 'Desde las 2:30 p. m., todo lo que se paga hoy sube a advertencia; a las 3:00 p. m., a crítica.')}</dl></details></div>
  <footer class="dialogo__pie">${boton('Marcar todas como leídas', 'leer-todas', '', 'suave', 'check')}</footer>`);
}

/* ============================ 10. Tiempo real ============================
   En producción estos cambios llegarían del servidor. Aquí se simulan: cada
   20 s una persona del equipo avanza una operación que no es de quien mira. */
const LATIDO = 5000, EVENTO_CADA = 4, MAX_EVENTOS = 8;
function pintarVivo() {
  const v = S.vivo, el = $('#vivo'), seg = Math.floor((Date.now() - v.sinc) / 5000) * 5;
  el.classList.toggle('vivo--fuera', !v.conectado);
  const detalle = !v.conectado ? 'Reconectando. Puede haber cambios sin mostrar.' : v.hasta > Date.now() ? v.noticia : `Actualizado ${seg ? `hace ${seg} s` : 'ahora'}`;
  const html = `<span class="vivo__punto" aria-hidden="true"></span><strong>${v.conectado ? 'En línea' : 'Sin conexión'}</strong><span class="vivo__detalle">${esc(detalle)}</span>`;
  if (el.dataset.html !== html) { el.dataset.html = html; el.innerHTML = html; }
}
function conectar(si) {
  if (S.vivo.conectado === si) return;
  Object.assign(S.vivo, { conectado: si, sinc: Date.now(), hasta: 0 });
  $('[data-act="conexion"]').setAttribute('aria-pressed', !si);
  pintarVivo();
  if ($('#app').hidden) return;
  if (si) aviso('exito', 'Conexión restablecida', 'Las alertas vuelven a llegar en tiempo real.');
  else aviso('advertencia', 'Se perdió la conexión', 'Las alertas se actualizarán al reconectar.');
}
/** Otra persona termina su paso con datos válidos. Devuelve false si nadie tiene algo que avanzar. */
function actividadEnVivo() {
  const yo = S.usuario, verbo = { registro: 'registró', complemento: 'envió a autorización', pagar: 'confirmó el pago de' };
  // Solo toca lo que va en plazo, para que lo urgente siga disponible en la demostración
  const libres = S.ops.filter(o => verbo[o.etapa] && o.asig && o.asig !== yo && nivel(o).n < 2)
    .sort((a, b) => (a.etapa === S.vivo.ultima) - (b.etapa === S.vivo.ultima) || valor(a) - valor(b));
  for (const o of libres) {
    const d = clonar(o), n = NEGOCIOS[d.negocio], etapa = o.etapa, quien = o.asig;
    if (etapa === 'registro') {
      completarFactura(d); d.lineas.forEach(l => { l.cc ||= n.cc[0]; });
      if (n.exigeContrato) d.contrato ||= 'CTO-052';
    }
    if (etapa === 'complemento') {
      sugerirCuentas(d);
      d.cuentaOrigen ||= [...n.cuentas].sort((a, b) => disponible(b.id) - disponible(a.id))[0].id;
      d.cuentaBen ||= PROVEEDORES[d.proveedor].cuentas.find(c => c.estado === 'Validada')?.id || '';
      sugerirMedio(d);
    }
    if (etapa !== 'pagar' && Object.keys(validar(d)).length) continue;
    S.usuario = quien; S.vivo.callado = true;
    try {
      consolidar(d);
      if (etapa === 'registro') enviarRegistro(o); else if (etapa === 'complemento') enviarComplemento(o); else pagar(o, 'BCO' + (40220000 + S.egresos), HOY);
    } finally { S.usuario = yo; S.vivo.callado = false; }
    Object.assign(S.vivo, { ultima: etapa, recien: o.id, eventos: S.vivo.eventos + 1, sinc: Date.now(), noticia: `${nombre(quien)} ${verbo[etapa]} ${o.id}`, hasta: Date.now() + 9000 });
    if (S.vista === 'operacion') pintarMarco(); else pintarTodo();
    S.vivo.recien = '';
    if (tareas(yo).includes(o)) aviso('info', 'Llegó una operación a su bandeja', `${PROVEEDORES[o.proveedor].nombre}, ${dinero(valor(o))}.`, o.id);
    return true;
  }
  return false;
}
let latidos = 0;
setInterval(() => {
  if (!S.usuario || $('#app').hidden) return;
  const a = document.activeElement, escribe = S.vista !== 'operacion' && $('#contenido').contains(a) && a.matches('input, select');
  if (S.vivo.conectado) {
    latidos++;
    if (latidos % 3 === 0) S.vivo.sinc = Date.now();
    // Nunca se repinta mientras la persona escribe, filtra o lee un diálogo
    if (latidos % EVENTO_CADA === 0 && S.vivo.eventos < MAX_EVENTOS && S.ahora < SLA.cierreBanco && !escribe && !dlg.open && !dlgAlertas.open) actividadEnVivo();
  }
  pintarVivo();
}, LATIDO);
addEventListener('online', () => conectar(true));
addEventListener('offline', () => conectar(false));

/* ============================== 11. Eventos ============================== */
function avanzar(m) {
  S.ahora += m; evaluar();
  if (S.vista === 'operacion') pintarMarco(); else pintarTodo();
}
/** Las tarjetas y listas del tablero cuentan lo de hoy, así que su filtro también se limita a hoy. */
function filtrar(k, v) { const quita = S.filtros[k] === v; S.filtros[k] = quita ? '' : v; S.filtros.dia = quita ? '' : 'hoy'; pintarTodo(); }
function irAPagina(n) {
  S.pag.n = +n; $('#resultados').innerHTML = tablaOps();
  $('#t-tabla').scrollIntoView({ block: 'start' }); $('#t-tabla').focus({ preventScroll: true });
  $('#voz-suave').textContent = `Página ${S.pag.n}`;
}
/** Menú lateral: angosto por defecto, se despliega desde el logo y puede quedar fijo. */
function desplegarMenu(si) {
  const abierto = si || S.menuFijo;
  $('.riel').classList.toggle('abierto', abierto); $('#app').classList.toggle('menu-fijo', S.menuFijo);
  $('#riel-marca').setAttribute('aria-expanded', abierto);
  $('#riel-marca').setAttribute('aria-label', S.menuFijo ? 'Contraer menú' : 'Dejar el menú desplegado');
}
function iniciar(u) {
  S.usuario = u; S.vista = USUARIOS[u].permisos.includes('supervisar') ? 'tablero' : 'bandeja'; S.avisoCierre = false;
  sembrar(); $('#acceso').hidden = true; $('#app').hidden = false; pintarTodo(); entrar();
}
const ACCIONES = {
  ir, ver: id => verOperacion(id), trabajar, nueva, recordar, decidir, xml: leerXml, pestana: cambiarPestana,
  volver: tipo => { $('#dlg-pie').innerHTML = pieDetalle(op(dlg.dataset.op)); $(`#dlg-pie [data-id="${tipo}"]`)?.focus(); },
  pagina: irAPagina, avanzar: m => avanzar(+m), conexion: () => conectar(!S.vivo.conectado), reiniciar: () => { const u = S.usuario; S.borrador = null; $('#avisos').innerHTML = ''; iniciar(u); aviso('info', 'Demo reiniciada', 'Volvieron los datos iniciales.'); },
  salir: () => { S.borrador = null; $('#app').hidden = true; $('#acceso').hidden = false; $('#avisos').innerHTML = ''; document.title = 'ORION · Pago a proveedores'; $('#form-acceso input:checked').focus(); },
  cerrar: cerrarDialogos, 'cerrar-aviso': (_, b) => b.closest('.aviso').remove(),
  alertas: () => panelAlertas(), 'alertas-filtro': f => { panelAlertas(f); $(`[data-act="alertas-filtro"][data-id="${f}"]`).focus(); },
  'leer-todas': () => { misAlertas().forEach(a => a.leida = true); panelAlertas(dlgAlertas.dataset.f); pintarMarco(); $('[data-act="leer-todas"]').focus(); },
  'filtrar-etapa': e => filtrar('etapa', e), 'filtrar-persona': u => filtrar('asig', u), 'filtrar-corte': k => filtrar(S.corte, k),
  corte: k => { S.filtros.negocio = S.filtros.tipo = S.filtros.cliente = S.filtros.dia = ''; S.corte = k; pintarTodo(); },
  limpiar: () => { Object.assign(S.filtros, FILTROS_VACIOS); pintarTodo(); $('#f-q').focus(); },
  'ver-alertadas': () => { Object.assign(S.filtros, FILTROS_VACIOS, { nivel: '2+' }); pintarTodo(); $('#t-tabla').scrollIntoView({ block: 'start' }); $('#f-q').focus({ preventScroll: true }); },
  reasignar: id => dialogoReasignar([op(id)], op(id).asig), repartir: u => dialogoReasignar(tareas(u), u),
  guardar: () => ir('bandeja'), 'agregar-linea': () => { S.borrador.lineas.push({ concepto: '', desc: '', cc: '', base: '', ivaT: 19 }); S.sucio = true; pintarFormulario(); $(`#l${S.borrador.lineas.length - 1}-concepto`).focus(); },
  'quitar-linea': i => { S.borrador.lineas.splice(+i, 1); S.errores = {}; S.sucio = true; pintarFormulario(); $('[data-act="agregar-linea"]').focus(); },
  tema: () => { const r = document.documentElement; r.dataset.theme = r.dataset.theme === 'dark' ? 'light' : 'dark'; marcarPreferencias(); },
  animacion: () => { document.body.dataset.mov = document.body.dataset.mov === 'no' ? 'si' : 'no'; marcarPreferencias(); }
};
function marcarPreferencias() {
  $('[data-act="tema"]')?.setAttribute('aria-pressed', document.documentElement.dataset.theme === 'dark');
  $('[data-act="animacion"]')?.setAttribute('aria-pressed', document.body.dataset.mov === 'no');
}
document.addEventListener('click', e => {
  if (e.target === dlg || e.target === dlgAlertas) return cerrarDialogos(); // clic en el fondo
  const enlaceError = e.target.closest('#resumen-errores a');
  if (enlaceError) { e.preventDefault(); return $(enlaceError.getAttribute('href')).focus(); }
  const b = e.target.closest('[data-act]'); if (b) ACCIONES[b.dataset.act]?.(b.dataset.id, b);
});
document.addEventListener('submit', e => {
  e.preventDefault();
  ({ 'form-acceso': () => iniciar(new FormData(e.target).get('perfil')), 'form-op': enviarFormulario, 'form-decision': () => confirmarDecision(e.target), 'form-reasignar': () => confirmarReasignar(e.target) })[e.target.id]?.();
});
document.addEventListener('input', e => {
  const t = e.target, d = S.borrador;
  if (t.name === 'perfil') $('#acc-usuario').value = nombre(t.value).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(' ', '.');
  if (t.dataset.filtro === 'q') { S.filtros.q = t.value; pintar($('#resultados'), tablaOps()); }
  else if (t.dataset.filtro) { S.filtros[t.dataset.filtro] = t.value; pintarTodo(); }
  else if ('orden' in t.dataset) { S.orden = t.value; pintarTodo(); }
  else if ('porpagina' in t.dataset) { Object.assign(S.pag, { por: +t.value, n: 1 }); pintar($('#resultados'), tablaOps()); }
  else if (t.dataset.hist) { S.hist[t.dataset.hist] = t.value; pintar($('#movimientos'), filasHistorico()); }
  else if (t.id === 'demo-usuario') { if (S.vista === 'operacion') guardarAlSalir(); S.usuario = t.value; S.borrador = null; S.vista = esJefe() ? 'tablero' : 'bandeja'; Object.assign(S.filtros, FILTROS_VACIOS); pintarTodo(); window.scrollTo(0, 0); }
  if (!d || S.vista !== 'operacion') return;
  if ('resultado' in t.dataset) { d.resultado = t.value; S.errores = {}; return pintarFormulario(); }
  if ('soporte' in t.dataset) { d.soporte = [...t.files].map(f => f.name).join(', '); S.sucio = true; return pintarFormulario(); }
  const k = t.dataset.campo; if (!k) return;
  S.sucio = true;
  const m = k.match(/^(\d+)\.(\w+)$/);
  if (m) d.lineas[+m[1]][m[2]] = t.value; else d[k] = t.value;
  delete S.errores[t.id];
  if (k === 'negocio') d.lineas.forEach(l => { if (!NEGOCIOS[d.negocio]?.cc.includes(l.cc)) l.cc = ''; });
  if (k === 'negocio' || k === 'proveedor') d.cuentaOrigen = d.cuentaBen = '';
  if ((k === 'proveedor' || k === 'fEmision') && PROVEEDORES[d.proveedor] && d.fEmision) { d.fVenc = sumarDias(d.fEmision, PROVEEDORES[d.proveedor].plazo); if ($('#fVenc')) $('#fVenc').value = d.fVenc; }
  if (k === 'cuentaOrigen' || k === 'cuentaBen') sugerirMedio(d);
  if ('repinta' in t.dataset) pintarFormulario(); else $('#liquidacion').innerHTML = resumenLiquidacion(d);
});
$('#riel-marca').addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') desplegarMenu(true); });
$('.riel').addEventListener('pointerleave', () => desplegarMenu(false));
$('#riel-marca').addEventListener('click', () => { S.menuFijo = !S.menuFijo; desplegarMenu(S.menuFijo); });
// Pestañas con flechas, como recomienda el patrón ARIA
document.addEventListener('keydown', e => {
  if (e.target.getAttribute?.('role') !== 'tab') return;
  const l = $$('[role="tab"]', dlg), i = l.indexOf(e.target), n = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: l.length - 1 }[e.key];
  if (n !== undefined) { e.preventDefault(); l[(n + l.length) % l.length].click(); }
});
// Un minuto real es un minuto simulado
setInterval(() => { if (S.usuario && !$('#app').hidden) avanzar(1); }, 60000);
// Acceso directo para presentaciones: index.html?perfil=emoreno
const directo = new URLSearchParams(location.search).get('perfil');
if (USUARIOS[directo]) iniciar(directo);
