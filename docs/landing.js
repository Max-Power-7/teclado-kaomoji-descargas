/**
 * Lo que funciona en la página: elegir letra, escribir, copiar, chatear, armar caritas y el teclado global.
 * El movimiento (cámara, saltos de Kaomi, piscina y mesa) está en `vida.js`.
 *
 * Lo que se escribe no se guarda ni sale del navegador: solo se recuerdan la letra, el tema y el sonido.
 */
(() => {
    const K = globalThis.K;
    const $ = (id) => document.getElementById(id);
    const { estilos, kaomojis, piezas, eleccionInicial } = K.datos;
    const raiz = document.documentElement;
    const FRASE = $("renglon").textContent.trim();
    const alAzar = (lista) => lista[Math.floor(Math.random() * lista.length)];
    const trozos = (texto) =>
        [...new Intl.Segmenter("es", { granularity: "grapheme" }).segment(texto)].map((s) => s.segment);
    K.quieto = matchMedia("(prefers-reduced-motion: reduce)").matches;
    K.FRASE = FRASE;
    K.alAzar = alAzar;

    /** Lee o guarda una preferencia; sin almacenamiento la página funciona igual. */
    const recordar = (clave, valor) => {
        try {
            if (valor === undefined) return localStorage.getItem(`kaomoji:${clave}`);
            localStorage.setItem(`kaomoji:${clave}`, valor);
        } catch {
            // Navegación privada o almacenamiento bloqueado.
        }
        return null;
    };

    /** Avisa a `vida.js` que algo cambió. */
    const avisarCambio = (nombre, detalle) =>
        document.dispatchEvent(new CustomEvent(`kaomoji:${nombre}`, { detail: detalle }));

    // ---------- Aviso y copia ----------

    let relojAviso;
    /** Muestra un mensaje breve sobre el borde inferior. */
    K.avisar = (texto) => {
        $("aviso").textContent = texto;
        $("aviso").classList.add("aviso--visible");
        clearTimeout(relojAviso);
        relojAviso = setTimeout(() => $("aviso").classList.remove("aviso--visible"), 2600);
    };

    /** Copia un texto y lo confirma; si el navegador no deja, lo muestra para copiarlo a mano. */
    K.copiar = async (texto) => {
        if (!texto.trim()) return K.avisar("Primero escribe algo");
        try {
            await navigator.clipboard.writeText(texto);
            K.sonar("copiar");
            K.avisar(`Copiado: ${texto}`);
            avisarCambio("copiado");
        } catch {
            K.avisar(`Cópialo a mano: ${texto}`);
        }
    };

    document.addEventListener("click", (evento) => {
        const boton = evento.target.closest("[data-copiar]");
        if (!boton || boton.dataset.arrastrada) return;
        K.copiar(boton.dataset.copiar);
        boton.classList.add("carita--copiada");
        setTimeout(() => boton.classList.remove("carita--copiada"), 900);
    });

    // ---------- Luz y sonido ----------

    K.conSonido = recordar("sonido") !== "no";
    $("sonido").setAttribute("aria-pressed", K.conSonido);
    K.cambiarSonido = () => {
        K.conSonido = !K.conSonido;
        $("sonido").setAttribute("aria-pressed", K.conSonido);
        recordar("sonido", K.conSonido ? "si" : "no");
        K.sonar("elegir", 4);
    };
    $("sonido").addEventListener("click", K.cambiarSonido);

    const pintarLuz = () => {
        const noche = raiz.dataset.tema === "noche";
        $("luz").setAttribute("aria-pressed", noche);
        document.querySelector('meta[name="theme-color"]').content = noche ? "#120c36" : "#b3a8ff";
    };
    K.cambiarLuz = () => {
        raiz.dataset.tema = raiz.dataset.tema === "noche" ? "dia" : "noche";
        recordar("tema", raiz.dataset.tema);
        pintarLuz();
        K.sonar("elegir", raiz.dataset.tema === "noche" ? 1 : 7);
        avisarCambio("luz");
    };
    pintarLuz();
    $("luz").addEventListener("click", K.cambiarLuz);

    // ---------- Renglón de la portada ----------

    const estado = (K.estado = { estilo: "negrita", global: false, texto: "", mayus: false });
    const renglon = $("renglon");

    /** Dibuja el renglón: una lista de textos, uno por letra. Las palabras no se parten salvo que no quepan. */
    function dibujarRenglon(letras, leido, conCursor) {
        const palabras = [[]];
        for (const letra of letras) letra === " " ? palabras.push([]) : palabras.at(-1).push(letra);
        const cajas = palabras.map((palabra) => {
            const caja = document.createElement("span");
            caja.className = "renglon__palabra";
            caja.append(
                ...palabra.map((letra) => {
                    const hueco = document.createElement("span");
                    hueco.className = "renglon__letra";
                    hueco.textContent = letra;
                    return hueco;
                })
            );
            return caja;
        });
        const interior = document.createElement("span");
        interior.setAttribute("aria-hidden", "true");
        interior.className = "renglon";
        interior.append(...cajas);
        if (conCursor) {
            const cursor = document.createElement("span");
            cursor.className = "renglon__cursor";
            cajas.at(-1).append(cursor);
        }
        renglon.replaceChildren(interior);
        renglon.setAttribute("aria-label", leido);
        const largo = trozos(letras.join("")).length;
        renglon.classList.toggle("renglon--largo", largo > 38);
        interior.classList.toggle("renglon--largo", largo > 38);
    }

    /** Texto de la portada con el estilo puesto, letra por letra. */
    function letrasDe(texto) {
        const estilo = K.estilo(estado.estilo);
        const convertido = K.convertir(texto, estado.estilo);
        if (!estilo.enVivo) return trozos(convertido);
        let posicion = 0;
        return [...texto].map((c) => {
            const letra = K.convertir(c, estado.estilo, posicion);
            if (/[a-z0-9]/i.test(c)) posicion++;
            return letra;
        });
    }

    /** Muestra lo escrito, o la frase de la portada si no hay nada. */
    K.pintarRenglon = (nueva = false) => {
        const texto = estado.texto || FRASE;
        dibujarRenglon(estado.texto ? letrasDe(texto) : [...texto], texto, Boolean(estado.texto));
        const ultima = [...renglon.querySelectorAll(".renglon__letra")].at(-1);
        if (nueva && estado.texto) ultima?.classList.add("renglon__letra--nueva");
        const muestra = K.convertir(estado.texto || "Hola 123", estado.estilo);
        $("muestra").textContent = muestra;
        $("muestra").classList.toggle("retrato__muestra--larga", trozos(muestra).length > 20);
    };

    /** Lugar de la pantalla donde termina el renglón; hacia ahí vuelan las letras. */
    K.finDelRenglon = () => {
        const letras = renglon.querySelectorAll(".renglon__letra");
        return (letras[letras.length - 1] ?? renglon).getBoundingClientRect();
    };

    const escribe = $("escribe");
    /** Cambia el texto de la portada. `caracter`: lo último que se escribió, para hundir su tecla. */
    function cambiarTexto(texto, caracter) {
        estado.texto = texto.slice(0, 60);
        if (escribe.value !== estado.texto) escribe.value = estado.texto;
        K.pintarRenglon(Boolean(caracter));
        avisarCambio("escribir", { caracter });
    }
    escribe.addEventListener("input", (evento) => {
        const borra = evento.inputType?.startsWith("delete");
        cambiarTexto(escribe.value, borra ? "" : (evento.data?.at(-1) ?? ""));
    });
    $("copiar").addEventListener("click", () => K.copiar(K.convertir(estado.texto || FRASE, estado.estilo)));
    $("copiar-muestra").addEventListener("click", () => K.copiar($("muestra").textContent));

    /** Lo que hace cada tecla del dibujo al tocarla. */
    K.pulsar = (tecla) => {
        const acciones = {
            letra: () => {
                const letra = estado.mayus ? tecla.texto : tecla.texto.toLowerCase();
                cambiarTexto(estado.texto + letra, letra);
            },
            espacio: () => cambiarTexto(`${estado.texto} `, " "),
            borrar: () => cambiarTexto(trozos(estado.texto).slice(0, -1).join("")),
            mayus: () => (estado.mayus = !estado.mayus),
            carita: () => cambiarTexto(estado.texto + alAzar(kaomojis[0].elementos)),
            otro: () => K.elegir(estilos[(estilos.findIndex((e) => e.id === estado.estilo) + 1) % estilos.length].id),
            azar: () => K.elegir(alAzar(estilos).id),
            copiar: () => K.copiar(K.convertir(estado.texto || FRASE, estado.estilo)),
            sonido: K.cambiarSonido,
            luz: K.cambiarLuz,
            global: () => K.encender(!estado.global),
        };
        acciones[tecla.accion]();
    };

    // ---------- Plantel de estilos ----------

    const fichas = [...document.querySelectorAll(".ficha")];
    let categoria = estilos[0].categoria;

    /** Muestra solo las fichas de un grupo («todas» las muestra juntas y más chicas). */
    function filtrar(nueva) {
        categoria = nueva;
        const todas = nueva === "todas";
        $("plantel").classList.toggle("plantel__fichas--todas", todas);
        for (const ficha of fichas) ficha.hidden = !todas && ficha.dataset.categoria !== nueva;
        for (const boton of $("categorias").children)
            boton.setAttribute("aria-pressed", boton.dataset.categoria === nueva);
    }

    /** Pone un estilo: ficha elegida, retrato, renglón, chat y, si está encendido, la página entera. */
    K.elegir = (id, silencio) => {
        const indice = estilos.findIndex((e) => e.id === id);
        if (indice < 0) return;
        const estilo = estilos[indice];
        estado.estilo = id;
        recordar("estilo", id);
        if (categoria !== "todas" && categoria !== estilo.categoria) filtrar(estilo.categoria);
        for (const ficha of fichas) {
            const elegida = ficha.dataset.estilo === id;
            ficha.setAttribute("aria-checked", elegida);
            ficha.tabIndex = elegida ? 0 : -1;
        }
        const costo = K.costo(estilo);
        $("numero").textContent = `${String(indice + 1).padStart(2, "0")} / ${estilos.length}`;
        $("nombre").textContent = estilo.nombre + (estilo.aproximado ? " ≈" : "");
        $("referencia").textContent = estilo.referencia || "No está";
        $("uso").textContent = estilo.enVivo ? "Mientras escribes" : "Convierte y copia";
        $("costo").textContent = estilo.enVivo
            ? `${costo} ${costo === 1 ? "carácter" : "caracteres"}`
            : "Rodea todo el texto";
        if (estilo.tipo === "reverso") $("costo").textContent = "Da vuelta el texto";
        K.pintarRenglon();
        if (!silencio) K.sonar("elegir", indice);
        if (estado.global) convertirPagina();
        avisarCambio("estilo");
    };

    $("categorias").addEventListener("click", ({ target }) => {
        const boton = target.closest("[data-categoria]");
        if (!boton) return;
        filtrar(boton.dataset.categoria);
        K.sonar("elegir", 3);
    });
    $("plantel").addEventListener("click", ({ target }) => {
        const ficha = target.closest(".ficha");
        if (ficha) K.elegir(ficha.dataset.estilo);
    });
    $("azar").addEventListener("click", () => K.elegir(alAzar(estilos).id));

    // Flechas para moverse por las fichas; Q y E para cambiar de grupo, como en la app.
    $("plantel").addEventListener("keydown", (evento) => {
        if (evento.ctrlKey || evento.altKey || evento.metaKey) return;
        const visibles = fichas.filter((f) => !f.hidden);
        const actual = visibles.indexOf(document.activeElement);
        const columnas = getComputedStyle($("plantel")).gridTemplateColumns.split(" ").length;
        const pasos = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: columnas, ArrowUp: -columnas };
        const tecla = evento.key.toLowerCase();
        if (evento.key in pasos) {
            const destino = visibles[(actual + pasos[evento.key] + visibles.length) % visibles.length];
            K.elegir(destino.dataset.estilo);
            destino.focus();
        } else if (tecla === "q" || tecla === "e") {
            const grupos = [...$("categorias").children].map((b) => b.dataset.categoria).slice(0, -1);
            const siguiente = (grupos.indexOf(categoria) + (tecla === "e" ? 1 : -1) + grupos.length) % grupos.length;
            const primero = estilos.find((e) => e.categoria === grupos[siguiente]);
            filtrar(primero.categoria);
            K.elegir(primero.id);
            fichas.find((f) => f.dataset.estilo === primero.id).focus();
        } else return;
        evento.preventDefault();
    });

    // ---------- Teclado global: la página entera cambia de letra ----------

    /** Partes que no se convierten: caritas, datos exactos, lo que ya tiene estilo y lo que solo oyen los lectores. */
    const APARTE =
        ".fijo, .letra, .kaomi, .oculto, #renglon, #mensajes, #aviso, #global-estado, .retrato dl, #numero, #nombre, code";
    const originales = new Map();

    /** Reúne los textos de la página la primera vez. */
    function reunirTextos() {
        const recorrido = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        while (recorrido.nextNode()) {
            const nodo = recorrido.currentNode;
            if (nodo.data.trim() && !nodo.parentElement.closest(APARTE)) originales.set(nodo, nodo.data);
        }
        // Los nombres de botones y enlaces se conservan para los lectores de pantalla.
        for (const control of document.querySelectorAll("a, button, summary")) {
            if (!control.hasAttribute("aria-label"))
                control.dataset.nombre = control.innerText.trim().replace(/\s+/g, " ");
        }
    }

    /** Convierte cada texto; lo visible cambia en una ola que sale del interruptor. */
    function convertirPagina() {
        if (!originales.size) reunirTextos();
        const vivo = estado.global && K.estilo(estado.estilo).enVivo;
        for (const control of document.querySelectorAll("[data-nombre]")) {
            vivo ? control.setAttribute("aria-label", control.dataset.nombre) : control.removeAttribute("aria-label");
        }
        for (const [nodo, original] of originales) {
            const texto = vivo ? K.convertir(original, estado.estilo) : original;
            const caja = nodo.parentElement.getBoundingClientRect();
            const visible = caja.bottom > 0 && caja.top < innerHeight;
            const distancia = Math.hypot(innerWidth - caja.left, innerHeight - caja.top);
            if (visible && !K.quieto) setTimeout(() => (nodo.data = texto), distancia * 0.4);
            else nodo.data = texto;
        }
    }

    /** Enciende o pausa el teclado global. */
    K.encender = (encendido) => {
        estado.global = encendido;
        $("global").setAttribute("aria-checked", encendido);
        $("global-estado").textContent = encendido ? "Activo" : "En pausa";
        convertirPagina();
        K.sonar(encendido ? "encender" : "apagar");
        if (encendido && !K.estilo(estado.estilo).enVivo) {
            K.avisar("Este estilo rodea todo el texto: se copia, no se escribe en vivo");
        }
        avisarCambio("global");
    };
    $("global").addEventListener("click", () => K.encender(!estado.global));

    addEventListener("keydown", (evento) => {
        // El mismo atajo que en el programa.
        if (evento.ctrlKey && evento.altKey && evento.code === "KeyF") {
            evento.preventDefault();
            return K.encender(!estado.global);
        }
        // En la portada se puede escribir sin tocar antes el campo.
        const libre = document.activeElement === document.body && !evento.ctrlKey && !evento.altKey && !evento.metaKey;
        if (libre && /^[a-z0-9ñ]$/i.test(evento.key) && scrollY < innerHeight * 0.3)
            escribe.focus({ preventScroll: true });
    });

    // ---------- Chat ----------

    const mensaje = $("mensaje");

    /** Agrega un globo a la charla. */
    function globo(quien, texto, detalle) {
        const linea = document.createElement("li");
        linea.className = quien;
        const cuerpo = document.createElement("span");
        cuerpo.className = "letra";
        cuerpo.textContent = texto;
        linea.append(cuerpo);
        if (detalle) {
            const nota = document.createElement("small");
            nota.textContent = detalle;
            linea.append(nota);
        }
        $("mensajes").append(linea);
        $("mensajes").scrollTop = $("mensajes").scrollHeight;
        return linea;
    }
    K.globo = globo;

    /** Envía un mensaje con la letra puesta (si el teclado está activo) y contesta con una carita del catálogo. */
    function conversar(crudo) {
        const texto = crudo.trim();
        if (!texto) return;
        globo("yo", estado.global ? K.convertir(texto, estado.estilo) : texto);
        K.sonar("tecla", texto.length);
        const grupo = K.categoriaDe(texto);
        setTimeout(() => {
            const elegido = grupo ?? kaomojis.find((g) => g.nombre === "Dudas");
            globo(
                "ella",
                alAzar(elegido.elementos),
                grupo ? `${grupo.nombre}: hay ${grupo.elementos.length}` : "Dime si estás feliz, triste o con sueño"
            );
            K.sonar("salto");
            if (grupo?.nombre === "Voltear la mesa") K.voltear?.();
        }, 620);
    }

    /** Vuelve a letras comunes lo que el teclado global escribió con estilo en el campo. */
    function crudoDe(texto) {
        const tabla = K.estilo(estado.estilo).tabla;
        if (!tabla) return texto;
        const letras = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
        const pares = tabla.map((t, i) => [t, letras[i]]).sort((a, b) => b[0].length - a[0].length);
        let salida = "";
        for (let i = 0; i < texto.length;) {
            const par = pares.find(([t]) => texto.startsWith(t, i));
            salida += par ? par[1] : texto[i];
            i += par ? par[0].length : 1;
        }
        return salida;
    }

    // Con el teclado activo, las letras ya aparecen cambiadas en el campo, como en cualquier otra aplicación.
    mensaje.addEventListener("beforeinput", (evento) => {
        if (!estado.global || evento.inputType !== "insertText" || !evento.data || evento.isComposing) return;
        if (!K.estilo(estado.estilo).enVivo) return;
        evento.preventDefault();
        const letra = K.convertir(evento.data, estado.estilo, trozos(mensaje.value).length);
        mensaje.setRangeText(letra, mensaje.selectionStart, mensaje.selectionEnd, "end");
        K.sonar("tecla", mensaje.value.length);
    });
    $("charla").addEventListener("submit", (evento) => {
        evento.preventDefault();
        conversar(estado.global ? crudoDe(mensaje.value) : mensaje.value);
        mensaje.value = "";
    });
    $("frases").addEventListener("click", ({ target }) => {
        const boton = target.closest("[data-frase]");
        if (boton) conversar(boton.dataset.frase);
    });
    $("voltear").addEventListener("click", () => K.voltear?.());

    // ---------- Taller ----------

    const FILA = 72;
    const carretes = [...document.querySelectorAll(".carrete")];
    const elegidas = [...eleccionInicial];
    let girando = false;

    /** Cambia la cara de una Kaomi y ajusta el tamaño para que quepa entre las mejillas. */
    K.cara = (dibujo, texto) => {
        const cara = dibujo.querySelector(".k-cara");
        if (cara.textContent === texto) return;
        cara.textContent = texto;
        cara.style.fontSize = "";
        const ancho = cara.getComputedTextLength();
        if (ancho > 156) cara.style.fontSize = `${(62 * 156) / ancho}px`;
    };

    const opcion = (g, i) => {
        const { opciones } = piezas[g];
        return opciones[(i + opciones.length) % opciones.length].trim() || "·";
    };

    /** Llena la cinta de un carrete con una lista de textos. */
    function llenar(carrete, textos) {
        const cinta = carrete.firstElementChild;
        cinta.replaceChildren(
            ...textos.map((texto) => {
                const celda = document.createElement("span");
                celda.textContent = texto;
                if (texto.length > 4) celda.style.fontSize = "0.55em";
                return celda;
            })
        );
        cinta.style.transform = `translateY(${-FILA / 2}px)`;
        return cinta;
    }

    /** Muestra la creación actual en la salida y en la cara de Kaomi. */
    function mostrarCreacion() {
        const { texto, cara } = K.componer(elegidas);
        $("creacion").textContent = texto;
        K.cara($("cara-taller"), cara);
    }

    /** Tira de la palanca: gira los carretes sueltos y los frena de izquierda a derecha. */
    async function tirar() {
        if (girando) return;
        girando = true;
        $("palanca").classList.add("palanca--abajo");
        setTimeout(() => $("palanca").classList.remove("palanca--abajo"), 260);
        await Promise.all(
            carretes.map(async (carrete, g) => {
                if (carrete.getAttribute("aria-pressed") === "true") return;
                const antes = elegidas[g];
                const nueva = Math.floor(Math.random() * piezas[g].opciones.length);
                elegidas[g] = nueva;
                const paso = Array.from({ length: 9 + g * 3 }, () => opcion(g, Math.floor(Math.random() * 50)));
                const final = [opcion(g, nueva - 1), opcion(g, nueva), opcion(g, nueva + 1)];
                const cinta = llenar(carrete, [
                    opcion(g, antes - 1),
                    opcion(g, antes),
                    opcion(g, antes + 1),
                    ...paso,
                    ...final,
                ]);
                const recorrido = -FILA / 2 - FILA * (paso.length + 3);
                await cinta
                    .animate(
                        [{ transform: `translateY(${-FILA / 2}px)` }, { transform: `translateY(${recorrido}px)` }],
                        {
                            duration: K.quieto ? 1 : 620 + g * 190,
                            easing: "cubic-bezier(0.2, 0.75, 0.25, 1.06)",
                            fill: "forwards",
                        }
                    )
                    .finished.then((animacion) => animacion.cancel());
                llenar(carrete, final);
                K.sonar("carrete", g);
            })
        );
        mostrarCreacion();
        K.sonar("premio");
        girando = false;
    }

    carretes.forEach((carrete, g) => {
        llenar(carrete, [opcion(g, elegidas[g] - 1), opcion(g, elegidas[g]), opcion(g, elegidas[g] + 1)]);
        carrete.addEventListener("click", () => {
            const fijo = carrete.getAttribute("aria-pressed") !== "true";
            carrete.setAttribute("aria-pressed", fijo);
            K.sonar("elegir", g);
        });
    });
    $("palanca").addEventListener("click", tirar);
    $("tirar").addEventListener("click", tirar);
    $("copiar-creacion").addEventListener("click", () => K.copiar($("creacion").textContent.trim()));

    for (const tapa of document.querySelectorAll(".cajon summary")) {
        tapa.addEventListener("click", () => K.sonar(tapa.parentElement.open ? "suelta" : "tecla", 6));
    }
    document.querySelector(".enter").addEventListener("pointerdown", () => K.sonar("entrar"));

    // ---------- Arranque ----------

    const guardado = recordar("estilo");
    filtrar(K.estilo(guardado ?? "negrita").categoria);
    K.elegir(estilos.some((e) => e.id === guardado) ? guardado : "negrita", true);
})();
