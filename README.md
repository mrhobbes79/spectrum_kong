# 🗼 Spectrum Kong — Fight the Interference King

**Spectrum Kong** es un retro arcade climber creado para la comunidad WISP (Wireless Internet Service Providers).

Juegas como un técnico WISP escalando torres de telecom, esquivando carretes de fibra de la competencia, tormentas de clima y multas regulatorias, mientras recolectas tokens de espectro e instalas antenas para derrotar al **Interference King**.

- 🎮 **3 niveles + boss fight** con mecánicas únicas
- 🌐 **3 idiomas**: English, Español, Português
- 🔊 **Soundtrack 8-bit** sintetizado con Web Audio API (sin archivos externos)
- 🏆 **High score** persistente con `localStorage`
- 📦 **Un solo archivo HTML** — sin dependencias, sin build-step

---

## 🎮 Cómo jugar

1. Descarga o clona este repositorio.
2. Abre `spectrum_kong.html` en cualquier navegador moderno.
3. Empieza a subir torres y lucha contra la interferencia.

### Controles

- **Flechas / WASD** — Moverse y escalar
- **SPACE** — Saltar
- **E** — Instalar antenas y backhaul
- **X** — Disparar ondas de radio (boss fight, con espectro licenciado)
- **ESC / P** — Pausa
- **C** — Pantalla CRT sí/no (en el título; también en la pausa)
- **`?lang=en|es|pt`** en la dirección — Idioma inicial, si el jugador aún no eligió uno

---

## 🏢 Modo stand

Para dejar el juego solo en una feria: tabla del día, cualquier tecla empieza, turnos de 150 segundos, iniciales, y vuelta a la tabla tras 30 segundos sin teclas. No lee ni escribe las partidas normales. Necesita Google Chrome; no necesita internet.

- **Abrir**: doble clic en `booth.command` (macOS) o `booth.bat` (Windows). El idioma inicial se cambia en la línea `LANGUAGE` de ese archivo. Si el juego se cierra, se abre otra vez en 5 segundos.
- **Panel del personal**: mantener **Ctrl+Shift+B** 2 segundos. ← → muestra la tabla de otros días; borrar la de hoy pide ENTER dos veces.
- **Cerrar**: mantener **Cmd+Q** (macOS) o **Alt+F4** (Windows), y luego **S** en la ventana del lanzador antes de 5 segundos.
- **Control (gamepad)**: cruceta o palanca para moverse, A salta o acepta, B o X instala, Y o RB dispara, START pausa.
- Las tablas viven en la carpeta `booth-data`, junto al juego: no la borres durante la feria.

---

## 🧱 Niveles

1. 🏗️ **Rural Water Tower**  
   Esquiva los carretes de fibra de la competencia mientras subes la torre.

2. 🌾 **Grain Elevator**  
   El clima entra en juego: carretes que “suben” por las estructuras.

3. 🏙️ **Rooftop POP**  
   Mezcla de todos los tipos de hazards, más “fantasmas de espectro”.

4. ⚡ **Boss: Interference Storm**  
   Junta espectro licenciado, dispara ondas de radio y derrota al Interference King.

Cada nivel introduce mecánicas nuevas sin perder el feeling clásico de arcade.

---

## 📡 Fixed Wireless en modo 8-bit

Spectrum Kong está lleno de guiños al mundo WISP:

- Competidores que lanzan carretes de fibra.
- Tokens de espectro que representan licencias y bandas limpias.
- Instalación de antenas y backhaul en puntos clave.
- Boss final con ataques de interferencia aleatoria.

Todo con estética 8-bit, colores fuertes y audio chiptune.

---

## 🌎 Pensado para ferias y páginas de ISP

Para alojarlo, ponerle tu marca o mostrarlo como ISP u organizador de eventos, pide permiso primero a través de https://github.com/mrhobbes79 (ver [LICENSE.md](LICENSE.md)).

Con ese permiso, Spectrum Kong es ideal para:

- **Stands de ferias WISP** (WISPA, WISPMX, ABRINT, eventos regionales).
- **Landing pages de ISP** que quieren algo divertido y temático.
- **Activaciones** en las que se quiera gamificar el mundo WISP.

Características que lo hacen perfecto para esto:

- Un solo archivo `spectrum_kong.html`.
- Sin instalación ni dependencias.
- Sesiones cortas (partidas de 2–5 minutos).
- High score local para competencia amistosa en el stand.

---

## ⚙️ Roadmap — Versión 2.0

La versión actual es totalmente jugable. El objetivo de la v2.0 es convertir Spectrum Kong en un **arcade pulido listo para stands**:

### Mejor UX y onboarding

- [ ] Menú principal con **Play**, **Controles**, **Idioma**.
- [ ] Pantalla de “Cómo jugar” clara y rápida.
- [ ] Selección de idioma (EN/ES/PT) desde el menú.

### Balance y claridad en la jugabilidad

- [ ] Ajuste de dificultad por nivel (velocidad de carretes, frecuencia de hazards).
- [ ] Feedback al morir más claro (animaciones, mensajes).
- [ ] Boss final con patrones más telegrafiados y barra de vida visible.

### Modo demo / stand

- [ ] Atract mode:
  - Demo automática cuando no hay input durante X segundos.
  - Mensaje “Press any key to play”.
- [ ] Auto-reset:
  - Volver al menú tras la partida si no hay input.

### High score y rejugabilidad

- [ ] Top 5 scores con iniciales del jugador guardados en `localStorage`.
- [ ] Pequeños logros internos para darle más vida al juego.

### Branding para ISPs y asociaciones

Planeado, aún no existe. Usar tu marca requiere permiso por escrito.

- [ ] Configuración `ISP_CONFIG`:
  - Nombre y colores del ISP.
  - Logo opcional.
- [ ] Mensajes “Powered by <ISP>” en las pantallas clave.
- [ ] Pantalla final personalizable con CTA (web, QR, etc.).

---

## 🧱 Stack técnico

- HTML5 Canvas + JavaScript puro
- Web Audio API (sonido 8-bit generado al vuelo)
- Sin imágenes externas (pixel art dibujado vía Canvas)
- Sin dependencias, sin build, un solo archivo HTML
- Prueba rápida de la lógica: `node selfcheck.js`

---

## ❤️ Hecho para la comunidad WISP

Spectrum Kong fue creado con cariño para:

- [WISPA](https://www.wispa.org)  
- [WISPMX](https://wisp.mx)  
- [ABRINT](https://abrint.com.br)  

Si eres un WISP o una asociación y quieres alojar Spectrum Kong en tu sitio, mostrarlo en eventos o tener una versión con tu marca, pide permiso a través de https://github.com/mrhobbes79.

---

## 📄 Licencia

[PolyForm Strict 1.0.0](LICENSE.md). Copyright 2026 Mesquite Tech S.A. de C.V. (Rigel Open Labs).

- Gratis para jugar con fines no comerciales.
- Sin permiso por escrito no se puede redistribuir el juego, crear versiones modificadas ni darle uso comercial.
- Si eres un ISP u organizas eventos y quieres alojar el juego, ponerle tu marca o mostrarlo, pide permiso a través de https://github.com/mrhobbes79.

Aplica a partir de esta versión: las copias publicadas antes bajo MIT conservan sus términos. Esto es un resumen; el texto que vale es el de [LICENSE.md](LICENSE.md).

---

_© 2026 Spectrum Kong | Creado con ❤️ para la comunidad WISP._
