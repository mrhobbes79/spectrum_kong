# Spectrum Kong: rediseño retro

Base: rama `fix/playability`, commit `134c938`. Ya está aplicado en `spectrum_kong.html`; el prototipo, sus guiones (`parts/`, `build.py`, `*.mjs`) y `numbers.txt`, que se citan abajo, no están en el repo.

**Lo que cambió al aplicarlo** (manda sobre el resto del documento):

- El lienzo es de 400x300 y lo amplía CSS; las líneas CRT son un fondo CSS encima. Es la salida barata de la sección 16. Por debajo de x2 se dibuja a 800x600, CSS lo reduce y no hay líneas, solo brillo.
- CRT también se cambia en el título, con C o con clic.
- Cómo jugar: nombre de cada ficha junto a su icono, los cinco carretes en Peligros e interlínea de 11 px.
- Marcador: todo baja 1 px para no cortar acentos; el nivel va alineado a la izquierda con su nombre.
- Ningún parpadeo pasa de 3 por segundo: periodos de 20 cuadros o más, y el temblor cambia cada 10.
- Escala: si la escala entera deja libre más de un quinto de la ventana (por ejemplo en 1280x800), se dibuja un tamaño arriba y CSS lo reduce, suavizado, hasta llenar.
- Los avisos largos van fijos donde no se juega: en la franja inferior o, con el jefe, bajo el marcador. Los puntos siguen saltando en su lugar.
- El carrete en escalera mide 22 px, con contorno doble: se ve el cable. La caja de choque no cambió. La etiqueta 4K ya no tapa el cable.
- La antena pendiente lleva contorno claro. El escudo del jefe no gira y lleva fondo oscuro y flecha.
- El backhaul dice cuántas antenas faltan. Todo lo que pide E dice "mantén".
- La primera partida empieza con una ayuda de tres renglones; la completa está en H.
- Sin teclas ni clics, fin del juego, victoria, nivel superado e iniciales vuelven al título en 30 s; pausa y ayuda, en 2 minutos.
- Nivel superado muestra puntos, bono y total.
- Logo: KONG es acero con remaches y celosía cian, como tramos de torre. SPECTRUM y la sombra morada no cambian. Las torres de los niveles siguen rojas y blancas.
- En escalera, cada carrete lleva su signo negro sobre el cable, sin placa: `$` competencia, rayo clima, `!` multa, `4K` streaming, `B` BEAD.
- Códigos secretos en el título: WISPA (arcoíris) y MICHELADA (30 s sin daño).
- Si el título llegó por falta de uso, la siguiente partida vuelve a mostrar la ayuda corta.
- Textos: RÉCORD con acento, dominio rigelopenlabs.com y el aviso del jefe sin "X = " repetido.

**Trabajo de la pantalla:** que un técnico WISP entienda de un vistazo dónde está, qué lo mata, por dónde sube y dónde instala.

**Idea que la organiza:** todo se dibuja en un lienzo de 400x300 y se amplía por un número entero. El fondo siempre es oscuro; lo que se juega siempre es claro y con contorno. El peligro ya no es un barril: es un carrete de fibra de la competencia.

## 1. Restricciones de diseño

- Mundo de 800x600, posiciones, colisiones, velocidades, frecuencias y niveles: sin cambios. Las secciones [8], [9] y [10] del juego son idénticas a las del repo.
- Un archivo HTML, canvas 2D, sin imágenes, fuentes ni peticiones externas.
- Textos en EN, ES y PT, con acentos. Las líneas más largas miden 57 signos (los créditos, 90, se parten).
- Personajes y escenarios propios: sin gorila, sin vigas rojas inclinadas, sin martillo, sin dama. Los barriles también se fueron.
- Sin marcas reales.
- Las técnicas modernas de los otros juegos quedan fuera (PBR, nubes volumétricas, transparencias suaves).

## 2. Rejilla y resolución

| Concepto | Valor |
|---|---|
| Resolución interna | 400x300 px gordos |
| Equivalencia | 1 px gordo = 2 unidades del mundo |
| Escala en pantalla | el mayor entero que quepa, de x2 a x8, contado en píxeles reales del monitor |
| Ventana más chica que x2 | se reduce con suavizado, como hoy |
| Área de juego | y 20 a 290; marcador arriba (20 px), franja abajo (10 px) |
| Redondeo | `px(v) = Math.round(v / 2)` para todo: personaje, piso y carretes usan la misma función |

