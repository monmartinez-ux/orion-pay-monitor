/* ==========================================================================
   ORION · Carrusel del acceso
   Avanza solo cada 7 s. Se detiene con el botón de pausa, al pasar el cursor,
   al enfocar sus controles o si el equipo pide menos movimiento.
   ========================================================================== */
'use strict';
(() => {
  const raiz = document.getElementById('carrusel');
  const diapositivas = [...raiz.querySelectorAll('.diapositiva')], puntos = raiz.querySelector('.carrusel__puntos'), pausa = raiz.querySelector('[data-carrusel="pausa"]');
  const CADA = 7000; // si cambia, ajuste también la animación "llenar" en style.css
  let actual = 0, detenido = matchMedia('(prefers-reduced-motion: reduce)').matches, reloj = 0;

  puntos.innerHTML = diapositivas.map((d, i) => `<button type="button" data-carrusel="${i}" aria-label="Ver ${i + 1} de ${diapositivas.length}: ${d.querySelector('h2').textContent}"><i></i></button>`).join('');

  function mostrarDiapositiva(i) {
    actual = (i + diapositivas.length) % diapositivas.length;
    diapositivas.forEach((d, k) => { d.classList.toggle('activa', k === actual); d.setAttribute('aria-hidden', k !== actual); });
    [...puntos.children].forEach((p, k) => p.setAttribute('aria-current', k === actual));
    programar();
  }
  const enUso = () => raiz.matches(':hover') || raiz.contains(document.activeElement);
  function programar() {
    clearTimeout(reloj);
    const corre = !detenido && !enUso();
    raiz.dataset.corre = corre;
    raiz.querySelector('.carrusel__vista').setAttribute('aria-live', corre ? 'off' : 'polite');
    if (corre) reloj = setTimeout(() => mostrarDiapositiva(document.getElementById('acceso').hidden ? actual : actual + 1), CADA);
  }
  function marcarPausa() {
    pausa.setAttribute('aria-label', detenido ? 'Reproducir presentación' : 'Pausar presentación');
    pausa.querySelector('use').setAttribute('href', detenido ? '#i-reproducir' : '#i-pausa');
  }
  raiz.addEventListener('click', e => {
    const b = e.target.closest('[data-carrusel]'); if (!b) return;
    const k = b.dataset.carrusel;
    if (k === 'pausa') { detenido = !detenido; marcarPausa(); programar(); }
    else mostrarDiapositiva(k === 'antes' ? actual - 1 : k === 'despues' ? actual + 1 : +k);
  });
  ['mouseenter', 'mouseleave', 'focusin'].forEach(t => raiz.addEventListener(t, programar));
  raiz.addEventListener('focusout', () => setTimeout(programar));
  marcarPausa(); mostrarDiapositiva(0);
})();
