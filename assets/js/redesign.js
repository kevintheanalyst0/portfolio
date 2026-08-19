/* ==========================================================
   REDISEÑO — index.html
   Raíz, cubos de herramientas, línea de proceso, partículas,
   fondo y efectos de cursor.
   ========================================================== */
(function(){
'use strict';

		// Reveal al hacer scroll
		if ('IntersectionObserver' in window) {
			var io = new IntersectionObserver(function(entries){
				entries.forEach(function(e){ if(e.isIntersecting){ e.target.classList.add('in'); io.unobserve(e.target); } });
			}, { threshold:.15 });
			document.querySelectorAll('.reveal').forEach(function(el){ io.observe(el); });
		} else {
			document.querySelectorAll('.reveal').forEach(function(el){ el.classList.add('in'); });
		}

		// ===== Año dinámico en el pie (evita "© 2025" caducado) =====
		(function(){
			var y = new Date().getFullYear();
			document.querySelectorAll('.js-year').forEach(function(el){ el.textContent = y; });
		})();

		// ===== Barrido de los divisores: UNA sola vez al entrar en viewport =====
		(function(){
			var dividers = document.querySelectorAll('.divider');
			if(!dividers.length) return;
			var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
			if(reduced) return;
			if('IntersectionObserver' in window){
				var io = new IntersectionObserver(function(entries){
					entries.forEach(function(e){
						if(e.isIntersecting){ e.target.classList.add('swept'); io.unobserve(e.target); }
					});
				}, { threshold:.6 });
				dividers.forEach(function(el){ io.observe(el); });
			}
		})();

		// ===== Partículas flotando en la sección de detalle =====
		(function(){
			var canvas = document.getElementById('particles');
			if(!canvas) return;
			var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
			if(reduced) return;
			var ctx = canvas.getContext('2d');
			var section = canvas.closest('section');
			var parts = [];

			function resize(){
				canvas.width = section.offsetWidth;
				canvas.height = section.offsetHeight;
				var count = Math.min(60, Math.floor(canvas.width * canvas.height / 26000));
				parts = [];
				for(var i=0;i<count;i++){
					parts.push({
						x: Math.random()*canvas.width,
						y: Math.random()*canvas.height,
						r: Math.random()*1.6 + 0.4,
						vy: -(Math.random()*0.25 + 0.05),
						vx: (Math.random()-0.5)*0.15,
						a: Math.random()*0.4 + 0.1
					});
				}
			}

			function draw(){
				ctx.clearRect(0,0,canvas.width,canvas.height);
				for(var i=0;i<parts.length;i++){
					var p = parts[i];
					p.y += p.vy; p.x += p.vx;
					if(p.y < -5){ p.y = canvas.height + 5; p.x = Math.random()*canvas.width; }
					if(p.x < -5) p.x = canvas.width+5;
					if(p.x > canvas.width+5) p.x = -5;
					ctx.beginPath();
					ctx.arc(p.x, p.y, p.r, 0, Math.PI*2);
					ctx.fillStyle = 'rgba(200,190,255,' + p.a + ')';
					ctx.fill();
				}
				requestAnimationFrame(draw);
			}

			// esperar a que la sección tenga tamaño
			setTimeout(function(){ resize(); draw(); }, 100);
			window.addEventListener('resize', resize);
		})();
		// ===== Cursor spotlight en elementos .spot =====
		(function(){
			var spots = document.querySelectorAll('.spot');
			if(!spots.length) return;
			spots.forEach(function(el){
				el.addEventListener('pointermove', function(e){
					var r = el.getBoundingClientRect();
					el.style.setProperty('--mx', (e.clientX - r.left) + 'px');
					el.style.setProperty('--my', (e.clientY - r.top) + 'px');
				});
				el.addEventListener('pointerleave', function(){
					el.style.setProperty('--mx', '-200px');
					el.style.setProperty('--my', '-200px');
				});
			});
		})();
		// ===== PARTÍCULAS: narrativa continua a lo largo de la página =====
		(function(){
			var canvas = document.getElementById('ribbonCanvas');
			if(!canvas) return;
			var ctx = canvas.getContext('2d');
			var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
			var dpr = Math.min(window.devicePixelRatio || 1, 2);
			var W, H, narrow = false;
			var TAU = Math.PI*2, PHI = Math.PI*(1+Math.sqrt(5));

			var N = 1100, COLS = 110, ROWS = Math.ceil(N/COLS);
			var sx = new Float32Array(N), sy = new Float32Array(N), sa = new Float32Array(N);
			var seeded = false;
			function hash(i){ var x = Math.sin(i*127.1)*43758.5453; return x-Math.floor(x); }

			/* ---------- Formas normalizadas (-1..1) ---------- */
			function ribbon(i, t, o){
				var col = i % COLS, row = (i-col)/COLS;
				var u = col/COLS, w = (row/ROWS - 0.5);
				var tw = u*TAU*1.5 + t*0.5;
				o[0] = (u-0.5)*2.0 + w*0.5*Math.cos(tw);
				o[1] = Math.sin(u*TAU*2 + t)*0.42 + w*0.5*Math.sin(tw)*0.4;
				o[2] = Math.sin(u*TAU*1.3 + t*0.7)*0.42 + w*0.5*Math.sin(tw);
			}
			function sphereN(i, n, o){
				var y = 1 - (i/(n-1))*2;
				var r = Math.sqrt(Math.max(0,1-y*y));
				var th = PHI*i;
				o[0] = Math.cos(th)*r; o[1] = y; o[2] = Math.sin(th)*r;
			}

			/* proyección 3D → pantalla */
			var P = [0,0,0];
			function project(o, cx, cy, R, ang, out){
				var ca = Math.cos(ang), sa2 = Math.sin(ang);
				var ct = Math.cos(0.34), st = Math.sin(0.34);
				var rx = o[0]*ca - o[2]*sa2, rz = o[0]*sa2 + o[2]*ca;
				var ry = o[1]*ct - rz*st, rz2 = o[1]*st + rz*ct;
				var sc = 3.2/(3.2+rz2);
				out.x = cx + rx*R*sc; out.y = cy + ry*R*sc;
				out.d = (rz2+1.5)/3; out.sc = sc;
			}
			var PT = {x:0,y:0,d:0,sc:1};

			function qbez(p0,p1,p2,u,out){
				var m = 1-u;
				out.x = m*m*p0.x + 2*m*u*p1.x + u*u*p2.x;
				out.y = m*m*p0.y + 2*m*u*p1.y + u*u*p2.y;
			}
			var QB = {x:0,y:0};

			/* ---------- Puntos clave del documento ---------- */
			function rectOf(sel){ var el=document.querySelector(sel); return el?el.getBoundingClientRect():null; }
			function lineStart(){
				var r = rectOf('.process-line'); if(!r) return null;
				// extremo izquierdo de la curva (x=15 de 1000, y≈72 de 120)
				return { x:r.left + r.width*0.015, y:r.top + r.height*0.600 };
			}
			function lineEnd(){
				var r = rectOf('.process-line'); if(!r) return null;
				// extremo derecho de la curva (x=985 de 1000)
				return { x:r.left + r.width*0.985, y:r.top + r.height*0.643 };
			}

			function resize(){
				W = window.innerWidth; H = window.innerHeight;
				narrow = W < 1000;
				canvas.width = W*dpr; canvas.height = H*dpr;
				canvas.style.width = W+'px'; canvas.style.height = H+'px';
				ctx.setTransform(dpr,0,0,dpr,0,0);
				seeded = false;
			}

			var t = 0;

			/* ---------- Escena: decide qué hacen las partículas ---------- */
			function computeTargets(tx, ty, ta){
				var ang = reduced ? 0.6 : t*0.10;
				var rHero  = rectOf('#hero');
				var rSteps = rectOf('#steps');
				var rProj  = rectOf('.proj-grid');
				var rDet   = rectOf('.detail-demo');

				var heroC  = { x:(narrow?0.5:0.805)*W, y:0.46*H };
				var heroR  = Math.min(W,H)*(narrow?0.24:0.27);
				var LS = lineStart(), LE = lineEnd();

				/* El hilo narrativo lo lleva la RAÍZ. Las partículas solo
				   viven en el hero; el resto lo cubre la raíz y las figuras
				   propias de la página de detalle. */
				var rSt = rectOf('#herramientas') || rSteps;
				var fadeOut = rHero ? 1 : 0;   // sin portada = página de detalle, sin ribbon
				if(rSt){
					// se desvanecen conforme se acerca el primer bloque tras el hero
					fadeOut = Math.max(0, Math.min(1, (rSt.top - H*0.55)/(H*0.30)));
				}
				if(rDet && rDet.top < H*0.55) fadeOut = 0;

				for(var i=0;i<N;i++){
					ribbon(i, t*0.55, P);
					project(P, heroC.x, heroC.y, heroR, ang, PT);
					tx[i]=PT.x; ty[i]=PT.y; ta[i]=fadeOut;
				}
				return;

				// modo 'off': se apagan
				for(var i=0;i<N;i++){ ta[i]=0; }
			}

			var TX = new Float32Array(N), TY = new Float32Array(N), TA = new Float32Array(N);

			/* ---------- Figuras propias de la página de detalle ---------- */
			function detailShape(kind, cx, cy, R, tt, alpha){
				var n = 150, o = [0,0,0], pt = {x:0,y:0,d:0,sc:1};
				var ang = reduced ? 0.5 : tt*0.09;
				ctx.globalCompositeOperation = 'lighter';

				if(kind === 'cloud'){
					for(var i=0;i<n;i++){
						sphereN(i, n, o);
						var s = 0.35 + hash(i)*0.65;
						o[0]*=s; o[1]*=s*0.75; o[2]*=s;
						project(o, cx, cy, R, ang, pt);
						dot(pt, alpha);
					}
				} else if(kind === 'wave' || kind === 'strands'){
					var rowsN = kind==='wave' ? 7 : 5, colsN = Math.floor(n/rowsN);
					for(var r2=0;r2<rowsN;r2++){
						for(var c=0;c<colsN;c++){
							var gx = c/colsN - 0.5, gz = r2/rowsN - 0.5;
							o[0] = gx*2.0;
							o[1] = Math.sin(gx*(kind==='wave'?7:4) + tt*0.5 + r2*0.6)*(kind==='wave'?0.34:0.22);
							o[2] = gz*1.5;
							project(o, cx, cy, R, ang*0.6, pt);
							dot(pt, alpha*(kind==='strands' && c%3 ? 0.6 : 1));
						}
					}
				} else if(kind === 'network'){
					var nodes = [], nn = 22;
					for(var i=0;i<nn;i++){
						o[0] = (hash(i)*2-1)*1.0;
						o[1] = (hash(i+90)*2-1)*0.55 + Math.sin(tt*0.4+i)*0.05;
						o[2] = (hash(i+50)*2-1)*0.9;
						project(o, cx, cy, R, ang*0.5, pt);
						nodes.push({x:pt.x, y:pt.y, d:pt.d});
					}
					ctx.strokeStyle = 'rgba(150,120,255,'+(0.16*alpha)+')';
					ctx.lineWidth = 0.7; ctx.beginPath();
					for(var a3=0;a3<nn;a3++) for(var b=a3+1;b<nn;b++){
						var dx=nodes[a3].x-nodes[b].x, dy=nodes[a3].y-nodes[b].y;
						if(dx*dx+dy*dy < R*R*0.42){ ctx.moveTo(nodes[a3].x,nodes[a3].y); ctx.lineTo(nodes[b].x,nodes[b].y); }
					}
					ctx.stroke();
					for(var i=0;i<nn;i++){
						ctx.beginPath();
						ctx.arc(nodes[i].x, nodes[i].y, 2.1, 0, TAU);
						ctx.fillStyle = 'rgba(205,190,255,'+(0.85*alpha)+')';
						ctx.fill();
					}
				} else if(kind === 'endline'){
					var m = 46;
					for(var i=0;i<m;i++){
						var u = i/(m-1);
						var x = cx - R + u*R*2;
						var y = cy + Math.sin(u*3 + tt*0.5)*R*0.10*(1-u);
						var a4 = alpha*(0.25 + 0.75*u);
						ctx.beginPath();
						ctx.arc(x, y, 0.9 + u*0.7, 0, TAU);
						ctx.fillStyle = 'rgba(190,175,255,'+a4+')';
						ctx.fill();
					}
					var ex = cx + R, ey = cy;
					ctx.beginPath(); ctx.arc(ex, ey, 3.4, 0, TAU);
					ctx.fillStyle = 'rgba(255,255,255,'+(0.95*alpha)+')'; ctx.fill();
				}
				ctx.globalCompositeOperation = 'source-over';
			}

			function dot(pt, alpha){
				var size = Math.max(0.4, (1.5 - pt.d*0.9)*pt.sc);
				var a = Math.max(0.05, (1 - pt.d*0.72))*0.85*alpha;
				ctx.beginPath();
				ctx.arc(pt.x, pt.y, size, 0, TAU);
				ctx.fillStyle = 'rgba('+Math.round(150+pt.d*40)+','+Math.round(120+pt.d*20)+',250,'+Math.min(0.95,a)+')';
				ctx.fill();
			}

			function drawDetail(){
				var blocks = document.querySelectorAll('.clean-block[data-vis]');
				for(var i=0;i<blocks.length;i++){
					var kind = blocks[i].getAttribute('data-vis');
					if(!kind) continue;
					var vis = blocks[i].querySelector('.cb-vis');
					if(!vis) continue;
					var r = vis.getBoundingClientRect();
					if(r.bottom < -60 || r.top > H+60 || r.width < 40) continue;
					// aparece suavemente al entrar en pantalla
					var vcy = r.top + r.height/2;
					var a = 1 - Math.min(1, Math.abs(vcy - H*0.5)/(H*0.72));
					a = Math.max(0, Math.min(1, a*1.6));
					if(a <= 0.02) continue;
					var cx = r.left + r.width/2, cy = vcy;
					var R = Math.min(r.width*0.46, r.height*0.72);
					detailShape(kind, cx, cy, R, t, a);
				}
			}

			function draw(){
				ctx.clearRect(0,0,W,H);
				computeTargets(TX, TY, TA);

				ctx.globalCompositeOperation = 'lighter';
				for(var i=0;i<N;i++){
					if(!seeded){ sx[i]=TX[i]; sy[i]=TY[i]; sa[i]=TA[i]; }
					else {
						sx[i] += (TX[i]-sx[i])*0.085;
						sy[i] += (TY[i]-sy[i])*0.085;
						sa[i] += (TA[i]-sa[i])*0.10;
					}
					if(sa[i] <= 0.02) continue;
					ctx.beginPath();
					ctx.arc(sx[i], sy[i], 1.05, 0, TAU);
					ctx.fillStyle = 'rgba(178,150,250,'+Math.min(0.9, sa[i]*0.8)+')';
					ctx.fill();
				}
				ctx.globalCompositeOperation = 'source-over';

				drawDetail();

				seeded = true;
				if(!reduced) t += 1/60;
				requestAnimationFrame(draw);
			}

			setTimeout(function(){ resize(); draw(); }, 60);
			window.addEventListener('resize', resize);
		})();

		// ===== Riel de la página de detalle: se llena al bajar =====
		(function(){
			var body = document.getElementById('detailBody');
			var rail = document.getElementById('rail');
			var fill = document.getElementById('railFill');
			if(!body || !rail || !fill) return;

			var blocks = [].slice.call(body.querySelectorAll('.clean-block'));
			var dots = blocks.map(function(){
				var d = document.createElement('span');
				d.className = 'rail-dot';
				rail.appendChild(d);
				return d;
			});

			function place(){
				var br = body.getBoundingClientRect();
				blocks.forEach(function(bl, i){
					var r = bl.getBoundingClientRect();
					dots[i].style.top = ((r.top - br.top) + r.height/2) + 'px';
				});
			}

			function update(){
				var br = body.getBoundingClientRect();
				var vh = window.innerHeight;
				var p = (vh*0.5 - br.top) / Math.max(1, br.height);
				p = Math.max(0, Math.min(1, p));
				fill.style.height = (p*br.height) + 'px';
				blocks.forEach(function(bl, i){
					var r = bl.getBoundingClientRect();
					dots[i].classList.toggle('on', r.top < vh*0.55);
				});
			}

			setTimeout(function(){ place(); update(); }, 80);
			window.addEventListener('scroll', update, { passive:true });
			window.addEventListener('resize', function(){ place(); update(); });
			window.addEventListener('load', function(){ place(); update(); });
		})();


		// ===== Mi proceso: la ondulación con sus 4 puntos =====
		(function(){
			var wrap = document.getElementById('processLine');
			var steps = document.getElementById('steps');
			if(!wrap || !steps) return;
			var base = document.getElementById('plineBase');
			var lit  = document.getElementById('plineLit');
			var trav = document.getElementById('ptraveler');
			var dots = [].slice.call(wrap.querySelectorAll('.pdot'));
			var cols = [].slice.call(steps.querySelectorAll('.pstep'));
			var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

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
				if(!dots[i]) return;
				dots[i].style.left = p + '%';
				dots[i].style.top  = (wy(p/100*1000)/120*100) + '%';
			});

			var total = lit.getTotalLength();
			lit.style.strokeDasharray = total;
			lit.style.strokeDashoffset = total;
			var stepAt = DOT_X.map(function(p){ return p/100; });

			/* La ondulación es HORIZONTAL: no tiene sentido atarla al scroll
			   vertical. Se ejecuta sola, una vez, al entrar en pantalla. */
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
					if(cols[i]) cols[i].classList.toggle('on', on);
				});
			}

			function tick(ts){
				if(!playing) return;
				if(!startedAt) startedAt = ts;
				var u = Math.min(1, (ts - startedAt)/7000);        // 7 s, bien pausada
				var e = u<0.5 ? 2*u*u : 1-Math.pow(-2*u+2,2)/2;    // arranque y final suaves
				apply(e);
				window.__waveP = e;
				if(u < 1) requestAnimationFrame(tick);
				else { playing = false; done = true; }
			}

			apply(0);
			if(reduced){ apply(1); done = true; }
			else if('IntersectionObserver' in window){
				var io = new IntersectionObserver(function(en){
					if(en[0].isIntersecting && !done && !playing){
						playing = true; startedAt = 0;
						requestAnimationFrame(tick);
					}
				}, { threshold:0.35 });
				io.observe(wrap);
			} else { apply(1); done = true; }
		})();

		// ===== RAÍZ: tronco vertical, ramificación real y raíz bajo las tarjetas =====
		(function(){
			var canvas = document.getElementById('spineCanvas');
			var labelsBox = document.getElementById('spineLabels');
			if(!canvas) return;
			var ctx = canvas.getContext('2d');
			var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
			var dpr = Math.min(window.devicePixelRatio || 1, 2);
			var W, H, wide = false, SC = 0;
			var anchors = [], nodes = [], hairs = [];
			var BAND = { a:104, b:162 };
			function bx(f){ return BAND.a + (BAND.b-BAND.a)*f; }   // 0..1 → píxeles
			var cardsRoot = null, cardRects = [], hoverIdx = -1, lastHover = -1, hoverG = 0;
			function hash(i){ var x = Math.sin(i*91.7)*43758.5453; return x-Math.floor(x); }

			/* Misma paleta que la ondulación: violeta → violeta profundo → cian */
			var PAL = [[167,139,250],[124,92,255],[126,231,255]];
			function palette(t){
				t = Math.max(0, Math.min(1, t));
				var a, b, u;
				if(t < 0.62){ a=PAL[0]; b=PAL[1]; u=t/0.62; }
				else        { a=PAL[1]; b=PAL[2]; u=(t-0.62)/0.38; }
				return [Math.round(a[0]+(b[0]-a[0])*u),
						Math.round(a[1]+(b[1]-a[1])*u),
						Math.round(a[2]+(b[2]-a[2])*u)];
			}
			function palRGBA(t, alpha){
				var c = palette(t);
				return 'rgba('+c[0]+','+c[1]+','+c[2]+','+alpha+')';
			}
			/* El color recorre violeta→cian→violeta cada ~950px, así se ve
			   cambiar durante todo el scroll y no solo al final. */
			var CYCLE = 950;
			function colorAt(y){
				var f = ((y % CYCLE) + CYCLE) % CYCLE / CYCLE;
				return f < 0.5 ? f*2 : 2 - f*2;
			}

			function docRect(sel){
				var el = typeof sel === 'string' ? document.querySelector(sel) : sel;
				if(!el) return null;
				var r = el.getBoundingClientRect(), sy = window.scrollY;
				return { l:r.left, r:r.right, w:r.width, t:r.top+sy, b:r.top+sy+r.height, h:r.height };
			}

			function xAt(y){
				if(!anchors.length) return 130;
				if(y <= anchors[0].y) return anchors[0].x;
				for(var i=1;i<anchors.length;i++){
					if(y <= anchors[i].y){
						var a = anchors[i-1], b = anchors[i];
						var u = (y-a.y)/Math.max(1,(b.y-a.y));
						var s = 0.5 - 0.5*Math.cos(Math.PI*u);
						return a.x + (b.x-a.x)*s;
					}
				}
				return anchors[anchors.length-1].x;
			}

			function build(){
				anchors = []; nodes = []; hairs = []; cardsRoot = null; cardRects = [];
				if(labelsBox) labelsBox.innerHTML = '';
				var hr = docRect('#herramientas');
				var st = docRect('#herramientas') || docRect('#steps'), sp = docRect('#steps'), pj = docRect('.proj-grid'), dt = docRect('.detail-demo');
				var pl = docRect('.process-line');
				if(!st) return;
				var top0 = hr ? hr.t + hr.h*0.10 : st.t - 40;
				var wrapTop = docRect('.wrap') ? docRect('.wrap').t : 0;

				anchors.push({ y:top0,                  x:bx(.55) });
				if(hr) anchors.push({ y:st.t - 40,       x:bx(.45) });
				anchors.push({ y:st.t + st.h*0.45,      x:bx(.28) });
				if(sp) anchors.push({ y:sp.t + sp.h*0.40, x:bx(.75) });
				if(pj){
					anchors.push({ y:pj.t - 90,         x:bx(.85) });
					anchors.push({ y:pj.b + 70,         x:bx(.32) });
				}
				var co = docRect('#contacto');
				if(co) anchors.push({ y:co.t + co.h*0.45, x:bx(.60) });
				if(dt){
					anchors.push({ y:dt.t + dt.h*0.10,  x:bx(.78) });
					anchors.push({ y:dt.t + dt.h*0.40,  x:bx(.18) });
					anchors.push({ y:dt.t + dt.h*0.72,  x:bx(.85) });
					anchors.push({ y:dt.b + 40,         x:bx(.45) });
				} else {
					// sin página de detalle: la raíz baja hasta el final del documento
					var fin = co ? co.b + 90 : (pj ? pj.b + 420 : st.b + 600);
					anchors.push({ y:fin - 200,         x:bx(.22) });
					anchors.push({ y:fin,               x:bx(.45) });
				}
				anchors.sort(function(a,b){ return a.y-b.y; });

				/* Cada etiqueta se alinea con el TÍTULO de su bloque,
				   no con el contenido que viene después. */
				var num = 0;
				function addNode(y, txt){ num++; nodes.push({ y:y, n:(num<10?'0':'')+num, t:txt }); }
				function headY(sel, idx){
					var els = document.querySelectorAll(sel);
					var el = els[idx || 0];
					if(!el) return null;
					var r = el.getBoundingClientRect();
					return r.top + window.scrollY + r.height*0.45;
				}
				var yH  = headY('#herramientas .section-head');
				var yP1 = headY('#proyectos .section-head', 0);   // "De datos crudos a decisiones"
				var yP2 = headY('#proyectos .section-head', 1);   // "Trabajo destacado"
				var yCo = headY('#contacto .section-head');
				var yDe = headY('.detail-hero');

				if(yH  != null) addNode(yH,  'Herramientas');
				else if(hr)     addNode(hr.t + hr.h*0.16, 'Herramientas');
				if(yP1 != null) addNode(yP1, 'Mi proceso');
				else if(sp)     addNode(sp.t + sp.h*0.18, 'Mi proceso');
				if(yP2 != null) addNode(yP2, 'Trabajo destacado');
				else if(pj)     addNode(pj.t - 90, 'Trabajo destacado');
				if(yCo != null) addNode(yCo, 'Contacto');
				if(yDe != null) addNode(yDe, 'Proyecto en detalle');
				else if(dt)     addNode(dt.t + dt.h*0.06, 'Proyecto en detalle');
				// evitar que dos etiquetas queden encimadas
				nodes.sort(function(a,b){ return a.y-b.y; });
				for(var q=1;q<nodes.length;q++){
					if(nodes[q].y - nodes[q-1].y < 110) nodes[q].y = nodes[q-1].y + 110;
				}
				nodes.forEach(function(m){ m.x = xAt(m.y); });

				if(labelsBox){
					nodes.forEach(function(m){
						var d = document.createElement('div');
						d.className = 'spine-label';
						d.style.top = (m.y - wrapTop) + 'px';
						d.innerHTML = '<b>'+m.n+'</b><span>'+m.t+'</span>';
						labelsBox.appendChild(d);
					});
				}

				// cada tarjeta tendrá SU raíz, que crece hacia abajo al pasar el cursor
				if(pj){
					var cards = document.querySelectorAll('.proj');
					for(var k=0;k<cards.length;k++) cardRects.push(docRect(cards[k]));
					cardsRoot = true;
				}

				// pelillos: ahora son raíces ramificadas
				var yTop = anchors[0].y, yBot = anchors[anchors.length-1].y, k2 = 0;
				for(var y=yTop+70; y<yBot-40; y+=42){
					var s = hash(k2);
					hairs.push({
						y: y,
						dir: (k2 % 2 ? 1 : -1),
						len: 16 + s*20,
						seed: k2*3.7,
						depth: s > 0.55 ? 3 : 2
					});
					k2++;
				}
			}

			/* Dibuja una raíz de verdad: se ramifica, adelgaza y se apaga. */
			var CLAMP_MIN = null, CLAMP_MAX = null, HAIR_T = null;
			function rootBranch(x, y, ang, len, w, depth, grow, alpha, seed){
				if(depth <= 0 || grow <= 0.01 || w < 0.18) return;
				var segs = 5, px = x, py = y;
				var drawLen = len * Math.min(1, grow);
				ctx.beginPath();
				ctx.moveTo(px, py - SC);
				for(var i=1;i<=segs;i++){
					var t = i/segs;
					var a = ang + Math.sin(t*3.1 + seed)*0.30 + (hash(seed*7+i)-0.5)*0.18;
					px += Math.cos(a) * (drawLen/segs);
					py += Math.sin(a) * (drawLen/segs);
					if(CLAMP_MIN !== null) px = Math.max(CLAMP_MIN, Math.min(CLAMP_MAX, px));
					ctx.lineTo(px, py - SC);
				}
				ctx.lineWidth = w;
				ctx.strokeStyle = (HAIR_T !== null) ? palRGBA(HAIR_T, alpha) : 'rgba(178,150,255,'+alpha+')';
				ctx.stroke();

				if(grow > 0.45){
					var g2 = Math.min(1, (grow-0.45)/0.55);
					var spread = 0.42 + hash(seed+3)*0.35;
					rootBranch(px, py, ang - spread, len*0.62, w*0.60, depth-1, g2,        alpha*0.80, seed+1.3);
					rootBranch(px, py, ang + spread*0.85, len*0.55, w*0.55, depth-1, g2*0.9, alpha*0.72, seed+2.9);
					if(depth >= 3 && hash(seed+5) > 0.5){
						rootBranch(px, py, ang + 0.06, len*0.45, w*0.45, depth-1, g2*0.8, alpha*0.6, seed+4.1);
					}
				}
			}

			function resize(){
				W = window.innerWidth; H = window.innerHeight;
				wide = W >= 860;                       // visible también en portátiles
				// franja donde vive la raíz, según el ancho disponible
				BAND = (W >= 1250) ? { a:104, b:162 } : { a:52, b:100 };
				canvas.width = W*dpr; canvas.height = H*dpr;
				canvas.style.width = W+'px'; canvas.style.height = H+'px';
				ctx.setTransform(dpr,0,0,dpr,0,0);
				build();
			}

			function quad(a, c, b, u, o){
				var m = 1-u;
				o.x = m*m*a.x + 2*m*u*c.x + u*u*b.x;
				o.y = m*m*a.y + 2*m*u*c.y + u*u*b.y;
			}
			var Q = {x:0,y:0};

			function draw(){
				ctx.clearRect(0,0,W,H);
				if(!anchors.length){ requestAnimationFrame(draw); return; }
				SC = window.scrollY;
				var fill = SC + H*0.5;
				ctx.lineCap = 'round'; ctx.lineJoin = 'round';

				var yTop = anchors[0].y, yBot = anchors[anchors.length-1].y;
				var grown = Math.min(fill, yBot);

				if(wide && fill > yTop){
					// --- tronco ---
					ctx.beginPath();
					var started = false;
					for(var yd = Math.max(yTop, SC-60); yd <= Math.min(grown, SC+H+60); yd += 5){
						var x = xAt(yd), ys = yd - SC;
						if(!started){ ctx.moveTo(x, ys); started = true; } else ctx.lineTo(x, ys);
					}
					if(started){
						// el color viaja de violeta a cian a lo largo del recorrido
						var yA2 = Math.max(yTop, SC-60), yB2 = Math.min(grown, SC+H+60);
						var span = Math.max(1, yBot - yTop);
						var gr = ctx.createLinearGradient(0, yA2-SC, 0, yB2-SC);
						var grSoft = ctx.createLinearGradient(0, yA2-SC, 0, yB2-SC);
						for(var q=0; q<=6; q++){
							var yq = yA2 + (yB2-yA2)*(q/6);
							gr.addColorStop(q/6, palRGBA(colorAt(yq), .95));
							grSoft.addColorStop(q/6, palRGBA(colorAt(yq), .10));
						}

						ctx.strokeStyle = grSoft; ctx.lineWidth = 11;   // resplandor amplio
						ctx.stroke();
						ctx.strokeStyle = gr; ctx.lineWidth = 4.6;
						ctx.globalAlpha = .30; ctx.stroke(); ctx.globalAlpha = 1;
						ctx.strokeStyle = gr; ctx.lineWidth = 1.9;
						ctx.shadowColor = palRGBA(colorAt(yB2), .75); ctx.shadowBlur = 12;
						ctx.stroke();
						ctx.shadowBlur = 0;
					}

					// --- raicillas ramificadas ---
					for(var i=0;i<hairs.length;i++){
						var b = hairs[i];
						if(b.y > grown) continue;
						var ysb = b.y - SC;
						if(ysb < -160 || ysb > H+160) continue;
						var g = Math.max(0, Math.min(1, (grown-b.y)/90));
						if(g <= 0.04) continue;
						var baseAng = (b.dir > 0 ? 0.55 : Math.PI-0.55);
						CLAMP_MIN = BAND.a - 2; CLAMP_MAX = BAND.b + 44;
						HAIR_T = colorAt(b.y);
						rootBranch(xAt(b.y), b.y, baseAng, b.len, 1.6, b.depth, g, 0.46, b.seed);
						HAIR_T = null;
						CLAMP_MIN = null; CLAMP_MAX = null;
					}

					// --- nodos ---
					for(var i=0;i<nodes.length;i++){
						var m = nodes[i];
						if(m.y > grown) continue;
						var ys3 = m.y - SC;
						if(ys3 < -30 || ys3 > H+30) continue;
						var mx2 = xAt(m.y);
						// halo de color alrededor
						var hg = ctx.createRadialGradient(mx2, ys3, 0, mx2, ys3, 20);
						hg.addColorStop(0, palRGBA(colorAt(m.y), .55));
						hg.addColorStop(1, palRGBA(colorAt(m.y), 0));
						ctx.fillStyle = hg; ctx.fillRect(mx2-20, ys3-20, 40, 40);
						// punto BLANCO
						ctx.beginPath(); ctx.arc(mx2, ys3, 5, 0, Math.PI*2);
						ctx.fillStyle = '#fff';
						ctx.shadowColor = 'rgba(255,255,255,.9)'; ctx.shadowBlur = 16;
						ctx.fill(); ctx.shadowBlur = 0;
					}

					// --- punta que crece ---
					if(grown < yBot){
						var tx = xAt(grown), ty = grown - SC;
						if(ty > -40 && ty < H+40){
							var g0 = ctx.createRadialGradient(tx,ty,0, tx,ty,20);
							g0.addColorStop(0,'rgba(255,255,255,.92)');
							g0.addColorStop(0.35,'rgba(200,180,255,.45)');
							g0.addColorStop(1,'rgba(124,92,255,0)');
							ctx.fillStyle = g0;
							ctx.fillRect(tx-20, ty-20, 40, 40);
							ctx.beginPath(); ctx.arc(tx, ty, 2.5, 0, Math.PI*2);
							ctx.fillStyle = '#fff'; ctx.fill();
						}
					}
				}

				/* Cada tarjeta tiene su propia raíz: crece hacia abajo al pasar
				   el cursor y se retrae al salir. No hay línea horizontal. */
				if(cardsRoot && cardRects.length){
					var tgt = hoverIdx >= 0 ? 1 : 0;
					hoverG += (tgt - hoverG) * (tgt > hoverG ? 0.075 : 0.10);
					if(hoverG > 0.006){
						var idx = hoverIdx >= 0 ? hoverIdx : lastHover;
						if(idx < 0) idx = 0;
						var cr2 = cardRects[idx];
						if(cr2){
							var ox = cr2.l + cr2.w*0.5, oy = cr2.b + 4;
							var ys = oy - SC;
							if(ys > -260 && ys < H+80){
								// tronco corto + ramificación amplia hacia abajo
								rootBranch(ox, oy, Math.PI/2, 40, 2.6, 4, hoverG, 0.85*hoverG, idx*7.1+2.3);
								rootBranch(ox, oy, Math.PI/2 - 0.42, 30, 1.9, 3, Math.max(0,(hoverG-0.12)/0.88), 0.60*hoverG, idx*7.1+11.7);
								rootBranch(ox, oy, Math.PI/2 + 0.42, 30, 1.9, 3, Math.max(0,(hoverG-0.12)/0.88), 0.60*hoverG, idx*7.1+21.3);
								// nudo luminoso donde nace
								var gN = ctx.createRadialGradient(ox, ys, 0, ox, ys, 16);
								gN.addColorStop(0,'rgba(255,255,255,'+(0.85*hoverG)+')');
								gN.addColorStop(0.4,'rgba(190,170,255,'+(0.4*hoverG)+')');
								gN.addColorStop(1,'rgba(124,92,255,0)');
								ctx.fillStyle = gN;
								ctx.fillRect(ox-16, ys-16, 32, 32);
							}
						}
					}
				}

				requestAnimationFrame(draw);
			}

			function bindHover(){
				var cards = document.querySelectorAll('.proj');
				for(var k=0;k<cards.length;k++){
					(function(idx){
						cards[idx].addEventListener('pointerenter', function(){ hoverIdx = idx; lastHover = idx; });
						cards[idx].addEventListener('pointerleave', function(){ if(hoverIdx===idx) hoverIdx = -1; });
					})(k);
				}
			}

			setTimeout(function(){ resize(); bindHover(); draw(); }, 70);
			window.addEventListener('resize', resize);
			window.addEventListener('load', function(){ build(); });
			window.addEventListener('scroll', function(){
				// las tarjetas se mueven con el scroll: refrescamos sus rects
				var cards = document.querySelectorAll('.proj');
				for(var k=0;k<cards.length && k<cardRects.length;k++) cardRects[k] = docRect(cards[k]);
			}, { passive:true });
		})();


		// ===== HERRAMIENTAS: cubos 3D con el logo formándose dentro =====
		(function(){
			var grid = document.getElementById('toolsGrid');
			var canvas = document.getElementById('toolsCanvas');
			if(!grid || !canvas) return;
			var ctx = canvas.getContext('2d');
			var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
			var dpr = Math.min(window.devicePixelRatio || 1, 2);
			var TAU = Math.PI*2;
			var tools = [].slice.call(grid.querySelectorAll('.tool'));
			function hash(i){ var x = Math.sin(i*57.3)*43758.5453; return x-Math.floor(x); }

			var TINT = {
				excel:[ 90,215,140], python:[105,175,255], powerbi:[245,205,110], sql:[175,145,255],
				automate:[110,180,255], apps:[190,140,255], fabric:[110,225,220], tableau:[240,165,120]
			};

			/* ---- Logos: cada uno es un conjunto de trazos (polilíneas) ----
			   Las partículas se reparten a lo largo de esos trazos, así el
			   resultado se parece al logo real y no a una nube abstracta.  */
			function arc(cx, cy, r, a0, a1, n){
				var p = [];
				for(var i=0;i<=n;i++){ var a = a0 + (a1-a0)*(i/n); p.push([cx+Math.cos(a)*r, cy+Math.sin(a)*r]); }
				return p;
			}
			function rect(x0,y0,x1,y1){ return [[x0,y0],[x1,y0],[x1,y1],[x0,y1],[x0,y0]]; }
			function rrect(x0,y0,x1,y1,r){        // rectángulo redondeado
				var p = [];
				p = p.concat(arc(x1-r, y0+r, r, -Math.PI/2, 0, 6));
				p = p.concat(arc(x1-r, y1-r, r, 0, Math.PI/2, 6));
				p = p.concat(arc(x0+r, y1-r, r, Math.PI/2, Math.PI, 6));
				p = p.concat(arc(x0+r, y0+r, r, Math.PI, Math.PI*1.5, 6));
				p.push(p[0]);
				return p;
			}
			function thick(line, off){          // duplica un trazo para darle grosor
				var out = [line], k;
				for(k=1;k<=off;k++){
					out.push(line.map(function(p){ return [p[0]+k*0.045, p[1]]; }));
					out.push(line.map(function(p){ return [p[0]-k*0.045, p[1]]; }));
				}
				return out;
			}

			// color ambiente de cada herramienta (cubo, polvo y destello)
			var TINT = {
				excel:[ 70,200,120], python:[105,175,255], powerbi:[245,205,110], sql:[175,145,255],
				automate:[110,180,255], apps:[190,140,255], fabric:[ 90,220,220], tableau:[240,165,120]
			};

			// --- cubo 3D en perspectiva ---
			var CUBE = (function(){
				var v = [], e = [];
				for(var i=0;i<8;i++) v.push([ (i&1?1:-1), (i&2?1:-1), (i&4?1:-1) ]);
				for(var a=0;a<8;a++) for(var b=a+1;b<8;b++){
					var diff = 0;
					for(var k=0;k<3;k++) if(v[a][k]!==v[b][k]) diff++;
					if(diff===1) e.push([a,b]);
				}
				return { v:v, e:e };
			})();
			/* Proyección oblicua: las aristas verticales quedan VERTICALES y
			   se ve la cara superior → el cubo parece apoyado en una superficie. */
			var OB_A = -0.56, OB_K = 0.42;              // ángulo y profundidad
			function proj3(p, R){
				var cx = Math.cos(OB_A)*OB_K, cy = Math.sin(OB_A)*OB_K;
				return { x:(p[0] + p[2]*cx)*R, y:(-p[1] + p[2]*cy)*R, d:p[2] };
			}

			var state = [];
			function setup(){
				state = tools.map(function(el, ti){
					var dust = [];
					for(var i=0;i<58;i++){
						dust.push({ x:(hash(ti*13+i)*2-1)*0.92, y:(hash(ti*13+i+9)*2-1)*0.92,
									z:(hash(ti*13+i+29)*2-1)*0.92, ph:hash(ti*17+i)*TAU });
					}
					return { el:el, kind:el.getAttribute('data-shape'), dust:dust, delay: ti*0.16 };
				});
			}

			function resize(){
				var r = grid.getBoundingClientRect();
				canvas.width = r.width*dpr; canvas.height = r.height*dpr;
				canvas.style.width = r.width+'px'; canvas.style.height = r.height+'px';
				ctx.setTransform(dpr,0,0,dpr,0,0);
			}

			var t0 = 0, playing = false, done = false, t = 0;
			function ease(u){ return u<0.5 ? 4*u*u*u : 1-Math.pow(-2*u+2,3)/2; }

			function frame(ts){
				var gr = grid.getBoundingClientRect();
				ctx.clearRect(0,0,gr.width,gr.height);
				if(!t0) t0 = ts;
				var el = (ts - t0)/1000;

				for(var s=0;s<state.length;s++){
					var S = state[s], br = S.el.getBoundingClientRect();
					if(br.bottom < -80 || br.top > window.innerHeight + 80) continue;
					var cx = br.left - gr.left + br.width/2;
					var cy = br.top - gr.top + br.height*0.44;
					var R  = Math.min(br.width, br.height)*0.26;   // cubo más contenido
					var RL = R*1.35;                              // escala del logo
					var tint = TINT[S.kind] || [175,145,255];
					var g = (playing || done) ? Math.max(0, Math.min(1, (el - S.delay)/2.8)) : 0;
					if(done) g = 1;
					var ge = ease(g);
					
					// --- cubo ---
					ctx.save();
					ctx.translate(cx, cy);
					var pv = CUBE.v.map(function(p){ return proj3(p, R); });
					for(var i=0;i<CUBE.e.length;i++){
						var A = pv[CUBE.e[i][0]], B = pv[CUBE.e[i][1]];
						var far = (A.d + B.d)/2 > 0;   // z>0 = cara trasera
						ctx.beginPath();
						ctx.moveTo(A.x, A.y); ctx.lineTo(B.x, B.y);
						ctx.strokeStyle = 'rgba('+tint[0]+','+tint[1]+','+tint[2]+','+((far?0.10:0.26)*(0.35+0.65*ge))+')';
						ctx.lineWidth = far ? 0.8 : 1.1;
						ctx.stroke();
					}
					// vértices
					for(var i=0;i<pv.length;i++){
						ctx.beginPath(); ctx.arc(pv[i].x, pv[i].y, 1.5, 0, TAU);
						ctx.fillStyle = 'rgba(255,255,255,'+(0.45*(0.3+0.7*ge))+')'; ctx.fill();
					}
					ctx.restore();

					// --- polvo suspendido dentro del cubo ---
					ctx.globalCompositeOperation = 'lighter';
					for(var i=0;i<S.dust.length;i++){
						var D = S.dust[i];
						var q = proj3([D.x, D.y, D.z], R);
						var tw = 0.35 + 0.65*Math.abs(Math.sin(t*0.5 + D.ph));
						ctx.beginPath(); ctx.arc(cx+q.x, cy+q.y, 0.9, 0, TAU);
						ctx.fillStyle = 'rgba(255,255,255,'+(0.34*tw*(0.25+0.75*ge))+')';
						ctx.fill();
					}

					// --- destello en la base del cubo ---
					if(ge > 0.15){
						var baseY = cy + R*1.22, rr = R*0.46;
						var lg = ctx.createRadialGradient(cx, baseY, 0, cx, baseY, rr);
						lg.addColorStop(0, 'rgba(255,255,255,'+(0.55*ge)+')');
						lg.addColorStop(0.30, 'rgba('+tint[0]+','+tint[1]+','+tint[2]+','+(0.36*ge)+')');
						lg.addColorStop(1, 'rgba('+tint[0]+','+tint[1]+','+tint[2]+',0)');
						ctx.save();
						ctx.translate(cx, baseY); ctx.scale(1, 0.42); ctx.translate(-cx, -baseY);
						ctx.fillStyle = lg;
						ctx.fillRect(cx-rr, baseY-rr, rr*2, rr*2);
						ctx.restore();
					}

					// encender el logo cuando le toca su turno
					if(ge > 0.10) S.el.classList.add('on');

					ctx.globalCompositeOperation = 'source-over';
				}

				if(playing && el > 2.8 + state.length*0.16){ playing = false; done = true; }
				if(!reduced) t += 1/60;
				requestAnimationFrame(frame);
			}

			setup(); resize();
			window.addEventListener('resize', resize);
			if(reduced){ done = true; }
			else if('IntersectionObserver' in window){
				var io = new IntersectionObserver(function(en){
					if(en[0].isIntersecting && !playing && !done){ playing = true; t0 = 0; }
				}, { threshold:0.28 });
				io.observe(grid);
			} else { done = true; }
			requestAnimationFrame(frame);
		})();




		// ===== Polvo: partículas blancas muy sutiles en todo el fondo =====
		(function(){
			var canvas = document.getElementById('dust');
			var amb = document.getElementById('ambient');
			if(!canvas) return;
			var ctx = canvas.getContext('2d');
			var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
			var dpr = Math.min(window.devicePixelRatio || 1, 2);
			var W, H, parts = [];

			function build(){
				parts = [];
				var n = Math.min(70, Math.floor(W*H/26000));
				for(var i=0;i<n;i++){
					parts.push({
						x:Math.random()*W, y:Math.random()*H,
						r:Math.random()*1.1 + 0.35,
						vy:-(Math.random()*0.16 + 0.03),
						vx:(Math.random()-0.5)*0.10,
						a:Math.random()*0.30 + 0.06,
						ph:Math.random()*Math.PI*2
					});
				}
			}
			function resize(){
				W = window.innerWidth; H = window.innerHeight;
				canvas.width = W*dpr; canvas.height = H*dpr;
				canvas.style.width = W+'px'; canvas.style.height = H+'px';
				ctx.setTransform(dpr,0,0,dpr,0,0);
				build();
			}

			var t = 0;
			function draw(){
				ctx.clearRect(0,0,W,H);
				for(var i=0;i<parts.length;i++){
					var p = parts[i];
					if(!reduced){ p.y += p.vy; p.x += p.vx; }
					if(p.y < -6){ p.y = H+6; p.x = Math.random()*W; }
					if(p.x < -6) p.x = W+6;
					if(p.x > W+6) p.x = -6;
					var tw = 0.65 + 0.35*Math.sin(t*0.9 + p.ph);
					ctx.beginPath();
					ctx.arc(p.x, p.y, p.r, 0, Math.PI*2);
					ctx.fillStyle = 'rgba(255,255,255,'+(p.a*tw)+')';
					ctx.fill();
				}
				if(!reduced) t += 1/60;
				requestAnimationFrame(draw);
			}

			/* La página de detalle conserva su propio fondo: allí atenuamos
			   el fondo global para no alterarla. */
			function fadeOnDetail(){
				var el = document.querySelector('.detail-demo');
				// en la propia página de detalle el fondo global sí debe verse
				if(!el || !document.getElementById('hero')) return;
				var r = el.getBoundingClientRect(), vh = window.innerHeight;
				var inside = r.top < vh*0.45 && r.bottom > vh*0.55;
				var o = inside ? '0' : '1';
				canvas.style.opacity = o;
				if(amb) amb.style.opacity = o;
			}

			resize(); draw(); fadeOnDetail();
			window.addEventListener('resize', resize);
			window.addEventListener('scroll', fadeOnDetail, { passive:true });
		})();

	

		// ===== CÓDIGO QUE SE ESCRIBE SOLO (páginas de detalle) =====
		(function(){
			if(!document.querySelector('pre.code-typing[data-lang]')) return;
			var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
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
			},
			python: {
				fn: /\b(print|len|range|enumerate|open|min|max|sum|round|sorted|isinstance|str|int|float|dict|list|set|bool|super|format|append|extend|get|items|keys|values|load|loads|dump|dumps|sort|strip|join|lower|upper|replace|split|find|json|time|sleep)\b/g,
				kw: /\b(import|from|as|def|class|return|if|elif|else|for|while|in|not|and|or|is|None|True|False|try|except|finally|raise|with|continue|break|lambda|global|nonlocal|yield|assert|pass|self|del|async|await)\b/g,
				upper: false
			},
			json: {
				fn: /\b(true|false|null)\b/g,
				kw: /\b\B/g,
				upper: false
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
			initCodeTyping();
		})();

})();
