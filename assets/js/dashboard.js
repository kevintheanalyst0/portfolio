/* ==========================================================
   Dashboard — comportamiento exclusivo de index.html
   ========================================================== */
(function () {
	"use strict";

	/* Marquee: duplica el contenido de cada pista para que el
	   desplazamiento del -50% cierre el ciclo sin salto. */
	function seedMarquees() {
		document.querySelectorAll(".mq-track").forEach(function (track) {
			if (track.dataset.seeded === "1") return;
			var items = Array.prototype.slice.call(track.children);
			if (!items.length) return;
			items.forEach(function (el) {
				var clone = el.cloneNode(true);
				clone.setAttribute("aria-hidden", "true");
				clone.removeAttribute("id");
				track.appendChild(clone);
			});
			track.dataset.seeded = "1";
		});
	}

	/* Cortina de marca de Bramvel: se activa solo al pulsar ese enlace
	   específico, reproduce su animación y solo entonces navega. */
	function wireBramvelVeil() {
		var link = document.getElementById("bramvelLink");
		var veil = document.getElementById("bveil");
		if (!link || !veil) return;

		var reduced = window.matchMedia("(prefers-reduced-motion: reduce)");

		link.addEventListener("click", function (e) {
			if (e.defaultPrevented || e.button !== 0) return;
			if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
			e.preventDefault();

			var href = link.href;
			if (reduced.matches) { location.href = href; return; }

			veil.classList.add("is-active");
			setTimeout(function () { location.href = href; }, 1250);
		});

		window.addEventListener("pageshow", function (e) {
			if (e.persisted) veil.classList.remove("is-active");
		});
	}

	function init() {
		seedMarquees();
		wireBramvelVeil();
	}

	if (document.readyState === "loading") {
		document.addEventListener("DOMContentLoaded", init);
	} else {
		init();
	}
})();
