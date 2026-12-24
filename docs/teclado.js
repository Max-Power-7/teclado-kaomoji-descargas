/**
 * El teclado gigante: un dibujo en perspectiva hecho por código, sin imágenes ni bibliotecas.
 *
 * El mundo es plano y se mide en teclas: `x` hacia la derecha, `y` hacia quien mira y `z` hacia arriba. Cada
 * tecla es un tronco: la silueta es la envolvente de su base y su cara, así que las esquinas redondas salen
 * bien desde cualquier ángulo. La cámara puede inclinarse, girar hacia una tecla y acercarse hasta que esa
 * tecla llena la pantalla.
 */
(() => {
    const K = globalThis.K;
    const ALTO = 0.46;

    /** Filas del teclado: [texto, ancho, clase, acción]. Una letra suelta es una tecla común. */
    const NORMAL = [
        [["º", 1], ..."1234567890", ["⌫", 2, "mod", "borrar"]],
        [["↹", 1.5, "mod", "otro"], ..."QWERTYUIOP", ["(◕‿◕)", 1.5, "acento", "carita"]],
        [["⇪", 1.3, "mod", "mayus"], ..."ASDFGHJKLÑ", ["copiar", 1.7, "mod", "copiar"]],
        [["⇧", 1.9, "mod", "mayus"], ..."ZXCVBNM", ",", ".", "?", ["♪", 1.1, "mod", "sonido"]],
        [
            ["Ctrl", 1.6, "oro", "global"],
            ["Alt", 1.6, "oro", "global"],
            ["", 6.6, "", "espacio"],
            ["☾", 1.6, "mod", "luz"],
            ["¿?", 1.6, "acento", "azar"],
        ],
    ];
    /** Versión de celular: diez teclas por fila para que quepa el dedo. */
    const COMPACTO = [
        [..."QWERTYUIOP"],
        [..."ASDFGHJKLÑ"],
        [["⇧", 1.5, "mod", "mayus"], ..."ZXCVBNM", ["⌫", 1.5, "mod", "borrar"]],
        [
            ["Ctrl", 1.35, "oro", "global"],
            ["Alt", 1.25, "oro", "global"],
            ["", 4.6, "", "espacio"],
            ["◕‿◕", 1.4, "acento", "carita"],
            ["¿?", 1.4, "acento", "azar"],
        ],
    ];

    /** Mezcla lineal. */
    const mezclar = (a, b, t) => a + (b - a) * t;
    K.mezclar = mezclar;

    /** Envolvente convexa (cadena monótona) de una lista de puntos [x, y]. */
    function envolvente(puntos) {
        const p = [...puntos].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
        const cruz = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
        const cadena = (lista) => {
            const s = [];
            for (const q of lista) {
                while (s.length > 1 && cruz(s[s.length - 2], s[s.length - 1], q) <= 0) s.pop();
                s.push(q);
            }
            s.pop();
            return s;
        };
        return [...cadena(p), ...cadena(p.reverse())];
    }

    /** Puntos del contorno de un rectángulo redondeado, en el sentido de las agujas del reloj. */
    function redondeado(x0, y0, x1, y1, r, pasos = 5) {
        const puntos = [];
        const esquinas = [
            [x1 - r, y0 + r, -Math.PI / 2],
            [x1 - r, y1 - r, 0],
            [x0 + r, y1 - r, Math.PI / 2],
            [x0 + r, y0 + r, Math.PI],
        ];
        for (const [cx, cy, a] of esquinas) {
            for (let i = 0; i <= pasos; i++) {
                const t = a + ((Math.PI / 2) * i) / pasos;
                puntos.push([cx + r * Math.cos(t), cy + r * Math.sin(t)]);
            }
        }
        return puntos;
    }

    K.Teclado = class {
        /** `lienzo`: el canvas. `compacto`: distribución de celular. */
        constructor(lienzo, compacto) {
            this.lienzo = lienzo;
            this.ctx = lienzo.getContext("2d");
            this.particulas = [];
            this.leyenda = (texto) => texto;
            this.distribuir(compacto);
            this.leerColores();
        }

        /** Coloca las teclas de la distribución elegida. */
        distribuir(compacto) {
            this.compacto = compacto;
            this.teclas = [];
            const filas = compacto ? COMPACTO : NORMAL;
            filas.forEach((fila, y) => {
                let x = 0;
                for (const dato of fila) {
                    const [texto, ancho = 1, clase = "", accion = "letra"] = Array.isArray(dato) ? dato : [dato];
                    const comun = accion === "letra";
                    this.teclas.push({
                        texto,
                        x,
                        y,
                        ancho,
                        clase: texto === "F" ? "oro" : texto === "L" ? "puerta" : clase,
                        accion,
                        estilable: comun && /[A-Z0-9]/.test(texto),
                        hundida: 0,
                        meta: 0,
                        luz: 0,
                    });
                    x += ancho;
                }
            });
            this.ancho = compacto ? 10 : 13;
            this.alto = filas.length;
            this.orden = [...this.teclas].sort((a, b) => a.y - b.y || a.x - b.x);
        }

        /** Tecla con ese texto (sin distinguir mayúsculas ni tildes, salvo la ñ), o undefined. */
        buscar(texto) {
            if (texto === " ") return this.teclas.find((t) => t.accion === "espacio");
            const limpio = /ñ/i.test(texto) ? "Ñ" : K.normalizar(texto).toUpperCase();
            return this.teclas.find((t) => t.texto === limpio || (t.texto === "?" && "¿?¡!".includes(texto)));
        }

        /** Los colores salen de la hoja de estilos: así el teclado sigue el modo día o noche. */
        leerColores() {
            const css = getComputedStyle(document.documentElement);
            const color = (nombre) => css.getPropertyValue(nombre).trim();
            this.colores = Object.fromEntries(
                ["base", "mod", "acento", "oro", "puerta"].map((clase) => [
                    clase,
                    {
                        cara: color(`--k-${clase}`),
                        canto: color(`--k-${clase}-canto`),
                        texto: color(`--k-${clase}-texto`),
                    },
                ])
            );
            this.placa = color("--k-placa");
            this.placaCanto = color("--k-placa-canto");
            this.sombra = color("--k-sombra");
            this.brillo = color("--k-brillo");
            this.resplandor = Number(color("--k-resplandor")) || 0;
        }

        /** Ajusta el tamaño real del canvas a la densidad de la pantalla. */
        medir() {
            const caja = this.lienzo.getBoundingClientRect();
            this.densidad = Math.min(devicePixelRatio || 1, 2);
            this.w = caja.width;
            this.h = caja.height;
            this.lienzo.width = Math.round(caja.width * this.densidad);
            this.lienzo.height = Math.round(caja.height * this.densidad);
        }

        /** Pasa un punto del mundo a la pantalla: [x, y, escala]. */
        proyectar(x, y, z = 0) {
            const c = this.camara;
            const dx = x - c.x;
            const dy = y - c.y;
            const giro = c.giro ?? 0;
            const rx = dx * Math.cos(giro) - dy * Math.sin(giro);
            const ry = dx * Math.sin(giro) + dy * Math.cos(giro);
            const arriba = ry * Math.cos(c.angulo) - z * Math.sin(c.angulo);
            const cerca = ry * Math.sin(c.angulo) + z * Math.cos(c.angulo);
            const escala = (c.escala * c.distancia) / Math.max(0.05, c.distancia - cerca);
            return [c.px + rx * escala, c.py + arriba * escala, escala];
        }

        /** Altura actual de la cara de una tecla. */
        altura = (tecla) => ALTO * (1 - 0.6 * tecla.hundida);

        /** Centro de la cara de una tecla en la pantalla. */
        centro(tecla, z = 0) {
            return this.proyectar(tecla.x + tecla.ancho / 2, tecla.y + 0.5, this.altura(tecla) + z);
        }

        /** Hunde una tecla; vuelve sola salvo que `sostener` sea verdadero. */
        hundir(tecla, sostener = false) {
            tecla.meta = 1;
            tecla.luz = 1;
            tecla.sostenida = sostener;
        }

        /** Suelta una tecla sostenida. */
        soltar(tecla) {
            tecla.sostenida = false;
        }

        /** Lanza un texto desde una tecla hasta un punto del canvas. */
        lanzar(tecla, texto, destino) {
            const [x, y, escala] = this.centro(tecla, 0.3);
            this.particulas.push({ texto, x, y, destino, tam: escala * 0.6, t: 0 });
        }

        /** Avanza las animaciones `dt` segundos. Devuelve si todavía hay algo moviéndose. */
        avanzar(dt) {
            let activo = this.particulas.length > 0;
            for (const t of this.teclas) {
                const rapidez = t.meta ? 34 : 13;
                t.hundida += (t.meta - t.hundida) * Math.min(1, dt * rapidez);
                if (t.meta && t.hundida > 0.92 && !t.sostenida) t.meta = 0;
                t.luz = Math.max(0, t.luz - dt * 1.6);
                if (t.hundida > 0.004 || t.luz > 0) activo = true;
            }
            for (const p of this.particulas) p.t += dt * 2.6;
            this.particulas = this.particulas.filter((p) => p.t < 1);
            return activo;
        }

        /** Traza un polígono ya proyectado. */
        trazar(puntos) {
            this.ctx.beginPath();
            puntos.forEach(([x, y], i) => (i ? this.ctx.lineTo(x, y) : this.ctx.moveTo(x, y)));
            this.ctx.closePath();
        }

        /** Proyecta un contorno a una altura fija. */
        contorno = (puntos, z) => puntos.map(([x, y]) => this.proyectar(x, y, z));

        /** Dibuja el cuadro completo: sombra, placa y teclas de atrás hacia adelante. */
        dibujar() {
            const { ctx } = this;
            ctx.setTransform(this.densidad, 0, 0, this.densidad, 0, 0);
            ctx.clearRect(0, 0, this.w, this.h);
            const [a, b] = [this.ancho, this.alto];

            // 1. Sombra sobre la mesa y placa del teclado.
            const placa = redondeado(-0.38, -0.38, a + 0.38, b + 0.38, 0.42, 8);
            ctx.fillStyle = this.sombra;
            this.trazar(this.contorno(redondeado(-0.3, -0.1, a + 0.75, b + 1, 0.5, 8), -0.5));
            ctx.fill();
            const arriba = this.contorno(placa, 0);
            ctx.fillStyle = this.placaCanto;
            this.trazar(envolvente([...this.contorno(placa, -0.5), ...arriba]));
            ctx.fill();
            ctx.fillStyle = this.placa;
            this.trazar(arriba);
            ctx.fill();

            // 2. Teclas.
            for (const tecla of this.orden) this.dibujarTecla(tecla);

            // 3. Letras que vuelan hacia el renglón.
            ctx.setTransform(this.densidad, 0, 0, this.densidad, 0, 0);
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            for (const p of this.particulas) {
                const t = 1 - (1 - p.t) ** 2;
                const x = mezclar(p.x, p.destino[0], t);
                const y = mezclar(p.y, p.destino[1], t) - Math.sin(p.t * Math.PI) * 70;
                ctx.globalAlpha = Math.min(1, (1 - p.t) * 4);
                ctx.fillStyle = this.colores.oro.texto;
                ctx.font = `700 ${p.tam * (1 + p.t * 0.6)}px Mochiy, KaoMarcas, KaoCercos, Kao, sans-serif`;
                ctx.fillText(p.texto, x, y);
            }
            ctx.globalAlpha = 1;
        }

        /** Dibuja una tecla: resplandor, canto, frente, cara, borde pulido y letra. */
        dibujarTecla(tecla) {
            const { ctx } = this;
            const z = this.altura(tecla);
            const [x0, y0, x1, y1] = [tecla.x + 0.04, tecla.y + 0.04, tecla.x + tecla.ancho - 0.04, tecla.y + 0.96];

            // 1. Fuera de la pantalla no se dibuja (pasa con la cámara cerca).
            const [cx, cy, escala] = this.centro(tecla);
            const margen = escala * tecla.ancho;
            if (cx < -margen || cx > this.w + margen || cy < -margen || cy > this.h + margen) return;

            const color = this.colores[tecla.clase || "base"];
            // De cerca hacen falta más puntos para que las esquinas sigan siendo redondas.
            const pasos = escala > 260 ? 18 : 5;
            const cara = redondeado(x0 + 0.09, y0 + 0.05, x1 - 0.09, y1 - 0.13, 0.17, pasos);
            const base = this.contorno(redondeado(x0, y0, x1, y1, 0.13, pasos), 0);
            const tapa = this.contorno(cara, z);

            // 2. Luz por debajo: fija en modo noche, y un destello al pulsar.
            const luz = Math.max(this.resplandor, tecla.luz);
            if (luz > 0.02) {
                ctx.globalAlpha = luz * 0.55;
                ctx.fillStyle = this.brillo;
                this.trazar(this.contorno(redondeado(x0 - 0.04, y0 - 0.04, x1 + 0.04, y1 + 0.04, 0.12), 0));
                ctx.fill();
                ctx.globalAlpha = 1;
            }

            // 3. Canto (toda la silueta) y frente un poco más oscuro.
            ctx.fillStyle = color.canto;
            this.trazar(envolvente([...base, ...tapa]));
            ctx.fill();
            ctx.globalAlpha = 0.16;
            ctx.fillStyle = "#0a0626";
            const frente = [Math.ceil(pasos * 1.5) + 1, Math.floor(pasos * 2.5) + 3];
            this.trazar(envolvente([...base.slice(...frente), ...tapa.slice(...frente)]));
            ctx.fill();
            ctx.globalAlpha = 1;

            // 4. Cara, con el hueco pulido donde apoya el dedo.
            ctx.fillStyle = color.cara;
            this.trazar(tapa);
            ctx.fill();
            ctx.globalAlpha = 0.28;
            ctx.strokeStyle = "#fff";
            ctx.lineWidth = Math.max(1, escala * 0.022);
            this.trazar(this.contorno(redondeado(x0 + 0.13, y0 + 0.09, x1 - 0.13, y1 - 0.18, 0.13, pasos), z));
            ctx.stroke();
            ctx.globalAlpha = 1;

            this.escribir(tecla, z, color.texto);
        }

        /** Escribe la letra acostada sobre la cara: la perspectiva se aproxima con una transformación afín. */
        escribir(tecla, z, color) {
            const texto = tecla.estilable ? this.leyenda(tecla.texto) : tecla.texto;
            const opacidad = tecla.clase === "puerta" ? (this.camara.letra ?? 1) : 1;
            if (!texto || opacidad <= 0) return;
            const { ctx, densidad: d } = this;
            const [x, y] = [tecla.x + tecla.ancho / 2, tecla.y + 0.46];
            const [ox, oy] = this.proyectar(x, y, z);
            const [ax, ay] = this.proyectar(x + 0.05, y, z);
            const [bx, by] = this.proyectar(x, y + 0.05, z);
            // Se escribe a 100 px y se reduce: los navegadores no dibujan bien letras de menos de un píxel.
            const u = 1 / (0.05 * 100);
            ctx.setTransform(
                (ax - ox) * u * d,
                (ay - oy) * u * d,
                (bx - ox) * u * d,
                (by - oy) * u * d,
                ox * d,
                oy * d
            );
            const tam = tecla.accion === "letra" ? 50 : 32;
            ctx.font = `400 ${tam}px Mochiy, KaoMarcas, KaoCercos, Kao, sans-serif`;
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillStyle = color;
            ctx.globalAlpha = opacidad;
            ctx.fillText(texto, 0, 3, (tecla.ancho - 0.36) * 100);
            ctx.globalAlpha = 1;
            ctx.setTransform(d, 0, 0, d, 0, 0);
        }

        /** Tecla que está bajo un punto del canvas, o undefined. */
        tocar(px, py) {
            const dentro = (puntos) => {
                let si = false;
                for (let i = 0, j = puntos.length - 1; i < puntos.length; j = i++) {
                    const [xi, yi] = puntos[i];
                    const [xj, yj] = puntos[j];
                    if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) si = !si;
                }
                return si;
            };
            return [...this.orden].reverse().find((t) => {
                const marco = redondeado(t.x, t.y, t.x + t.ancho, t.y + 1, 0.1, 1);
                return dentro(envolvente([...this.contorno(marco, 0), ...this.contorno(marco, this.altura(t))]));
            });
        }
    };
})();
