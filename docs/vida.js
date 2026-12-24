/**
 * El movimiento: Kaomi camina por las teclas, la cámara entra en una de ellas al bajar, la mesa vuela y las
 * caritas caen en la piscina. Con «reducir movimiento» el teclado se dibuja quieto y el resto no se activa.
 */
(() => {
    const K = globalThis.K;
    const $ = (id) => document.getElementById(id);
    const { estado, quieto, mezclar, alAzar } = K;
    const { kaomojis, estilos } = K.datos;
    const limitar = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
    const suave = (t) => t * t * (3 - 2 * t);
    const chica = () => innerWidth < 700;
    document.documentElement.classList.add(quieto ? "quieto" : "vivo");

    /** Kaomi sobre un teclado: guarda dónde está y salta de tecla en tecla. */
    class Gata {
        constructor(elemento, teclado, tamano) {
            Object.assign(this, { elemento, teclado, tamano, x: 0, y: 0, z: 0, t: 1, aplasta: 0, sube: 0 });
        }

        /** Se para en una tecla sin saltar. */
        poner(tecla) {
            this.tecla = tecla;
            this.t = 1;
            this.teclado.hundir(tecla, true);
        }

        /** Salta a otra tecla en `dura` segundos y la hunde al caer. */
        saltar(tecla, dura, alCaer) {
            const [x, y, z] = this.lugar();
            if (this.tecla) this.teclado.soltar(this.tecla);
            Object.assign(this, { desde: [x, y, z], tecla, t: 0, dura, alCaer });
            const [, , dx] = [0, 0, tecla.x + tecla.ancho / 2 - x];
            this.inclina = limitar(dx * 5, -22, 22);
        }

        /** Posición en el mundo del teclado. */
        lugar() {
            const { tecla } = this;
            const [x, y, z] = [tecla.x + tecla.ancho / 2, tecla.y + 0.52, this.teclado.altura(tecla)];
            if (this.t >= 1) return [x, y, z];
            const [x0, y0, z0] = this.desde;
            const distancia = Math.hypot(x - x0, y - y0);
            const alto = 0.55 + distancia * 0.16;
            return [
                mezclar(x0, x, this.t),
                mezclar(y0, y, this.t),
                mezclar(z0, z, this.t) + alto * 4 * this.t * (1 - this.t),
            ];
        }

        /** Avanza el salto y coloca el dibujo en la pantalla. */
        avanzar(dt) {
            if (this.t < 1) {
                this.t = Math.min(1, this.t + dt / this.dura);
                if (this.t === 1) {
                    this.teclado.hundir(this.tecla, true);
                    this.aplasta = 1;
                    this.alCaer?.(this.tecla);
                }
            }
            this.aplasta = Math.max(0, this.aplasta - dt * 5);
            const [x, y, z] = this.lugar();
            const [px, py, escala] = this.teclado.proyectar(x, y, z + this.sube);
            const s = (escala * this.tamano) / 200;
            const aire = this.t < 1 ? Math.sin(this.t * Math.PI) : 0;
            const golpe = Math.sin(this.aplasta * Math.PI) * 0.2;
            this.elemento.style.transform =
                `translate(${px}px, ${py}px) rotate(${aire * this.inclina || 0}deg) ` +
                `scale(${s * (1 + golpe - aire * 0.06)}, ${s * (1 - golpe + aire * 0.1)})`;
            return this.t < 1 || this.aplasta > 0;
        }
    }

    // ---------- Portada ----------

    const portada = $("inicio");
    const dicho = document.querySelector(".dicho");
    const teclado = new K.Teclado($("teclado"), chica());
    const gata = new Gata($("gata"), teclado, 1.5);
    const raton = { x: 0, y: 0, sx: 0, sy: 0 };
    let sucio = true;
    let avance = -1;
    let base;

    /** Letra de una tecla con el estilo puesto, si el teclado global está activo. */
    teclado.leyenda = (texto) =>
        estado.global && K.estilo(estado.estilo).enVivo ? K.convertir(texto, estado.estilo) : texto;

    /** Calcula la cámara de reposo: el teclado ocupa el ancho y empieza donde termina el texto. */
    function encuadrar() {
        if (teclado.compacto !== chica()) {
            const antes = gata.tecla?.texto;
            teclado.distribuir(chica());
            gata.t = 1;
            gata.tecla = teclado.buscar(antes || "k") ?? teclado.teclas[0];
        }
        teclado.medir();
        gata.tamano = teclado.compacto ? 1.75 : 1.5;
        const angulo = teclado.compacto ? 0.5 : 0.9;
        const escala = (teclado.w * 0.95) / ((teclado.ancho + 0.8) * 1.12);
        const fondo = dicho.offsetTop + dicho.offsetHeight;
        const mitad = (teclado.alto / 2 + 0.4) * escala * Math.cos(angulo) * 0.86;
        const hueco = escala * (teclado.compacto ? 0.9 : 0.95);
        base = {
            x: teclado.ancho / 2,
            y: teclado.alto / 2,
            angulo,
            escala,
            distancia: 13,
            px: teclado.w / 2,
            // En el celular queda a media altura entre el texto y el interruptor; en la PC, pegado al borde de abajo.
            py: teclado.compacto
                ? Math.max(fondo + hueco + mitad, (fondo + teclado.h - 40) / 2)
                : Math.max(teclado.h * 0.66, fondo + hueco + mitad),
            giro: 0,
        };
        sucio = true;
        avance = -1;
    }

    /** En la portada el interruptor sube al costado del texto, para no tapar el teclado. */
    function colocarInterruptor(arriba) {
        const boton = $("global");
        const libre = arriba && innerWidth >= 1100;
        const fila = document.querySelector(".mando");
        const destino = dicho.offsetTop + fila.offsetTop + (fila.offsetHeight - boton.offsetHeight) / 2;
        boton.style.translate = libre ? `0 ${destino - boton.offsetTop}px` : "";
    }

    /** Cámara para un avance `p` del desplazamiento: de la vista general a estar dentro de la tecla L. */
    function camara(p) {
        const puerta = teclado.teclas.find((t) => t.clase === "puerta");
        const e = suave(p);
        const llega = suave(limitar(p * 1.7));
        const lleno = Math.max(teclado.w, teclado.h) / 0.5;
        return {
            x: mezclar(base.x, puerta.x + 0.5, llega),
            y: mezclar(base.y, puerta.y + 0.46, llega),
            angulo: mezclar(base.angulo + raton.sy * 0.05, 0, e),
            escala: Math.exp(mezclar(Math.log(base.escala), Math.log(lleno), e)),
            distancia: base.distancia,
            px: mezclar(base.px, teclado.w / 2, llega),
            py: mezclar(base.py, teclado.h / 2, llega),
            giro: mezclar(raton.sx * -0.035, 0, e),
            letra: 1 - limitar((p - 0.7) / 0.2),
        };
    }

    // Kaomi vuelve a escribir la frase una y otra vez, cada vez con otra letra.
    const PASADAS = [
        "script_negrita",
        "circulos",
        "monoespacio",
        "cuadros_negros",
        "fraktur_negrita",
        "doble_trazo",
        "diana",
        "burbujas_negras",
        "sans_negrita_cursiva",
        "normal",
    ];
    const letrasFrase = [...K.FRASE].filter((c) => c !== " ");
    let turno = 0;
    let pasada = 0;
    let espera = 1.1;
    let sinTocar = 0;

    /** Da el siguiente paso de Kaomi sobre la frase. */
    function pasear() {
        const letra = letrasFrase[turno];
        const tecla = teclado.buscar(letra) ?? teclado.buscar(" ");
        gata.saltar(tecla, 0.3, () => {
            const hueco = document.querySelectorAll("#renglon .renglon__letra")[turno];
            if (estado.texto || !hueco) return;
            hueco.textContent = K.convertir(letra, PASADAS[pasada]);
            hueco.classList.remove("renglon__letra--nueva");
            void hueco.offsetWidth;
            hueco.classList.add("renglon__letra--nueva");
            if (++turno === letrasFrase.length) {
                turno = 0;
                pasada = (pasada + 1) % PASADAS.length;
                espera = 1.4;
            }
        });
        espera = 0.36;
    }

    /** Hunde la tecla de un carácter, manda a Kaomi y lanza la letra hacia el renglón. */
    function responder(caracter) {
        const tecla = teclado.buscar(caracter);
        if (!tecla) return;
        K.sonar("tecla", Math.round(tecla.x) + tecla.y);
        teclado.hundir(tecla);
        const lienzo = $("teclado").getBoundingClientRect();
        const fin = K.finDelRenglon();
        const destino = [fin.left + fin.width / 2 - lienzo.left, fin.top + fin.height / 2 - lienzo.top];
        if (!quieto) {
            teclado.lanzar(tecla, K.convertir(caracter, estado.estilo), destino);
            if (gata.tecla !== tecla) gata.saltar(tecla, 0.15);
        }
    }

    let ultimo = 0;
    let visible = true;
    /** Un cuadro de la portada. */
    function cuadro(ahora) {
        if (!visible) return;
        const dt = Math.min(0.05, (ahora - ultimo) / 1000 || 0.016);
        ultimo = ahora;

        // 1. Avance según el desplazamiento.
        const p = limitar(scrollY / Math.max(1, portada.offsetHeight - innerHeight));
        if (p !== avance) {
            avance = p;
            sucio = true;
            dicho.style.opacity = limitar(1 - p * 5);
            dicho.style.transform = `translateY(${-p * 260}px)`;
            dicho.style.visibility = p > 0.22 ? "hidden" : "";
            gata.sube = p * p * 60;
            gata.elemento.style.opacity = limitar(1.7 - p * 5);
            colocarInterruptor(p < 0.06);
            document.querySelector(".barra").classList.toggle("barra--fija", p > 0.2);
        }

        // 2. Kaomi: pasea sola, sigue lo que se escribe o se duerme.
        if (p < 0.15) {
            sinTocar += dt;
            if (!estado.texto && (espera -= dt) <= 0 && gata.t >= 1) pasear();
            const dormida = Boolean(estado.texto) && sinTocar > 7;
            gata.elemento.classList.toggle("gata--dormida", dormida);
            K.cara(gata.elemento, dormida ? "－ω－" : estado.texto ? "≧▽≦" : gata.t < 1 ? "◕ᴗ◕" : "・ω・");
        }

        // 3. Ratón con inercia, animaciones y dibujo solo si algo cambió.
        const [dx, dy] = [raton.x - raton.sx, raton.y - raton.sy];
        raton.sx += dx * Math.min(1, dt * 5);
        raton.sy += dy * Math.min(1, dt * 5);
        const mueve = Math.abs(dx) + Math.abs(dy) > 0.004;
        teclado.camara = camara(p);
        const salta = gata.avanzar(dt);
        if (teclado.avanzar(dt) || salta || mueve || sucio) teclado.dibujar();
        sucio = false;
        requestAnimationFrame(cuadro);
    }

    /** Dibujo único para «reducir movimiento». */
    function quieta() {
        teclado.camara = camara(0);
        colocarInterruptor(scrollY < innerHeight * 0.3);
        teclado.camara.giro = 0;
        gata.avanzar(0);
        teclado.dibujar();
    }

    const redibujar = () => {
        sucio = true;
        if (quieto) quieta();
    };

    /** Pulsa la tecla que está bajo el puntero. */
    function tocarTeclado(evento) {
        if (avance > 0.12) return;
        const tecla = teclado.tocar(evento.offsetX, evento.offsetY);
        if (!tecla) return;
        // Las letras avisan por «kaomoji:escribir»; las demás se hunden aquí.
        if (tecla.accion !== "letra" && tecla.accion !== "espacio") {
            teclado.hundir(tecla);
            if (!["sonido", "luz", "global", "copiar"].includes(tecla.accion)) K.sonar("tecla", tecla.y * 2);
        }
        K.pulsar(tecla);
        if (quieto) quieta();
    }
    // Con el ratón responde al bajar el botón; con el dedo, al soltar, para que desplazar la página no escriba.
    $("teclado").addEventListener("pointerdown", (evento) => evento.pointerType === "mouse" && tocarTeclado(evento));
    $("teclado").addEventListener("click", (evento) => evento.pointerType !== "mouse" && tocarTeclado(evento));
    addEventListener("pointermove", (evento) => {
        raton.x = (evento.clientX / innerWidth) * 2 - 1;
        raton.y = (evento.clientY / innerHeight) * 2 - 1;
    });
    document.addEventListener("kaomoji:escribir", ({ detail }) => {
        sinTocar = 0;
        turno = 0;
        espera = 1.2;
        if (detail.caracter) responder(detail.caracter);
        redibujar();
    });
    document.addEventListener("kaomoji:global", () => {
        for (const tecla of teclado.teclas) if (tecla.clase === "oro") teclado.hundir(tecla, estado.global);
        for (const tecla of teclado.teclas) if (tecla.clase === "oro" && !estado.global) teclado.soltar(tecla);
        redibujar();
    });
    document.addEventListener("kaomoji:estilo", () => {
        turno = 0;
        redibujar();
    });

    // ---------- Pie: Kaomi se durmió sobre la Z ----------

    const pie = new K.Teclado($("teclado-pie"), true);
    const dormilona = new Gata($("gata-pie"), pie, 1.9);
    let zetas = 10;

    /** Dibuja el teclado del pie; casi siempre está quieto. */
    function dibujarPie() {
        pie.medir();
        const escala = (pie.w * 0.9) / 12;
        pie.camara = { x: 5, y: 2, angulo: 0.86, escala, distancia: 13, px: pie.w / 2, py: pie.h * 0.6, giro: 0 };
        dormilona.poner(pie.buscar("z"));
        pie.avanzar(0.2);
        pie.dibujar();
        dormilona.avanzar(0);
    }
    K.cara($("gata-pie"), "－ω－");
    $("gata-pie").classList.add("gata--dormida");
    $("gata-pie").insertAdjacentHTML("beforeend", '<span class="gata__zz">zZ</span>');

    // ---------- Arranque del dibujo ----------

    gata.poner(teclado.buscar("k"));
    encuadrar();
    if (quieto) quieta();
    else requestAnimationFrame(cuadro);
    dibujarPie();
    addEventListener("resize", () => {
        encuadrar();
        dibujarPie();
        if (quieto) quieta();
    });
    document.addEventListener("kaomoji:luz", () => {
        for (const t of [teclado, pie]) t.leerColores();
        redibujar();
        pie.dibujar();
    });
    // Las tipografías llegan después del primer dibujo.
    document.fonts.load("50px Mochiy", "Aa").then(() => {
        encuadrar();
        dibujarPie();
        redibujar();
    });
    document.fonts.addEventListener("loadingdone", redibujar);

    new IntersectionObserver(([entrada]) => {
        const antes = visible;
        visible = entrada.isIntersecting;
        if (visible && !antes && !quieto) requestAnimationFrame(cuadro);
    }).observe(portada);

    /** Llama a `funcion` cada `ms` mientras el elemento esté a la vista. */
    function mientrasSeVea(elemento, ms, funcion) {
        let reloj;
        new IntersectionObserver(([entrada]) => {
            clearInterval(reloj);
            if (entrada.isIntersecting) reloj = setInterval(funcion, ms);
        }).observe(elemento);
    }
    if (!quieto) {
        mientrasSeVea($("zetas"), 420, () => {
            zetas = zetas > 44 ? 1 : zetas + 1;
            const estilo = alAzar(estilos.filter((e) => e.tipo === "tabla"));
            const letra = document.createElement("span");
            letra.textContent = K.convertir("z", estilo.id);
            if (zetas === 1) $("zetas").replaceChildren();
            $("zetas").append(letra);
        });
    }

    // ---------- La mesa ----------

    let volando = false;
    /** (╯°□°)╯︵ ┻━┻ y después Kaomi la vuelve a poner. */
    K.voltear = async () => {
        if (volando) return;
        volando = true;
        const mesa = $("mesa");
        K.sonar("mesa");
        if (!quieto) {
            await mesa.animate(
                [
                    { transform: "none", easing: "ease-in" },
                    { transform: "translateY(16px) rotate(-3deg)", offset: 0.14, easing: "ease-out" },
                    { transform: "translate(16%, -46%) rotate3d(0.5, 0.2, 1, 150deg)", opacity: 1, offset: 0.66 },
                    { transform: "translate(34%, 30%) rotate3d(0.5, 0.2, 1, 214deg) scale(0.7)", opacity: 0 },
                ],
                { duration: 950, fill: "forwards" }
            ).finished;
        }
        mesa.parentElement.classList.add("comedor--vacio");
        await new Promise((listo) => setTimeout(listo, 1100));
        mesa.getAnimations().forEach((a) => a.cancel());
        mesa.parentElement.classList.remove("comedor--vacio");
        K.globo(
            "ella",
            alAzar(kaomojis.find((g) => g.nombre === "Voltear la mesa").elementos),
            "Perdón. Ya la puse en su lugar"
        );
        if (!quieto) {
            K.sonar("tecla", 0);
            await mesa.animate(
                [
                    { transform: "translateY(-60%) rotate(-7deg)", opacity: 0, easing: "ease-in" },
                    { transform: "translateY(0) rotate(0)", opacity: 1, offset: 0.55, easing: "ease-out" },
                    { transform: "translateY(-16px) rotate(1.5deg)", offset: 0.75, easing: "ease-in" },
                    { transform: "none" },
                ],
                { duration: 620 }
            ).finished;
        }
        volando = false;
    };

    // ---------- Piscina de caritas ----------

    const piscina = $("piscina");
    let cuerpos = [];
    let arrastre = null;
    let tocada = false;
    let simulando = false;
    let calma = 0;
    let ultimoChoque = 0;

    /** Cambia el grupo visible. Con movimiento, lo anterior cae por el fondo y lo nuevo llueve. */
    function abrirEstante(indice) {
        const grupo = kaomojis[indice];
        const botones = grupo.elementos.map((texto) => {
            const boton = document.createElement("button");
            boton.type = "button";
            boton.className = "carita letra";
            boton.dataset.copiar = texto;
            boton.textContent = texto;
            return boton;
        });
        if (quieto) return piscina.replaceChildren(...botones);
        for (const cuerpo of cuerpos) cuerpo.sale = true;
        piscina.append(...botones);
        medirPiscina();
        soltar(botones);
    }

    const medidas = { w: 0, h: 0 };
    /** La piscina crece si el grupo es muy grande para la pantalla. */
    function medirPiscina() {
        piscina.style.height = "";
        medidas.w = piscina.clientWidth;
        const area = [...piscina.children].reduce(
            (suma, b, i) => (cuerpos[i]?.sale ? suma : suma + b.offsetWidth * 44),
            0
        );
        const minimo = piscina.clientHeight;
        const alto = Math.max(minimo, area / 0.55 / medidas.w);
        if (alto > minimo) piscina.style.height = `${alto}px`;
        medidas.h = piscina.clientHeight;
    }

    /** Cada carita es una cápsula: dos puntos unidos por una barra, con círculos a lo largo. */
    function soltar(botones) {
        botones.forEach((boton, i) => {
            let ancho = boton.offsetWidth;
            const tope = medidas.w * 0.9;
            const escala = ancho > tope ? tope / ancho : 1;
            ancho *= escala;
            const r = (44 * escala) / 2;
            const largo = Math.max(0.01, ancho - 2 * r);
            const x = r + Math.random() * Math.max(1, medidas.w - ancho);
            const y = -60 - i * 26 - Math.random() * 60;
            const giro = (Math.random() - 0.5) * 0.7;
            const puntos = [
                { x, y },
                { x: x + largo * Math.cos(giro), y: y + largo * Math.sin(giro) },
            ];
            for (const q of puntos) Object.assign(q, { px: q.x, py: q.y });
            const cantidad = largo < 4 ? 1 : Math.ceil(largo / (r * 0.95)) + 1;
            const marcas = Array.from({ length: cantidad }, (_, n) => (cantidad === 1 ? 0.5 : n / (cantidad - 1)));
            cuerpos.push({ boton, puntos, r, largo, marcas, escala, medio: boton.offsetWidth / 2 });
        });
        simular();
    }

    const punto = (c, s) => [mezclar(c.puntos[0].x, c.puntos[1].x, s), mezclar(c.puntos[0].y, c.puntos[1].y, s)];

    /** Empuja un cuerpo por un punto intermedio, repartiendo el desplazamiento entre sus extremos. */
    function empujar(c, s, dx, dy) {
        const [a, b] = c.puntos;
        const divisor = (1 - s) ** 2 + s ** 2;
        a.x += (dx * (1 - s)) / divisor;
        a.y += (dy * (1 - s)) / divisor;
        b.x += (dx * s) / divisor;
        b.y += (dy * s) / divisor;
    }

    /** Separa dos cápsulas que se tocan. */
    function chocar(a, b) {
        const alcance = a.r + b.r;
        for (const s of a.marcas) {
            const [ax, ay] = punto(a, s);
            for (const t of b.marcas) {
                const [bx, by] = punto(b, t);
                const [dx, dy] = [bx - ax, by - ay];
                const d2 = dx * dx + dy * dy;
                if (d2 >= alcance * alcance || d2 < 0.0001) continue;
                const d = Math.sqrt(d2);
                const f = ((alcance - d) / d) * 0.42;
                empujar(a, s, -dx * f, -dy * f);
                empujar(b, t, dx * f, dy * f);
            }
        }
    }

    /** Un paso de física (Verlet): gravedad, choques, barras y paredes. */
    function paso(dt) {
        let movimiento = 0;
        for (const c of cuerpos) {
            // Tienden a acostarse, para que se puedan leer.
            const [a, b] = c.puntos;
            if (c.largo > 4 && arrastre?.cuerpo !== c) {
                const vuelta = (b.y - a.y) * 0.02;
                a.y += vuelta;
                b.y -= vuelta;
            }
            for (const q of c.puntos) {
                const [vx, vy] = [(q.x - q.px) * 0.985, (q.y - q.py) * 0.985];
                [q.px, q.py] = [q.x, q.y];
                q.x += limitar(vx, -34, 34);
                q.y += limitar(vy, -34, 34) + 1900 * dt * dt;
                movimiento += Math.abs(vx) + Math.abs(vy);
            }
        }
        for (let vuelta = 0; vuelta < 5; vuelta++) {
            if (arrastre) {
                const [x, y] = punto(arrastre.cuerpo, arrastre.s);
                empujar(arrastre.cuerpo, arrastre.s, (arrastre.x - x) * 0.35, (arrastre.y - y) * 0.35);
            }
            for (let i = 0; i < cuerpos.length; i++) {
                const a = cuerpos[i];
                if (a.sale) continue;
                for (let j = i + 1; j < cuerpos.length; j++) {
                    const b = cuerpos[j];
                    if (b.sale) continue;
                    // Descarte rápido por distancia entre centros.
                    const [cx, cy] = [punto(a, 0.5), punto(b, 0.5)];
                    if (Math.hypot(cx[0] - cy[0], cx[1] - cy[1]) < (a.largo + b.largo) / 2 + a.r + b.r) chocar(a, b);
                }
            }
            for (const c of cuerpos) {
                const [a, b] = c.puntos;
                const [dx, dy] = [b.x - a.x, b.y - a.y];
                const d = Math.hypot(dx, dy) || 0.001;
                const f = (d - c.largo) / d / 2;
                a.x += dx * f;
                a.y += dy * f;
                b.x -= dx * f;
                b.y -= dy * f;
                for (const q of c.puntos) {
                    q.x = limitar(q.x, c.r, medidas.w - c.r);
                    if (!c.sale && q.y > medidas.h - c.r) {
                        const caida = q.y - q.py;
                        q.y = medidas.h - c.r;
                        q.px += (q.x - q.px) * 0.12;
                        if (tocada && caida > 9 && performance.now() - ultimoChoque > 70) {
                            ultimoChoque = performance.now();
                            K.sonar("choque", Math.min(1, caida / 24));
                        }
                    }
                }
            }
        }
        return movimiento / Math.max(1, cuerpos.length);
    }

    /** Mueve los botones a donde quedaron sus cápsulas. */
    function colocar() {
        for (const c of cuerpos) {
            const [a, b] = c.puntos;
            const [x, y] = punto(c, 0.5);
            let giro = c.largo < 4 ? 0 : Math.atan2(b.y - a.y, b.x - a.x);
            // Nunca cabeza abajo: una carita al revés no se lee.
            if (Math.abs(giro) > Math.PI / 2) giro += Math.PI;
            c.boton.style.transform = `translate(${x - c.medio}px, ${y - 22}px) rotate(${giro}rad) scale(${c.escala})`;
        }
    }

    /** Corre la simulación hasta que todo se queda quieto. */
    function simular() {
        calma = 0;
        if (simulando) return;
        simulando = true;
        const cuadroPiscina = () => {
            const movimiento = paso(1 / 60);
            cuerpos = cuerpos.filter((c) => {
                const fuera = c.sale && c.puntos[0].y > medidas.h + 90 && c.puntos[1].y > medidas.h + 90;
                if (fuera) c.boton.remove();
                return !fuera;
            });
            colocar();
            calma = movimiento < 1.1 && !arrastre ? calma + 1 : 0;
            simulando = calma < 45;
            if (simulando) requestAnimationFrame(cuadroPiscina);
        };
        requestAnimationFrame(cuadroPiscina);
    }

    /** Posición del puntero dentro de la piscina. */
    const enPiscina = (evento) => {
        const caja = piscina.getBoundingClientRect();
        return [evento.clientX - caja.left, evento.clientY - caja.top];
    };

    if (!quieto) {
        piscina.addEventListener("pointerdown", (evento) => {
            const boton = evento.target.closest(".carita");
            const cuerpo = cuerpos.find((c) => c.boton === boton && !c.sale);
            if (!cuerpo) return;
            const [x, y] = enPiscina(evento);
            const [a, b] = cuerpo.puntos;
            const s =
                cuerpo.largo < 4
                    ? 0.5
                    : limitar(((x - a.x) * (b.x - a.x) + (y - a.y) * (b.y - a.y)) / cuerpo.largo ** 2);
            arrastre = { cuerpo, s, x, y, x0: x, y0: y, puntero: evento.pointerId };
            delete boton.dataset.arrastrada;
            tocada = true;
            simular();
        });
        addEventListener("pointermove", (evento) => {
            if (!arrastre || evento.pointerId !== arrastre.puntero) return;
            [arrastre.x, arrastre.y] = enPiscina(evento);
            // Si se movió, al soltar no cuenta como toque para copiar.
            if (Math.hypot(arrastre.x - arrastre.x0, arrastre.y - arrastre.y0) > 8)
                arrastre.cuerpo.boton.dataset.arrastrada = "si";
        });
        for (const fin of ["pointerup", "pointercancel"]) addEventListener(fin, () => (arrastre = null));

        piscina.classList.add("piscina--viva");
        const estrenar = new IntersectionObserver(
            ([entrada]) => {
                if (!entrada.isIntersecting) return;
                estrenar.disconnect();
                medirPiscina();
                soltar([...piscina.children]);
            },
            { threshold: 0.25 }
        );
        // Hasta que se vea, las caritas esperan arriba, fuera de la piscina.
        for (const boton of piscina.children) {
            boton.textContent = boton.dataset.copiar; // sin los saltos de línea del HTML
            boton.style.transform = "translateY(-90px)";
        }
        estrenar.observe(piscina);
        let anchoPrevio = innerWidth;
        addEventListener("resize", () => {
            if (innerWidth === anchoPrevio || !cuerpos.length) return;
            anchoPrevio = innerWidth;
            medirPiscina();
            simular();
        });
    }

    $("estantes").addEventListener("click", ({ target }) => {
        const boton = target.closest("[data-estante]");
        if (!boton) return;
        for (const otro of $("estantes").children) otro.setAttribute("aria-pressed", otro === boton);
        K.sonar("elegir", Number(boton.dataset.estante));
        abrirEstante(Number(boton.dataset.estante));
    });
})();
