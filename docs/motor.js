/**
 * Conversor de la página: aplica los estilos exportados de la app (`datos.js`) igual que `src/fuentes.rs`.
 *
 * No toca el documento, así que `scripts/validar.mjs` puede ejecutarlo en Node y comparar sus resultados con
 * los del programa.
 */
(() => {
    const K = globalThis.K;
    const ALFABETO = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
    const { estilos, pozo, kaomojis, piezas } = K.datos;
    for (const estilo of estilos) if (estilo.tabla) estilo.tabla = estilo.tabla.split("\t");
    const porId = new Map(estilos.map((estilo) => [estilo.id, estilo]));

    /** Convierte un carácter; `posicion` cuenta las letras y números anteriores. */
    function caracter(c, estilo, posicion) {
        const i = ALFABETO.indexOf(c);
        if (i < 0) return c;
        if (estilo.tipo === "alterno") return posicion % 2 ? c.toLowerCase() : c.toUpperCase();
        if (estilo.tipo === "aleatorio") {
            // La misma mezcla que usa la app, para que salga el mismo «azar».
            const mezcla = Math.imul(posicion ^ 0x5a5a, 2654435761) >>> 16;
            return porId.get(pozo[mezcla % pozo.length]).tabla[i];
        }
        return estilo.tabla ? estilo.tabla[i] : c;
    }

    /** Convierte un texto. Los marcos rodean el texto entero y los reversos además lo dan vuelta. */
    K.convertir = (texto, id, desde = 0) => {
        const estilo = porId.get(id) ?? estilos[0];
        if (estilo.tipo === "marco") return texto.trim() ? estilo.antes + texto + estilo.despues : texto;
        if (estilo.tipo === "reverso") {
            const letra = (c) => estilo.signos[c] ?? caracter(c, estilo, 0);
            return [...texto].reverse().map(letra).join("");
        }
        let posicion = desde;
        return [...texto].map((c) => caracter(c, estilo, ALFABETO.includes(c) ? posicion++ : posicion)).join("");
    };

    K.estilo = (id) => porId.get(id) ?? estilos[0];

    /** Cuántos caracteres gasta una letra: es lo que cuesta borrarla con Retroceso. */
    K.costo = (estilo) => {
        if (estilo.tipo !== "tabla") return 1;
        return [...estilo.tabla[0]].length;
    };

    /** Minúsculas y sin tildes, como el buscador de la app. */
    K.normalizar = (texto) =>
        texto
            .toLowerCase()
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "");

    /** Categoría de kaomojis que la app encontraría con alguna de las palabras del texto, o null. */
    K.categoriaDe = (texto) => {
        const palabras = K.normalizar(texto)
            .split(/[^a-zñ]+/)
            .filter((palabra) => palabra.length > 2);
        for (const palabra of palabras) {
            const coincide = (clave) =>
                clave === palabra || (clave.length > 3 && palabra.startsWith(clave.slice(0, -1)));
            const grupo = kaomojis.find((g) => g.claves.split(" ").some(coincide));
            if (grupo) return grupo;
        }
        return null;
    };

    /** Arma un kaomoji con la opción elegida en cada uno de los siete grupos de piezas. */
    K.componer = (elegidas) => {
        const pieza = (g) => piezas[g].opciones[elegidas[g]] ?? piezas[g].opciones[0];
        const par = (g) => (pieza(g).includes(" ") ? pieza(g).split(" ") : [pieza(g), pieza(g)]);
        const [abre, cierra] = par(1);
        const [mejillaIzq, mejillaDer] = par(2);
        const [ojoIzq, ojoDer] = par(3);
        const cara = ojoIzq + pieza(4) + ojoDer;
        return {
            cara,
            texto: pieza(0) + abre + mejillaIzq + cara + mejillaDer + cierra + pieza(5) + pieza(6),
        };
    };
})();