Orden de capas: fondo fijo, jefe, estructura fija (pisos, torres, placas), balizas, plataformas móviles, antenas, fichas, fantasma, Rey y su pila, carretes, avisos de rayo, ondas, Rico, partículas, marcador, letreros.

El fondo y la estructura se pintan una vez por nivel. Cada cuadro solo copia dos capas y pone las figuras encima.

## 3. Paleta

59 colores en total y 49 como máximo a la vez. Ningún color fuera de la lista: es comprobable por programa. No hay transparencias; donde antes había una, ahora hay tramado ordenado de Bayer 4x4.

| Rol | Colores |
|---|---|
| Contorno y negro | `#07060F` `#0A0A20` |
| Acero | `#FFFFFF` `#C8D0E8` `#8088B0` `#4A5080` `#262A50` |
| Peligro, competencia, vida del jefe | `#FF9080` `#FF4038` `#CC0000` `#700A18` |
| Rico (casco), streaming | `#FFB060` `#FF6600` `#A83C00` |
| Puntos, elección, aviso | `#FFF6A0` `#FFD700` `#A87800` |
| Listo, instalado, BEAD, multa | `#00FF00` `#60E868` `#20B040` `#107030` `#08401C` |
| Espectro, controles | `#00FFFF` `#0890B8` `#065070` `#04283C` |
| Uniforme, clima | `#62A8FF` `#0055AA` `#0A2A68` |
| Rey y jefe | `#C890FF` `#A040F0` `#7018B8` `#440A78` `#220848`; CBRS `#FF00FF` |
| Piel, cuero, madera | `#FFCC99` `#C88058` `#986020` `#503010` `#E8A848` `#B87020` |

Los ocho colores del brief (negro, cian, rojo, amarillo, magenta, verde, naranja, azul) están tal cual.

### Por nivel

| Nivel | Cielo y fondo | Piso (luz, cuerpo, sombra, hondo) | Escena |
|---|---|---|---|
| 1 Torre de agua | `#0A0A20 #100E30 #181448 #221A60`, cerros `#0A1E1C #0C2C22 #123C2C` | verde `#60E868 #20B040 #107030 #08401C`, celosía con remaches | noche, luna, tanque, molino, granero con luz, cultivos |
| 2 Silo | `#1C0C24 #34102C #4A1830 #5C2030`, ventanas `#4A3C14` | madera `#E8A848 #B87020 #986020 #503010`, tablones | ocaso con sol rayado, silos, elevador, cerca, trigo |
| 3 Azotea | `#0A0A20 #10142E #18204A #243060`, ventanas `#4A3C14` | concreto `#C8D0E8 #8088B0 #4A5080 #262A50`, canal de acero | dos filas de edificios, tinacos, mástiles, letreros HOTEL y TACOS |
| 4 Tormenta | `#180828 #300C48 #4A0E60 #581470` | acero cian `#00FFFF #0890B8 #065070 #04283C` | remolino en 3 fases, líneas de estática, jefe gigante |

**Regla de luz del fondo:** el 99 % de los píxeles por donde pasa algo que mata queda por debajo de 0.05 de luminancia. La luna y el sol, que son claros, están en la única esquina a la que no llega nada.

## 4. Figuras

Todas llevan contorno de 1 px `#07060F` y la luz viene de arriba a la izquierda.

