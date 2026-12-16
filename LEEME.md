# ORION · Pago a proveedores (maqueta funcional)

Abra `index.html` en el navegador. No necesita instalación. Con internet carga la tipografía Poppins.

Acceso directo por perfil: agregue `?perfil=emoreno` (jefe), `mcastro` (analista), `lgomez` (autorizadora) o `jrios` (tesorero).

## Recorrido sugerido para la demo
1. Entre como **Jefe de operaciones**. El tablero muestra etapas, vencimientos, carga y lo urgente.
2. Pulse **+10 min** en la barra superior: una operación pasa a crítica y aparece el aviso.
3. En "Carga por persona", use **Repartir** con Mariana Ruiz.
4. Cambie a **Marcela Castro** y cree una **Nueva operación**; "Leer XML de ejemplo" llena la factura.
5. Cambie a quien recibió el complemento y envíe a autorización.
6. Autorice con **Laura Gómez** y con **Edgar Moreno**.
7. Con **Julián Ríos** o **Natalia Soto**, confirme el pago.

## Tiempo real
- La barra flotante muestra **En línea**. Cada 20 segundos una persona simulada del equipo avanza una operación (hasta 8 por recorrido) y la pantalla se actualiza sola.
- **Sin conexión**, en la barra de demo, muestra cómo avisa la plataforma si se cae la red.
- El asistente Orión se arrastra a cualquier esquina y acepta consultas escritas, por ejemplo "PAG-000131", "¿qué tiene Mariana?", "pagos de Andina" o "¿cuánto falta para el cierre?". Las respuestas son simuladas con los datos de la maqueta; no hay un modelo de IA conectado.

## Dónde ajustar
- Ritmo de la actividad en vivo: `LATIDO`, `EVENTO_CADA` y `MAX_EVENTOS` en `js/app.js`.
- Textos del carrusel: `index.html`. Tiempo por lámina: `CADA` en `js/acceso.js`.
- Respuestas de Orión: `responder` en `js/orion.js`.
- Operaciones de días anteriores (para el paginado): `sembrarArchivo` en `js/app.js`.
- Plazos y alertas: constante `SLA` en `js/datos.js`.
- Datos de ejemplo, usuarios y tarifas: `js/datos.js`.
- Colores y espacios: `:root` en `style.css`.

Los datos son ficticios, los correos y el banco están simulados, y todo se reinicia al recargar.
