/* ==========================================================
   CASE STUDY — rediseño claro (páginas de detalle)
   · reveal al hacer scroll
   · año dinámico + estado del nav
   · riel de progreso de lectura (borde izquierdo)
   No incluye partículas ni fondos oscuros.
   ========================================================== */
(function(){
'use strict';

	/* ---------- Reveal al hacer scroll ---------- */
	if('IntersectionObserver' in window){
		var io = new IntersectionObserver(function(entries){
			entries.forEach(function(e){ if(e.isIntersecting){ e.target.classList.add('in'); io.unobserve(e.target); } });
		}, { threshold:.1, rootMargin:'0px 0px -8% 0px' });
		document.querySelectorAll('.reveal').forEach(function(el){ io.observe(el); });
	} else {
		document.querySelectorAll('.reveal').forEach(function(el){ el.classList.add('in'); });
	}

	/* ---------- Año dinámico en el pie ---------- */
	(function(){
		var y = new Date().getFullYear();
		document.querySelectorAll('.js-year').forEach(function(el){ el.textContent = y; });
	})();

	/* ---------- Nav: borde/sombra al hacer scroll ---------- */
	var nav = document.querySelector('.nav');

	/* ---------- Riel de progreso de lectura ---------- */
	var fill = document.getElementById('progFill');

	var ticking = false;
	function update(){
		ticking = false;
		var st = window.pageYOffset || document.documentElement.scrollTop || 0;

		if(nav){ nav.classList.toggle('scrolled', st > 8); }

		if(fill){
			var doc = document.documentElement;
			var max = (doc.scrollHeight - window.innerHeight);
			var p = max > 0 ? (st / max) : 0;
			if(p < 0) p = 0; else if(p > 1) p = 1;
			fill.style.height = (p * 100) + '%';
		}
	}
	function onScroll(){ if(!ticking){ ticking = true; window.requestAnimationFrame(update); } }

	update();
	window.addEventListener('scroll', onScroll, { passive:true });
	window.addEventListener('resize', onScroll, { passive:true });
	window.addEventListener('load', update);

})();