| Figura | Cuadro (px) | Cuadros | Cuándo |
|---|---|---|---|
| Rico | 16x20 | quieto 1, caminar 4, subir 2, saltar 1, instalar 1, golpe 1 | caminar cambia cada 5 pasos de `animTimer`, subir cada 8 |
| Llave | 7x10 y 10x7 | 2 | cada 8 cuadros al instalar, con chispas |
| Rey | 32x35 | 3 caras (calma, risa, enojo) x 2 cuerpos (quieto, brazo fuera) | ver tabla de gestos |
| Maletín | 13x11 | 1 | en la mano; al empujar, golpea el carrete con él |
| Pila de carretes | 30x28 | 3 (completa, el de arriba se inclina, quedan dos) | a la izquierda del Rey |
| Jefe | 150x92 | calma, rugido, golpe y 6 cuadros de pérdida de señal | detrás de los dos pisos altos |
| Puños del jefe | 26x20 | 2 | sobre el borde del piso; suben 6 px al lanzar |
| Carrete rodando | 21x18 | 6 por cuarto de vuelta, 5 tipos | piso y caída |
| Carrete en escalera | 17x16 | 4, 5 tipos | `b.ladder` activo |
| Fantasma | 16x16 | 2 (normal, imagen rota) | flota 1 px |
| Fichas | 15x15 | 4 por tipo | giran 4 de cada 10 tiempos: la letra se lee casi siempre |
| Antena | 12x22 | apagada, instalada | se construye de abajo arriba según el avance |
| Backhaul | 20x16 | 1, con luz roja o verde | verde cuando ya se puede instalar |
| Onda de radio | 25x25 | 4 (amarilla, cian, magenta, blanca) | cada 3 cuadros |

### Gestos del Rey

| Situación en el juego | Gesto |
|---|---|
| Faltan más de 40 cuadros para lanzar | calma, respira |
| Faltan 40 o menos | ríe y estira el brazo a la pila; en los últimos 16, el carrete de arriba se inclina |
| Primeros 18 después de lanzar | enojo, empuja con el maletín; quedan dos en la pila |
| Rico instala | enojo |
| Rico cae | risa |

Los gestos solo leen `barrelTimer`, `isInstalling` y `dead`. No cambian ninguno.

## 5. Carretes de fibra

Por los nombres internos (`barrels`, `barrelTypes`, `spawnBarrel`) no hay que preocuparse: se quedan, porque `selfcheck.js` los usa y nadie los ve.

**Rodando:** vista de tres cuartos. Brida cercana elíptica con borde, rayos, un perno por rayo y cubo con su marca; banda ancha de cable enrollado; brida lejana. Al girar se mueven tres cosas: pernos, silueta y una costura clara que recorre el cable.

**En escalera:** vista de frente. Dos bridas de canto y el cable en medio. Las muescas bajan por las bridas.

**Fibra suelta:** 9 px de largo y 1 px de grueso, pegada al piso, con punta encendida de 2x2 que parpadea. No daña. En la escalera cuelga por el lado contrario al avance.

| Tipo | Conducta (igual que hoy) | Silueta de brida | Brida | Cable | Marca |
|---|---|---|---|---|---|
| `COMPETITOR` | constante, solo baja | redonda | roja | amarillo | $ rojo en blanco |
| `WEATHER` | rebota, sube torres, descarga | cuatro púas que giran | azul | blanco | rayo amarillo |
| `REGULATORY` | lento, congela | cuadrada, da tumbos | gris clara | verde | $ verde |
| `STREAMING` | muy rápido, raro | dentada, como rollo de película | naranja | magenta | 4K |
| `BEAD` | flota en círculos, raro | ondulada | verde | gris | B |

La pila del Rey es de madera cruda con cable opaco y sin marca: un carrete de madera nunca es peligroso, uno de color siempre lo es.

El jefe lanza dos carretes a la vez desde el centro, como hoy; no lleva pila porque no cabe sin tapar el piso alto.

### Colisión y dibujo

| Elemento | Caja (no cambia) | Dibujo |
|---|---|---|
| Rico | 12x20 unidades dentro de 16x24 | 32x40 |
| Carrete | 16x16 | 42x36 rodando, 34x32 en escalera |
| Fantasma | 20x18 | 32x32 |

- **Nunca hay golpe sin contacto visible.** Se probaron todas las poses de Rico contra todos los cuadros de cada carrete, en todas las posiciones posibles: 0 casos.
- El error siempre favorece al jugador: en el mismo piso, los dibujos pueden encimarse hasta 22 unidades antes del golpe (9 cuadros a la velocidad del nivel 1, 0.15 s).
- Lo que sí marca una zona, mide la zona: peldaños (8 px) = ancho donde se puede subir; placa amarilla (20 px) = donde sirve E; placa verde (30 px) = zona del backhaul; columna de rayo (30 px) = zona que mata; círculo del clima (22 px) = radio de descarga; círculo del jefe (40 px) = radio donde pega la onda.

