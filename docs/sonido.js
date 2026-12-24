/**
 * Sonidos de la página, generados al momento: teclas mecánicas afinadas, saltos, carretes y platos rotos.
 * Solo suenan como respuesta a algo que hace la persona. No hay música.
 */
(() => {
    const K = globalThis.K;
    /** Pentatónica menor: cualquier texto que se escriba suena como una melodía. */
    const ESCALA = [0, 3, 5, 7, 10];
    let contexto;
    let salida;
    let ruido;

    /** Crea el audio en el primer uso; los navegadores no lo permiten antes de un gesto. */
    function preparar() {
        if (!contexto) {
            contexto = new AudioContext();
            salida = contexto.createGain();
            salida.gain.value = 0.5;
            const limite = contexto.createDynamicsCompressor();
            salida.connect(limite).connect(contexto.destination);
            ruido = contexto.createBuffer(1, contexto.sampleRate, contexto.sampleRate);
            const datos = ruido.getChannelData(0);
            for (let i = 0; i < datos.length; i++) datos[i] = Math.random() * 2 - 1;
        }
        if (contexto.state === "suspended") contexto.resume();
        return contexto.currentTime;
    }

    /** Nota corta con caída; `hasta` desliza la frecuencia. */
    function nota(t, frecuencia, duracion, volumen, tipo = "triangle", hasta = frecuencia) {
        const oscilador = contexto.createOscillator();
        const ganancia = contexto.createGain();
        oscilador.type = tipo;
        oscilador.frequency.setValueAtTime(frecuencia, t);
        oscilador.frequency.exponentialRampToValueAtTime(hasta, t + duracion);
        ganancia.gain.setValueAtTime(0.0001, t);
        ganancia.gain.exponentialRampToValueAtTime(volumen, t + 0.004);
        ganancia.gain.exponentialRampToValueAtTime(0.0001, t + duracion);
        oscilador.connect(ganancia).connect(salida);
        oscilador.start(t);
        oscilador.stop(t + duracion + 0.02);
    }

    /** Golpe de ruido filtrado. */
    function golpe(t, frecuencia, duracion, volumen, q = 1.2) {
        const fuente = contexto.createBufferSource();
        const filtro = contexto.createBiquadFilter();
        const ganancia = contexto.createGain();
        fuente.buffer = ruido;
        filtro.type = "bandpass";
        filtro.frequency.value = frecuencia;
        filtro.Q.value = q;
        ganancia.gain.setValueAtTime(volumen, t);
        ganancia.gain.exponentialRampToValueAtTime(0.0001, t + duracion);
        fuente.connect(filtro).connect(ganancia).connect(salida);
        fuente.start(t, Math.random() * 0.5, duracion + 0.02);
    }

    const grado = (n) => 220 * 2 ** ((ESCALA[n % 5] + 12 * Math.floor(n / 5)) / 12);

    const SONIDOS = {
        /** Tecla mecánica: clic arriba, golpe abajo y una nota según la columna. */
        tecla(t, n = 0) {
            golpe(t, 3200 + (n % 4) * 300, 0.022, 0.55, 2);
            golpe(t + 0.006, 420, 0.05, 0.8, 1);
            nota(t, grado(n % 12), 0.16, 0.13);
        },
        suelta: (t) => golpe(t, 4800, 0.014, 0.16, 3),
        elegir(t, n = 0) {
            nota(t, grado(n % 13) * 1.5, 0.09, 0.14, "square");
            nota(t + 0.05, grado(n % 13) * 2, 0.12, 0.09, "square");
        },
        copiar(t) {
            [0, 2, 4].forEach((n, i) => nota(t + i * 0.055, grado(n + 5), 0.16, 0.15));
        },
        encender(t) {
            [0, 2, 3, 5].forEach((n, i) => nota(t + i * 0.05, grado(n + 3), 0.22, 0.13, "sawtooth"));
        },
        apagar(t) {
            [5, 3, 0].forEach((n, i) => nota(t + i * 0.06, grado(n), 0.18, 0.12));
        },
        salto: (t) => nota(t, 300, 0.13, 0.14, "sine", 640),
        carrete: (t, n = 0) => golpe(t, 1400 + n * 180, 0.03, 0.35, 4),
        premio(t) {
            [0, 2, 4, 5, 7].forEach((n, i) => nota(t + i * 0.07, grado(n + 5), 0.25, 0.13, "square"));
        },
        choque: (t, fuerza = 1) => golpe(t, 700, 0.03, 0.22 * fuerza, 3),
        /** La mesa: impulso, silencio y vajilla cayendo. */
        mesa(t) {
            nota(t, 130, 0.35, 0.4, "sawtooth", 420);
            for (let i = 0; i < 14; i++) {
                const cuando = t + 0.5 + Math.random() * 0.55;
                golpe(cuando, 1800 + Math.random() * 4200, 0.12, 0.3, 9);
                nota(cuando, 900 + Math.random() * 2400, 0.14, 0.05, "sine");
            }
            golpe(t + 0.5, 160, 0.3, 1.2, 0.8);
        },
        entrar(t) {
            golpe(t, 180, 0.4, 1.2, 0.7);
            nota(t, 110, 0.5, 0.35, "triangle", 55);
            [0, 2, 4, 7].forEach((n, i) => nota(t + 0.08 + i * 0.06, grado(n + 3), 0.4, 0.13));
        },
    };

    /** Reproduce un sonido por nombre, si están encendidos. */
    K.sonar = (nombre, dato) => {
        if (!K.conSonido || !globalThis.AudioContext) return;
        SONIDOS[nombre](preparar(), dato);
    };
})();
