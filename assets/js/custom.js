/*
	custom.js — Portfolio Kevin Castillo
	Toda la lógica propia del sitio (fuera del template Massively).

	Contenido:
	  1. Animación de tipeo de código  (reemplaza 7 scripts duplicados)
	  2. Botones "corner glow"
	  3. Reveal al hacer scroll
	  4. Crossfade del video de fondo
	  5. Teaser de contacto / footer
	  6. Alineación del proyecto destacado
	  7. Arreglos varios
*/
(function () {
	'use strict';

	var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;


	/* ==========================================================
	   1. ANIMACIÓN DE TIPEO DE CÓDIGO  (reescrita desde cero)
	   ----------------------------------------------------------
	   En el HTML cada bloque es:
	     <pre class="code-typing" data-lang="sql"><code>SELECT ...</code></pre>
	   El código va dentro del <code>, así que si el JS falla, igual se ve.
	   data-lang elige el resaltado: "sql", "dax" o "tableau".
	   data-speed (opcional) = milisegundos por carácter (por defecto 12).
	   ========================================================== */

	// Palabras clave y funciones por lenguaje, para colorear.
	var LANGS = {
		sql: {
			fn: /\b(TIMESTAMPDIFF|SUBSTRING_INDEX|FIRST_VALUE|CONVERT|REPLACE|CONCAT|COUNT|TRIM|MIN|MAX|SUM)\b/gi,
			kw: /\b(SELECT|FROM|INNER JOIN|LEFT JOIN|RIGHT JOIN|FULL JOIN|OUTER|JOIN|GROUP BY|ORDER BY|ALTER TABLE|ADD COLUMN|CREATE TABLE|UNSIGNED|DISTINCT|UPDATE|UNION|WHEN|THEN|ELSE|CASE|OVER|NULL|SET|INT|AS|ON)\b/gi,
			upper: true
		},
		dax: {
			fn: /\b(SELECTEDVALUE|ALLSELECTED|CALCULATE|ROUND|FILTER|SWITCH|MAX|SUM)\b/gi,
			kw: /\b(VAR|RETURN|TRUE|FALSE|IF|AND|OR)\b/gi,
			upper: false
		},
		tableau: {
			fn: /\b(DATEDIFF|ISNULL|TODAY)\b/gi,
			kw: /\b(IF|THEN|ELSE|END)\b/gi,
			upper: true
		}
	};

	function escapeHTML(s) {
		return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
	}

	// Colorea el código. Protege comentarios, strings y campos [x] antes
	// de tocar palabras clave/funciones/números, para no romperlos.
	function highlight(code, langName) {
		var lang = LANGS[langName] || LANGS.sql;
		var s = escapeHTML(code);
		var slots = [];

		// Guarda un fragmento ya coloreado y deja una marca (sin dígitos).
		function stash(html) {
			slots.push(html);
			return '\uE000' + String.fromCharCode(0xE100 + slots.length - 1) + '\uE000';
		}

		s = s.replace(/\/\*[\s\S]*?\*\/|--[^\n]*/g, function (m) {
			return stash('<span class="com">' + m + '</span>');
		});
		s = s.replace(/'[^']*'|"[^"]*"/g, function (m) {
			return stash('<span class="str">' + m + '</span>');
		});
		s = s.replace(/\[[^\]]+\]/g, function (m) {
			return stash('<span class="var">' + m + '</span>');
		});

		s = s.replace(lang.fn, function (m) { return '<span class="fn">' + m + '</span>'; });
		s = s.replace(lang.kw, function (m) {
			return '<span class="kw">' + (lang.upper ? m.toUpperCase() : m) + '</span>';
		});
		s = s.replace(/\b\d+(\.\d+)?\b/g, function (m) { return '<span class="num">' + m + '</span>'; });

		return s.replace(/\uE000([\uE100-\uE1FF])\uE000/g, function (_, ch) {
			return slots[ch.charCodeAt(0) - 0xE100];
		});
	}

	function initCodeTyping() {
		var blocks = document.querySelectorAll('pre.code-typing[data-lang]');

		Array.prototype.forEach.call(blocks, function (pre, blockIdx) {
			var codeEl = pre.querySelector('code') || pre;
			var lang = pre.getAttribute('data-lang');
			var speed = parseInt(pre.getAttribute('data-speed'), 10) || 12;

			// Texto original (recortando saltos sobrantes al inicio/fin).
			var code = (codeEl.textContent || '').replace(/^\n+/, '').replace(/\s+$/, '');
			if (!code) { return; }

			// Sin animación (accesibilidad): mostrar coloreado y salir.
			if (reducedMotion) {
				codeEl.innerHTML = highlight(code, lang);
				return;
			}

			/* Ajustar el tamaño de letra para que la línea más larga quepa
			   a lo ancho, sin barra de desplazamiento horizontal. Se hace con
			   el código completo puesto, comparando el ancho real del contenido
			   con el ancho disponible del bloque. */
			function fitWidth() {
				pre.style.fontSize = '';           // partir del tamaño base del CSS
				codeEl.innerHTML = highlight(code, lang);

				var cs = window.getComputedStyle(pre);
				var padX = (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0);
				var disponible = pre.clientWidth - padX;
				if (disponible <= 0) { return; }

				var contenido = codeEl.scrollWidth;      // ancho real del texto
				if (contenido <= disponible) { return; } // ya cabe: no tocar nada

				var base = parseFloat(cs.fontSize) || 15;
				var nuevo = Math.floor(base * (disponible / contenido) * 100) / 100;
				nuevo = Math.max(nuevo, 9);              // no bajar de 9px (legibilidad)
				pre.style.setProperty('font-size', nuevo + 'px', 'important');
			}

			fitWidth();

			// Reservar la altura ahora (con el tamaño ya ajustado), para que el
			// bloque no cambie de tamaño mientras se escribe.
			var h = pre.offsetHeight;
			if (h > 0) { pre.style.minHeight = h + 'px'; }

			// Empezar vacío.
			codeEl.textContent = '';

			// Rehacer el ajuste si cambia el ancho de la ventana.
			window.addEventListener('resize', function () {
				pre.style.minHeight = '';
				fitWidth();
				var nh = pre.offsetHeight;
				if (nh > 0) { pre.style.minHeight = nh + 'px'; }
				if (typed) { codeEl.innerHTML = highlight(code, lang); }
			});

			var typed = false;
			function type() {
				if (typed) { return; }
				typed = true;
				var i = 0;
				(function step() {
					codeEl.innerHTML = highlight(code.slice(0, i), lang) +
						(i < code.length ? '<span class="caret"></span>' : '');
					if (i < code.length) {
						i++;
						setTimeout(step, speed);
					}
				})();
			}

			// Arrancar cuando el bloque esté a la vista. Dos vías por si una
			// falla: IntersectionObserver + comprobación manual al hacer scroll.
			function visible() {
				var r = pre.getBoundingClientRect();
				var vh = window.innerHeight || document.documentElement.clientHeight;
				return r.top < vh && r.bottom > 0;
			}
			function maybe() {
				if (!typed && visible()) {
					type();
					window.removeEventListener('scroll', maybe);
				}
			}

			if ('IntersectionObserver' in window) {
				var io = new IntersectionObserver(function (entries) {
					if (entries[0].isIntersecting) { type(); io.disconnect(); }
				});
				io.observe(pre);
			}
			window.addEventListener('scroll', maybe, { passive: true });
			maybe(); // por si ya está visible al cargar
		});
	}


	/* ==========================================================
	   2. BOTONES "CORNER GLOW"
	   ----------------------------------------------------------
	   Solo en la home. En las páginas de detalle el botón
	   "Back to Home" debe conservar el marco oscuro del template.
	   ========================================================== */
	function initCornerGlow() {
		if (!document.body.classList.contains('home')) { return; }
		var buttons = document.querySelectorAll('.actions.special a.button');
		Array.prototype.forEach.call(buttons, function (a) {
			if (a.getAttribute('aria-disabled') === 'true') { return; }
			a.classList.add('button--cornerglow');
			if (!a.querySelector('.cg')) {
				var cg = document.createElement('span');
				cg.className = 'cg';
				cg.setAttribute('aria-hidden', 'true');
				a.insertBefore(cg, a.firstChild);
			}
		});
	}

	/* ==========================================================
	   3. REVEAL AL HACER SCROLL
	   ========================================================== */
	function initScrollReveal() {
		if (reducedMotion) { return; }
		var items = document.querySelectorAll(
			'#featured-projects-heading, #factory-costs, .posts > article, #ai-portfolio'
		);
		if (!items.length) { return; }

		Array.prototype.forEach.call(items, function (el, i) {
			el.classList.add('reveal');
			el.style.setProperty('--stagger', (i * 90) + 'ms');
		});

		var io = new IntersectionObserver(function (entries) {
			entries.forEach(function (entry) {
				entry.target.classList.toggle('is-visible', entry.isIntersecting);
			});
		}, { root: null, rootMargin: '15% 0px 15% 0px', threshold: 0.08 });

		Array.prototype.forEach.call(items, function (el) { io.observe(el); });
	}

	/* ==========================================================
	   4. CROSSFADE DEL VIDEO DE FONDO  (variable CSS --scene)
	   ========================================================== */
	function initSceneCrossfade() {
		var trigger = document.getElementById('hero-arrow');
		if (!trigger) { return; }

		var blend = 280;
		var startY = 0;

		function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }

		function onScroll() {
			var t = clamp((window.scrollY - startY) / blend, 0, 1);
			document.documentElement.style.setProperty('--scene', t.toFixed(3));
			document.body.classList.toggle('stage-projects', t >= 0.5);
		}

		function recalc() {
			var rect = trigger.getBoundingClientRect();
			startY = window.scrollY + rect.top - window.innerHeight * 0.35;
			onScroll();
		}

		window.addEventListener('scroll', onScroll, { passive: true });
		window.addEventListener('resize', recalc);
		window.addEventListener('orientationchange', recalc);
		recalc();
	}

	/* ==========================================================
	   5. TEASER DE CONTACTO -> REVELA EL FOOTER
	   ========================================================== */
	function initContactTeaser() {
		var teaser = document.getElementById('contact-teaser');
		var footer = document.getElementById('footer');
		var copy = document.getElementById('copyright');
		if (!teaser || !footer) { return; }

		footer.classList.add('contact-hidden');
		if (copy) { copy.classList.add('contact-hidden'); }

		function reveal(e) {
			if (e) { e.preventDefault(); }
			teaser.classList.add('active');
			setTimeout(function () { teaser.classList.add('fade-out'); }, 550);
			setTimeout(function () {
				footer.classList.remove('contact-hidden');
				if (copy) { copy.classList.remove('contact-hidden'); }
				footer.scrollIntoView({ behavior: 'smooth', block: 'start' });
				footer.classList.add('revealed-flash');
				setTimeout(function () { footer.classList.remove('revealed-flash'); }, 1000);
			}, 750);
		}

		teaser.addEventListener('click', reveal);
		// accesible por teclado
		teaser.setAttribute('role', 'button');
		teaser.setAttribute('tabindex', '0');
		teaser.addEventListener('keydown', function (e) {
			if (e.key === 'Enter' || e.key === ' ') { reveal(e); }
		});
	}

	/* ==========================================================
	   6. ALINEAR EL PROYECTO DESTACADO CON LA GRILLA DE POSTS
	   ========================================================== */
	function alignFeaturedToPosts() {
		var posts = document.querySelector('#main > .posts');
		var featured = document.getElementById('factory-costs');
		if (!posts || !featured) { return; }

		featured.style.removeProperty('width');
		featured.style.removeProperty('margin-left');
		featured.style.removeProperty('margin-right');

		var s = getComputedStyle(posts);
		featured.style.setProperty('margin-left', s.marginLeft, 'important');
		featured.style.setProperty('margin-right', s.marginRight, 'important');
		featured.style.setProperty('width', 'auto', 'important');
	}

	function initFeaturedAlign() {
		if (!document.getElementById('factory-costs')) { return; }
		['load', 'resize', 'orientationchange'].forEach(function (e) {
			window.addEventListener(e, alignFeaturedToPosts);
		});
		alignFeaturedToPosts();
		setTimeout(alignFeaturedToPosts, 300);
		setTimeout(alignFeaturedToPosts, 900);
	}

	/* ==========================================================
	   7. ARREGLOS VARIOS
	   ========================================================== */

	// El tema reescribe el padding del intro al terminar de cargar.
	function fixIntroPadding() {
		var intro = document.getElementById('intro');
		if (intro) {
			intro.style.setProperty('padding', 'clamp(1rem, 6vh, 2.75rem) 0 0 0', 'important');
		}
	}

	// El template inyecta un botón "Menu" en móvil. En las páginas de
	// detalle el nav está vacío, así que abriría un panel en blanco.
	function hideEmptyNavToggle() {
		var nav = document.getElementById('nav');
		var toggle = document.getElementById('navPanelToggle');
		if (!toggle) { return; }
		var hasLinks = nav && nav.querySelector('a');
		if (!hasLinks) { toggle.style.display = 'none'; }
	}

	/* ========================================================== */

	function init() {
		initCodeTyping();
		initCornerGlow();
		initScrollReveal();
		initSceneCrossfade();
		initContactTeaser();
		initFeaturedAlign();
	}

	if (document.readyState === 'loading') {
		document.addEventListener('DOMContentLoaded', init);
	} else {
		init();
	}

	window.addEventListener('load', function () {
		fixIntroPadding();
		// el template crea #navPanelToggle en load; esperamos un tick
		setTimeout(hideEmptyNavToggle, 0);
	});

})();