## 6. Piezas de escenario

- **Piso:** 10 px de alto (antes 4). La primera fila es la superficie real. Tapa de luz, alma con celosía o tablones, ala inferior, línea negra y sombra tramada de 3 px.
- **Suelo:** pasto y tierra, tierra de labor, pretil de ladrillo, rejilla.
- **Torre con escalera:** 14 px de ancho (antes 6). Patas de 3 px rojas y blancas con luz y sombra, peldaños cada 4 px, placas de unión cada 20 px, pasamanos de 7 px sobre el piso y dos balizas. Baja hasta el piso que atiende.
- **Plataforma móvil:** mismo piso con franja amarilla y cables que enseñan todo su recorrido.

## 7. Tipografía

Dos fuentes de píxel propias, solo mayúsculas. Los acentos se arman con `normalize('NFD')`: letra más marca. Cubren todo EN, ES y PT, además de `¡ ¿ © ✓` y la mano 🤟.

| Fuente | Tamaño | Uso |
|---|---|---|
| Grande | 7x7, avance 8, trazo de 2 px | títulos, cifras, opciones, avisos |
| Chica | 5x7 proporcional, trazo de 1 px | cuerpo, etiquetas |
| Título | la grande x3 | fin del juego, victoria |

Interlínea del cuerpo: 10 px, para que quepan los acentos.

## 8. Marcador

| Posición (px) | Contenido |
|---|---|
| x 5 | PUNTOS (cian) y seis cifras |
| x 64 | RECORD (rosa) y seis cifras; sube con el puntaje si lo supera |
| centro 212 | NIVEL n (amarillo) y nombre |
| x 298 | ANTENAS: un icono por antena, verde y lleno si ya está |
| derecha 395 | TÉC: cascos; con más de 4 vidas, `×n` |
| franja inferior | créditos en dos partes, cambian cada 8 s, sin desplazarse; en el jefe, su vida en 8 celdas y la cifra |

## 9. Pantallas

| Pantalla | Diseño | Estados |
|---|---|---|
| Idioma | logo, escena nocturna atenuada, tres botones en el mismo lugar de hoy | elegido: borde amarillo, relleno azul y texto blanco |
| Título | marquesina con focos en carrera, SPECTRUM en colores de banda y KONG hecho de torre; debajo el Rey rueda carretes y Rico los salta; las cuatro fichas; iniciar, ayuda, récord, idioma, créditos | récord en ceros si no hay |
| Cómo jugar | cinco paneles remachados: controles, fichas, objetivo, peligros, niveles con Rico y el jefe | desde pausa cambia el pie a "volver" |
| Juego | secciones 3 a 8 | congelado: franjas verdes y $$$; invulnerable: parpadeo; escudo: anillo doble; botas encendidas con 2.4 y 5 GHz |
| Pausa | panel sobre el juego tramado; marcador limpio | opción nueva: PANTALLA CRT sí/no, se guarda |
| Nivel superado | panel con puntos y bono que cuenta; Rico festeja | en el jefe agrega latencia y red activa |
| Fin del juego | tormenta, letras que caen y rebotan, Rico mareado, el Rey ríe junto a su pila | copiar puntos: listo o falló |
| Victoria | noche del nivel 1, antena encendida, maletín y corbata en el suelo | igual |
| Iniciales | tres casillas grandes, la activa en amarillo; tabla de cinco | renglones vacíos `---` |

Los clics usan las mismas zonas que hoy.

## 10. Efectos

- **Puntos:** cada letra salta 6 px, entra con 2 cuadros de diferencia, blanca y luego de su color. Se va parpadeando. Los avisos largos van en banda negra con filo y nunca se salen de la pantalla.
- **Rayo:** zigzag de 5 px en el jefe y destello tramado al 25 % durante 8 cuadros, uno cada 3 s como mucho.
- **Jefe vencido:** se deshace en tramado y líneas corridas, como una señal que se pierde.
- **Partículas:** 2 px y luego 1 px; no se desvanecen, se acaban.
- **CRT:** línea oscura al 24 % en el último cuarto de cada píxel y brillo al 16 % calculado en 400x300. Sin curvatura. Encendido de fábrica, se apaga en pausa.

