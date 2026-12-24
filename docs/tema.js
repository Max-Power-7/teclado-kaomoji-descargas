/** Antes del primer pintado: marca que hay JavaScript y aplica el modo día o noche recordado. */
(() => {
    const raiz = document.documentElement;
    let guardado = null;
    try {
        guardado = localStorage.getItem("kaomoji:tema");
    } catch {
        // Sin almacenamiento la página sigue al sistema.
    }
    const noche = guardado ? guardado === "noche" : matchMedia("(prefers-color-scheme: dark)").matches;
    raiz.dataset.tema = noche ? "noche" : "dia";
    raiz.classList.add("js");
})();
