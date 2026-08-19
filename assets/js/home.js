/* ==========================================================
   HOME — rediseño claro (index.html únicamente)
   Solo lo que la nueva home necesita:
   · reveal al hacer scroll
   · año dinámico + estado del nav
   · partículas del hero (misma onda, recoloreada para fondo claro)
   · línea curva animada de "How I work"
   No incluye raíz, malla ni fondo oscuro (eran de la versión oscura).
   ========================================================== */
(function(){
'use strict';

	var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

	/* ---------- Reveal al hacer scroll ---------- */
	if('IntersectionObserver' in window){
		var io = new IntersectionObserver(function(entries){
			entries.forEach(function(e){ if(e.isIntersecting){ e.target.classList.add('in'); io.unobserve(e.target); } });
		}, { threshold:.12, rootMargin:'0px 0px -8% 0px' });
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
	(function(){
		var nav = document.querySelector('.nav');
		if(!nav) return;
		function onScroll(){ nav.classList.toggle('scrolled', window.scrollY > 8); }
		onScroll();
		window.addEventListener('scroll', onScroll, { passive:true });
	})();

	/* ==========================================================
	   PARTÍCULAS DEL HERO — misma onda que antes, en claro
	   ========================================================== */
	(function(){
		var canvas = document.getElementById('heroParticles');
		if(!canvas) return;
		var ctx = canvas.getContext('2d');
		var dpr = Math.min(window.devicePixelRatio || 1, 2);
		var W = 0, H = 0;
		var TAU = Math.PI*2;

		var N = 1100, COLS = 110, ROWS = Math.ceil(N/COLS);
		var P = [0,0,0], PT = {x:0,y:0,d:0,sc:1};

		/* Forma de cinta ondulante, normalizada (-1..1) — idéntica al original */
		function ribbon(i, t, o){
			var col = i % COLS, row = (i-col)/COLS;
			var u = col/COLS, w = (row/ROWS - 0.5);
			var tw = u*TAU*1.5 + t*0.5;
			o[0] = (u-0.5)*2.0 + w*0.5*Math.cos(tw);
			o[1] = Math.sin(u*TAU*2 + t)*0.42 + w*0.5*Math.sin(tw)*0.4;
			o[2] = Math.sin(u*TAU*1.3 + t*0.7)*0.42 + w*0.5*Math.sin(tw);
		}
		/* Proyección 3D → 2D — idéntica al original */
		function project(o, cx, cy, R, ang, out){
			var ca = Math.cos(ang), sa = Math.sin(ang);
			var ct = Math.cos(0.34), st = Math.sin(0.34);
			var rx = o[0]*ca - o[2]*sa, rz = o[0]*sa + o[2]*ca;
			var ry = o[1]*ct - rz*st, rz2 = o[1]*st + rz*ct;
			var sc = 3.2/(3.2+rz2);
			out.x = cx + rx*R*sc; out.y = cy + ry*R*sc;
			out.d = (rz2+1.5)/3; out.sc = sc;
		}

		function resize(){
			var rect = canvas.getBoundingClientRect();
			W = Math.max(1, rect.width); H = Math.max(1, rect.height);
			canvas.width = W*dpr; canvas.height = H*dpr;
			ctx.setTransform(dpr,0,0,dpr,0,0);
		}

		var t = 0;
		function frame(){
			ctx.clearRect(0,0,W,H);
			var cx = W*0.52, cy = H*0.5;
			var R  = Math.min(W*0.40, H*0.60);
			var ang = reduced ? 0.6 : t*0.10;

			for(var i=0;i<N;i++){
				ribbon(i, t*0.55, P);
				project(P, cx, cy, R, ang, PT);
				var d = PT.d;                                   // ~0.17 (frente) .. 0.83 (fondo)
				var a = Math.max(0.05, (1 - d*0.92)) * 0.60;    // más opaco al frente
				var size = Math.max(0.55, (1.55 - d*0.9)) * PT.sc;
				// violeta que se aclara hacia el fondo
				var g = Math.round(92 + d*80);
				var b = 255;
				var r = Math.round(124 + d*40);
				ctx.beginPath();
				ctx.arc(PT.x, PT.y, size, 0, TAU);
				ctx.fillStyle = 'rgba('+r+','+g+','+b+','+a.toFixed(3)+')';
				ctx.fill();
			}
			if(!reduced) t += 1/60;
			raf = requestAnimationFrame(frame);
		}

		var raf = 0;
		function start(){ cancelAnimationFrame(raf); resize(); raf = requestAnimationFrame(frame); }
		// pequeño retardo para que el layout tenga tamaño definitivo
		if(document.readyState === 'complete') start();
		else window.addEventListener('load', start);
		setTimeout(start, 60);
		window.addEventListener('resize', function(){ resize(); });
	})();

	/* ==========================================================
	   HOW I WORK — la ondulación con sus 4 puntos y números
	   (misma curva y tiempos que el original)
	   ========================================================== */
	(function(){
		var wrap  = document.getElementById('processLine');
		var steps = document.getElementById('steps');
		if(!wrap || !steps) return;
		var base = document.getElementById('plineBase');
		var lit  = document.getElementById('plineLit');
		var trav = document.getElementById('ptraveler');
		var dots = [].slice.call(wrap.querySelectorAll('.pdot'));
		var nums = [].slice.call(wrap.querySelectorAll('.pnum'));
		var cols = [].slice.call(steps.querySelectorAll('.pstep'));

		function wy(x){ return 60 + 26*Math.sin(2*Math.PI*1.35*x/1000 + 0.35); }

		(function buildPath(){
			var pts = [];
			for(var x=15;x<=985;x+=10) pts.push({x:x,y:wy(x)});
			var d = 'M '+pts[0].x+','+pts[0].y.toFixed(1);
			for(var i=1;i<pts.length-1;i++){
				var mx=(pts[i].x+pts[i+1].x)/2, my=(pts[i].y+pts[i+1].y)/2;
				d += ' Q '+pts[i].x+','+pts[i].y.toFixed(1)+' '+mx+','+my.toFixed(1);
			}
			d += ' L '+pts[pts.length-1].x+','+pts[pts.length-1].y.toFixed(1);
			base.setAttribute('d', d);
			lit.setAttribute('d', d);
		})();

		var DOT_X = [12.5, 37.5, 62.5, 87.5];
		DOT_X.forEach(function(p, i){
			var yFrac = wy(p/100*1000)/120;
			if(dots[i]){ dots[i].style.left = p + '%'; dots[i].style.top = (yFrac*100) + '%'; }
			if(nums[i]){ nums[i].style.left = p + '%'; nums[i].style.top = (yFrac*100) + '%'; }
		});

		var total = lit.getTotalLength();
		lit.style.strokeDasharray = total;
		lit.style.strokeDashoffset = total;
		var stepAt = DOT_X.map(function(p){ return p/100; });
		var startedAt = 0, playing = false, done = false;

		function apply(p){
			lit.style.strokeDashoffset = total*(1-p);
			var pt = lit.getPointAtLength(total*p);
			trav.style.left = (pt.x/1000*100) + '%';
			trav.style.top  = (pt.y/120*100) + '%';
			wrap.classList.toggle('armed', p > 0.01 && p < 0.995);
			stepAt.forEach(function(sp, i){
				var on = p >= sp - 0.02;
				if(dots[i]) dots[i].classList.toggle('on', on);
				if(nums[i]) nums[i].classList.toggle('on', on);
				if(cols[i]) cols[i].classList.toggle('on', on);
			});
		}

		function tick(ts){
			if(!playing) return;
			if(!startedAt) startedAt = ts;
			var u = Math.min(1, (ts - startedAt)/7000);
			var e = u<0.5 ? 2*u*u : 1-Math.pow(-2*u+2,2)/2;
			apply(e);
			if(u < 1) requestAnimationFrame(tick);
			else { playing = false; done = true; }
		}

		apply(0);
		if(reduced){ apply(1); done = true; }
		else if('IntersectionObserver' in window){
			var io2 = new IntersectionObserver(function(en){
				if(en[0].isIntersecting && !done && !playing){
					playing = true; startedAt = 0; requestAnimationFrame(tick);
				}
			}, { threshold:0.35 });
			io2.observe(wrap);
		} else { apply(1); done = true; }
	})();

})();