## 11. Movimiento reducido

Con `prefers-reduced-motion: reduce`:

- sin temblor, destello, focos en carrera, parpadeos, remolino, giro de fichas ni saltos de letras;
- los textos que parpadeaban quedan fijos;
- la invulnerabilidad se dice con un anillo claro en vez de parpadeo;
- los avisos de rayo se quedan, fijos;
- carretes, Rico y plataformas se mueven igual: son el juego.

## 12. Números

Medidos en este MacBook (Apple M5) con Chromium sin ventana. El detalle está en `numbers.txt`.

**Tiempo por cuadro** (límite a 60 por segundo: 16.7 ms)

| Caso | Antes | Después |
|---|---|---|
| Con GPU, 800x600 | 0.5 a 0.8 ms | 0.2 a 1.3 ms |
| Con GPU, 2400x1800 | 0.4 a 0.6 ms | 0.5 a 0.9 ms; 4.0 ms en el primer nivel tras abrir |
| Sin GPU, 800x600, mediana / p95 | 0.4 / 0.9 ms | 1.6 / 3.9 ms |
| Sin GPU, 2400x1800, mediana / p95 | 0.4 / 0.9 ms | 11 / 24 ms |

La máquina estaba muy cargada (carga de 18 a 37) y eso infla sobre todo los p95: con menos carga, el último caso dio 10 / 11 ms. Con GPU es el tiempo medio del ciclo completo sin límite de cuadros; sin GPU, el de `render()` hasta terminar de pintar.

Al abrir, los dibujos tardan unos 28 ms una vez. Cada nivel, de 3 a 18 ms la primera vez. El archivo pasa de 97 a 141 KB.

**Contraste** contra el fondo (mínimo 3:1 para objetos). Color promedio de la figura sin contorno contra el fondo mediano / contra el 1 % más claro:

| Figura | N1 | N2 | N3 | Jefe | Antes, el peor |
|---|---|---|---|---|---|
| Rico | 6.1 / 4.4 | 6.0 / 3.9 | 6.5 / 3.9 | 6.0 / 4.3 | 3.6 |
| Competencia | 7.5 / 5.4 | 7.4 / 4.8 | 8.0 / 4.8 | no sale | 3.7 |
| Clima | no sale | 6.7 / 4.3 | 7.3 / 4.3 | 6.6 / 4.8 | 4.3 |
| Multa | no sale | no sale | 7.9 / 4.7 | no sale | **1.6** |
| Streaming | 7.6 / 5.5 | 7.4 / 4.8 | 8.0 / 4.8 | 7.3 / 5.3 | 4.4 |
| BEAD | 7.5 / 5.4 | 7.3 / 4.7 | 7.9 / 4.7 | 7.2 / 5.3 | 3.1 |
| Torre | 7.2 / 5.2 | 7.0 / 4.5 | 7.6 / 4.5 | 7.0 / 5.1 | 7.8 |
| Piso | 7.6 / 5.4 | 5.5 / 3.6 | 7.4 / 4.4 | 7.4 / 5.4 | sin medir |

En pantalla, con CRT y en el peor lugar de cada nivel, el mínimo es 3.1:1 (carrete de clima delante del traje del jefe); en los niveles 1 a 3, 3.7:1. Textos: de 5.6:1 a 20:1.

## 13. Textos: de barril a carrete

EN *spool*, ES *carrete*, PT *carretel* (plural *carretéis*). El prototipo ya trae los del juego.

### Dentro del juego (`spectrum_kong.html`, tabla `STRINGS`)

| Clave | EN | ES | PT |
|---|---|---|---|
| `instr_goal1` | Climb the tower, dodge spools and hazards | Sube la torre, esquiva carretes y peligros | Suba a torre, desvie de carretéis e perigos |
| `instr_lv1` | Lv1: Rural Water Tower - Mostly competitor spools | Nv1: Torre de Agua Rural - Sobre todo carretes rivales | Nv1: Torre de Água Rural - Sobretudo carretéis rivais |
| `instr_lv2` | Lv2: Grain Elevator - Weather spools climb ladders! | Nv2: Silo Agrícola - ¡Carretes de clima suben torres! | Nv2: Silo de Grãos - Carretéis de clima sobem torres! |
| `instr_tk3` | CBRS = +300 pts + destroys nearby spools | CBRS = +300 pts + destruye carretes cercanos | CBRS = +300 pts + destrói carretéis próximos |

