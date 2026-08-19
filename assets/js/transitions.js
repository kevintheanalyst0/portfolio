/* ==========================================================
   Transiciones entre páginas — compartido por todo el sitio.
   Al pulsar un enlace interno la cortina (#veil) vuelve a
   cubrir la pantalla y sólo entonces se navega. La página
   destino trae su propia cortina, que se retira sola al cargar
   (o con el wordmark si es index.html).
   ========================================================== */
(function () {
	"use strict";

	function wireTransitions() {
		var veil = document.getElementById("veil");
		if (!veil) return;

		var reduced = window.matchMedia("(prefers-reduced-motion: reduce)");

		document.addEventListener("click", function (e) {
			if (reduced.matches) return;
			if (e.defaultPrevented || e.button !== 0) return;
			if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;

			var a = e.target.closest("a[href]");
			if (!a || a.target === "_blank" || a.hasAttribute("download")) return;

			var url;
			try { url = new URL(a.href, location.href); } catch (err) { return; }

			// Deja pasar mailto:, tel: y dominios externos.
			if (/^(mailto|tel|sms|javascript|data|blob):$/i.test(url.protocol)) return;
			if (url.origin !== location.origin) return;
			if (url.href === location.href) return;

			e.preventDefault();
			veil.classList.add("is-leaving");

			var done = false;
			var go = function () { location.href = url.href; };
			veil.addEventListener("animationend", function handler(ev) {
				if (ev.animationName !== "veil-cover" || done) return;
				done = true;
				veil.removeEventListener("animationend", handler);
				go();
			});
			// Red de seguridad por si el evento no llega
			setTimeout(function () { if (!done) { done = true; go(); } }, 650);
		});

		// Vuelta con el botón atrás: la cortina no debe quedar cubriendo.
		window.addEventListener("pageshow", function (e) {
			if (e.persisted) veil.classList.remove("is-leaving");
		});
	}

	if (document.readyState === "loading") {
		document.addEventListener("DOMContentLoaded", wireTransitions);
	} else {
		wireTransitions();
	}
})();