Sin cambio, porque no dicen barril: `barrel_competitor`, `barrel_weather`, `barrel_regulatory` (BIG TELCO FIBER!, ¡TORMENTA!, MULTA ANATOL!...), que son los nombres en Peligros; el aviso de la multa usa el tercero. Los puntos flotantes son solo cifras (`+50`, `+75`, `+150`, `+300`).

En ES, `highscore` y `new_highscore` dicen RÉCORD.

Textos nuevos: `crt` CRT SCREEN / PANTALLA CRT / TELA CRT; `on` ON / SÍ / SIM; `off` OFF / NO / NÃO.

### README (solo está en español)

| Línea | Queda |
|---|---|
| 5 | ...esquivando carretes de fibra de la competencia, tormentas de clima y multas regulatorias... |
| 34 | Esquiva los carretes de fibra de la competencia mientras subes la torre. |
| 37 | El clima entra en juego: carretes que "suben" por las estructuras. |
| 53 | Competidores que lanzan carretes de fibra. |
| 93 | Ajuste de dificultad por nivel (velocidad de carretes, frecuencia de hazards). |

### Sitio (`wispgames-website`)

| Archivo y línea | EN | ES | PT |
|---|---|---|---|
| `src/images.ts` 83-85 | A pixel technician jumps a rolling fiber spool while a purple boss pushes more from the top of a red and white tower. | Un técnico en píxeles salta un carrete de fibra mientras un jefe morado empuja más desde lo alto de una torre roja y blanca. | Um técnico em pixels pula um carretel de fibra enquanto um chefe roxo empurra outros do alto de uma torre vermelha e branca. |
| `src/images.ts` 93-95 | Level 1, a water tower at night: the technician jumps over a red fiber spool between two platforms. | Nivel 1, una torre de agua de noche: el técnico salta un carrete de fibra rojo entre dos plataformas. | Nível 1, uma torre de água à noite: o técnico pula um carretel de fibra vermelho entre duas plataformas. |
| `src/images.ts` 103-105 | ...among three kinds of fiber spools and a spectrum ghost. | ...entre tres tipos de carretes y un fantasma del espectro. | ...entre três tipos de carretéis e um fantasma do espectro. |
| `src/images.ts` 229 | Jump the first spools | Salta los primeros carretes | Pule os primeiros carretéis |
| `src/images.ts` 231 | Three kinds of spools at once | Tres tipos de carretes a la vez | Três tipos de carretéis ao mesmo tempo |
| `src/i18n/translations.ts` 416, 486, 556 | ...dodge fiber spools and defeat... | ...esquiva carretes de fibra y vence... | ...desvie de carretéis de fibra e derrote... |
| `src/i18n/translations.ts` 419, 489, 559 | Dodge the fiber spools, collect... | Esquiva los carretes de fibra, junta... | Desvie dos carretéis de fibra, junte... |
| `src/pages/[...lang]/games/spectrum-kong.astro` 22, 31, 40 | One kind of spool, and it only rolls down. | Un solo tipo de carrete, y solo rueda hacia abajo. | Um só tipo de carretel, e ele só rola para baixo. |
| `src/pages/[...lang]/games/spectrum-kong.astro` 23, 32, 41 | ...while the spools keep coming. | ...mientras siguen cayendo carretes. | ...enquanto os carretéis continuam caindo. |

Arte del sitio por rehacer: `key`, `key-mobile`, `title`, `level-1-barrel-jump` (y renombrar a `level-1-spool-jump` en `images.ts` 92 y 229 y en `spectrum-kong.astro` 55), `level-2-install`, `level-3-rooftop`, `boss-radio-waves`, `stage-clear`. El logo cambió: KONG ahora es acero y cian. `src/components/KongPiece.astro` dibuja barriles pequeños en la página: cambiarlos por carretes. `public/play/spectrum-kong/index.html` es la copia jugable: se reemplaza con el juego terminado. También los mencionan `docs/design/site-refresh.md`, `docs/design/mockups/comp.html` y los guiones de `docs/design/capture/`.

## 14. Orden de implementación

1. **Paleta, mapas de bits y fuentes** (`parts/art1.js`). *Listo cuando:* `node fit.mjs` dice que todo cabe y que todos los signos existen en los tres idiomas.
2. **Lienzo de 400x300, escala entera y CRT.** *Listo cuando:* en 1280x720, 1920x1080 y 1440x900 a doble densidad cada píxel gordo mide un entero de píxeles reales y el juego cabe completo.
3. **Pisos, torres y fondos en capas fijas.** *Listo cuando:* no hay colores fuera de la paleta y la primera fila de cada piso coincide con su `y`.
4. **Rico, carretes, Rey, fantasma, fichas, antenas.** *Listo cuando:* `node check.mjs touch` da 0 golpes sin contacto y ningún contraste baja de 3:1 con CRT.
5. **Jefe y tormenta.** *Listo cuando:* el círculo de 40 px coincide con el radio real y la vida se lee en la franja.
6. **Marcador y pantallas.** *Listo cuando:* los clics de idioma caen donde antes y las nueve pantallas se revisaron en EN, ES y PT.
7. **Efectos y movimiento reducido.** *Listo cuando:* con la preferencia activa nada tiembla, destella ni parpadea.
8. **Textos de carrete** en juego, README y sitio. *Listo cuando:* buscar `barrel|barril|barris` en textos visibles no da resultados.
9. **Cierre.** *Listo cuando:* `selfcheck.js` pasa sin tocarlo, las secciones [6] y [8] a [10] no cambian, hay 0 peticiones de red, la mediana con GPU queda bajo 2 ms y se jugó una partida completa en Chrome, Safari y Firefox.

En el repo están 1 a 7, y de 8 el juego y el README. Falta el sitio.

### Inventario de piezas

| Pieza | Hoy en el repo | Cambio |
|---|---|---|
| `drawPlayer`, cinco `draw*Barrel`, `drawPlatform`, `drawLadder`, `drawToken`, `drawAntennaSpot`, `drawBackhaulSpot`, `drawVillain`, `drawSpectrumGhost` | sí | se reemplazan por figuras precalculadas |
| `drawRuralBg`, `drawFarmBg`, `drawCityBg`, `drawBossBg` | sí | mismo nombre, pintan una sola vez en memoria |
| `render*` | sí | mismos nombres y transiciones |
| `PAUSE_MENU` | sí | una opción más |
| `bmp`, `text`, `panel`, `layer`, `present`, `fit` | no | nuevas |

## 15. Opción aparte: cajas del tamaño del dibujo

**No hace falta y no está en el prototipo.** Serviría para quitar el margen de 22 unidades a favor del jugador.

Con Rico de 24x36 y carretes de 26x26, el salto actual (54 unidades) ya no libra un carrete con holgura. Subirlo a unas 70 haría que Rico alcance el piso de arriba, porque en el nivel 3 hay pisos a 70. Entonces habría que:

- separar los pisos a 90 o más y quitar al menos uno en los niveles 2, 3 y jefe;
- recolocar escaleras, antenas, fichas y plataformas móviles;
- recalibrar salto, velocidades y frecuencia;
- rehacer las rutas de `selfcheck.js` y volver a probar que cada nivel se puede ganar.

Se pierde el balance ya probado. Recomendación: no hacerlo.

## 16. Sin verificar

- Una persona jugando. Las pruebas son por programa y con teclas simuladas.
- Safari y Firefox; solo se probó Chromium.
- Equipos lentos o sin GPU a pantalla completa: ahí 11 ms por cuadro en un M5 pueden ser demasiados. Si pasa, hay salida barata: dejar el canvas en 400x300, ampliarlo con CSS y pintar las líneas CRT con un fondo CSS.
- Lectura con daltonismo: cada tipo tiene silueta y marca propias, pero no se simuló.
- Pantallas táctiles: el juego no tiene controles para ellas, hoy tampoco.

Skills: ui-ux-pro-max:ui-ux-pro-max
