# Forja de escenarios y primer tileset YUGEN

Acceso: **GM → Combate → preparación → Mapa de combate → Forja de escenarios**.

## Paquete instalado

La imagen aportada por el GM se conserva sin recomprimir en `public/tilesets/yugen-exteriores-oscuro-v1.jpg`. Aunque el archivo adjunto llevaba extensión PNG, su contenido real es JPEG de 1536×1536; se sirve con la extensión correcta. No se duplica el atlas dentro de los documentos de mapa.

El manifiesto `lib/tileset-yugen.ts` contiene **89 recortes manuales**: hierba, tierra, barro, grava, adoquines, caminos de tierra/piedra, muros, ruinas, cercas, portón, puerta, dos colores de techos, escaleras, rocas y tocones. Las filas de techos y objetos tienen divisiones distintas: una rejilla uniforme de 32 px rompería las piezas. Los recortes excluyen el borde de la celda en el atlas, pero la imagen conserva su fondo de hierba y las sombras originales.

La procedencia se registra como imagen proporcionada por el GM. Eso no constituye una afirmación de autoría ni una licencia de terceros verificada.

## Generación y uso

1. Elige **Bosque y senderos**, **Pueblo abandonado** o **Ruinas de piedra**.
2. Ajusta ancho/alto (8–24), densidad, camino de tierra/piedra y techo gris/rojo.
3. Genera con una semilla o pulsa **Otra variante**. Los ejes conectados reservan los cuatro accesos; los edificios abren su entrada hacia la calle. La decoración no invade los accesos reservados.
4. Pinta superficies, arrastra una pieza desde la paleta o usa un sello de 1×1, 2×2 o 3×3, con rotación. Los sellos grandes conservan su huella táctica completa y se borran como una sola pieza. No añaden detalle gráfico adicional a la imagen original.
5. Usa pincel/relleno, cuadrícula, zoom, deshacer/rehacer y protección de casillas. Proteger una parte de un objeto protege su huella entera. Si las protecciones introducen un conflicto de conectividad, se conserva el trabajo y se bloquea Aplicar hasta corregirlo.
6. Alterna **Ver interior / Ver techos**. Los techos son una capa visual y no bloquean por sí mismos el interior. El tablero compartido del GM y jugador también permite mostrarlos/ocultarlos; en combate comienza sin techos para ver las fichas.
7. **Aplicar al encuentro** guarda el documento y los datos tácticos con los permisos y revisiones existentes de `combate_guardar_ligero`. Cada pincelada queda local hasta aplicar. El mapa queda fijo al iniciar el combate.
8. **Descargar mapa / Abrir mapa** permite reutilizar escenarios completos entre encuentros, sin editar JSON. El archivo se valida antes de utilizarlo y contiene una referencia al tileset instalado.

El archivo actual es de exteriores. No se inventan muebles, suelo de madera ni árboles completos que no existen en la imagen. Los perfiles interiores antiguos siguen disponibles con atlas personalizados.

## Reglas visuales y tácticas

- Los caminos resuelven vecinos N/E/S/O y rotan variantes compatibles. Este atlas no incluye todos los cruces T nativos: se componen a partir de una cruz, cubriendo las salidas sobrantes con hierba. No se etiqueta falsamente una curva como un cruce T.
- Muros y cercas bloquean según `celdas`; piedras/tocones pequeños aportan cobertura; obstáculos grandes generados pueden bloquear; barro cuesta movimiento adicional. El pincel táctico permite cambiar esos comportamientos.
- Puerta y portón son sellos estáticos bloqueantes. Las entradas transitables generadas son huecos abiertos: no se representa una puerta cerrada como si estuviera abierta.
- Los techos se dibujan después de los objetos y pueden ocultarse sin modificar el mapa canónico.
- Se conservan los valores del motor actual: difícil cuesta 2, cobertura +2 ARM a distancia, peligro 2 daño. Esta entrega no añade reglas dinámicas de puertas o destrucción.

## Arquitectura

- `mapas-procedurales.ts`: contratos y versión 1 conservada; despacha la gramática nueva por `generatorVersion: 2.0.0`.
- `generador-exteriores.ts`: calles → edificios/ruinas → decoración → conectividad → restauración de protecciones completas.
- `tileset-yugen.ts`: atlas, recortes, familias y conectores; URL local permitida explícitamente.
- `mapas-topologia.ts`: azar estable y validación lineal de conectividad.
- `mapas-render.ts`: instrucciones deterministas por capas, composición de conectores y caché compartida de imágenes decodificadas.
- `mapas-edicion.ts`: edición con huellas, borrado íntegro, protección y relleno conectado.
- `mapas-archivo.ts`: validación de documentos portables, dimensiones, recortes, IDs y URLs.
- `TallerMapas.tsx`: editor visual con paleta, arrastre, controles de generación, historial y archivos. Flechas + espacio permiten pintar por teclado.
- `FondoMapaProcedural.tsx`: Canvas para el tablero compartido GM/jugador; las casillas existentes conservan selección, áreas, movimiento y efectos.

El servidor sigue autorizando el combate contra `celdas`, independientemente de las imágenes. No se regenera durante acciones ni se introducen escrituras por tile/fotograma. El atlas grande se descarga como recurso estático cacheable, no como base64 dentro de cada encuentro.

## Verificación y límites

La batería incluye 1000 semillas por cada uno de los cinco perfiles antiguos y 1000 por cada uno de los tres perfiles nuevos, alternando tamaños 8/12/16/20/24. Comprueba determinismo, conectividad, límites, accesos, conectores, orden de capas, huellas, borrado/protección, mapas portables y compatibilidad del guardado ligero.

Se verificó visualmente el renderer compartido mediante una página temporal de QA para pueblo, ruinas, senderos y ocultación de techos. La vista previa directa de Next no arrancó porque la infraestructura le añade opciones de Vite; por ello no se afirma una prueba visual completa de los controles React ni de dos sesiones Supabase autenticadas. La página temporal no forma parte de la app publicada. La compilación se comprueba con variables Supabase de ejemplo; no con acceso a la base real.

Continúan fuera de esta entrega del primer paquete: catálogo remoto independiente con versiones/publicación por campaña; importación de atlas grandes a Storage con validación de servidor; adaptadores genéricos de autotile 16/47; puertas/destructibles dinámicos; mapas de 64/128 y Workers/chunks; mediciones p95 en dispositivos móviles. El límite 24×24 pertenece también al servidor existente. Los atlas personalizados conservan el límite anterior de 250 KB y corte por rejilla.

## Gramática v3 (2026-11-15)

La v2 trazaba siempre la misma cruz central y los mismos solares: en 300 semillas de pueblo o ruinas producía un único trazado de calles y una única disposición de edificios; la semilla solo movía la decoración. `generador-exteriores-v3.ts` (`generatorVersion: 3.0.0`) hace que la semilla decida el esqueleto:

- accesos en posiciones distintas de cada borde y cruce descentrado;
- calles con quiebros propios, sin tramos paralelos pegados ni pegados al borde; no todos los accesos tienen calle;
- callejones sin salida y plazas ocasionales;
- edificios y ruinas de tamaño y posición variables, con la puerta hacia la calle más cercana y un sendero que la une;
- tejados según la forma del edificio; cercas horizontales y verticales;
- decoración en agrupaciones (pedregales, barrizales, tocones, escombros) en lugar de ruido uniforme.

Cada pieza que bloquea se valida al colocarla, así que el mapa queda siempre conectado. El taller genera con v3; los mapas guardados con v1 o v2 se abren y se dibujan igual que antes. La semilla inicial de un encuentro vacío deriva de su identificador, para que dos encuentros nuevos no empiecen con el mismo mapa. Pruebas: `tests/generador-exteriores-v3.test.mjs`.

Límite conocido: el arte sigue saliendo de un único tileset de 89 recortes, sin árboles ni interiores. La variedad de piezas solo crece añadiendo tilesets.

## Generador v4 «pintado» (2026-12-01)

El tileset único hacía que las piezas no combinaran: cada recorte traía su propio fondo y sombras, los giros torcían la luz y no había cielo, agua, cuevas ni interiores. La v4 (`generatorVersion: 4.0.0`) ya no usa imágenes:

- **Datos** (`lib/mapas-v4.ts`): el mapa guarda `procedural.escena` = bioma, suelo base, suelos por casilla, piezas (`arbol`, `muro`, `tejado`, `barril`…) y ajustes tácticos manuales. `celdas` se **deriva** siempre de ahí (`derivarCeldas`), así el servidor y el motor siguen validando solo `celdas`.
- **Regiones**: pradera, nieve con lagos helados, desierto con dunas y oasis, mar con costas y embarcaderos, mazmorra con salas talladas, infierno con ríos de lava y vacío dimensional con plataformas flotantes. Cielo y caverna se generan como pisos del tablero. En combate el hielo y las dunas son terreno difícil, y la lava es peligrosa.
- **Ciudades**: templada, nevada, del desierto, portuaria, subterránea e infernal. Cada variante combina edificios con puertas practicables, un pavimento propio y plazas o paseos adaptados a su entorno. El botón «Ver interior» oculta sus cubiertas.
- **Castillos** con inspiración japonesa, europea medieval y de fantasía. La entrada conecta con el patio y el edificio principal. Los planos grandes pueden incorporar torres y alas laterales. La fortaleza flotante conecta con el borde por un puente sobre el abismo.
- **Interiores** de residencia japonesa, gran salón medieval, taberna, biblioteca arcana y templo de fantasía. Abren con las cubiertas ocultas. La paleta permite añadir tatami, parqué, mármol, mamparas, mobiliario y vitrales a cualquier plano.
- **Pintor** (`lib/mapas-pintura.ts`): texturas generadas por código con una paleta común; los suelos naturales funden sus bordes (máscara difuminada + ruido), los artificiales son rectos; muros y roca con cara frontal 3/4, sombras, tejados a dos aguas por edificio, penumbra con luz de antorchas en mazmorras. Determinista.
- **Editor** (`components/ForjaEscenarios.tsx`): generar por bioma/semilla/tamaño/densidad, paleta de piezas y suelos, relleno, borrar, proteger, capa de efectos tácticos, deshacer, descargar/abrir. Se reutiliza para las dimensiones de bolsillo.
- Los mapas v1–v3 siguen abriéndose con el **editor clásico** y dibujándose igual.
- `validarMapa` cuenta ahora las casillas aisladas respecto al mayor componente.

Pruebas: `tests/mapas-v4.test.mjs` (determinismo, conectividad en todos los tamaños 8–24, validación de archivos, edición y protecciones).

## Pisos del tablero (2026-12-01)

Los mapas de la Forja v4 pueden llevar `mapa.pisos` (`lib/pisos.ts`): **cielo**, **subsuelo** y **agua**, del mismo tamaño que el suelo y alineados casilla por casilla. Se generan con la misma semilla (`generarPisosV4`): el cielo lleva nubes, el subsuelo es roca con túneles conectados y el agua existe solo bajo las casillas de agua del suelo (se recalcula al aplicar).

Reglas (solo en mapas con pisos; los demás conservan el tablero único de siempre):
- El piso de cada combatiente sale de la primitiva «Capa» de sus estados (o del vuelo del motor). Cada piso tiene su propia ocupación: quien vuela puede estar sobre alguien del suelo.
- Movimiento por el piso propio: el cielo no tiene muros; bajo tierra solo por los túneles; bajo el agua, solo por el agua. El terreno difícil/peligroso del suelo solo afecta al suelo.
- Cuerpo a cuerpo (alcance < 2, o sin alcance) solo dentro del mismo piso. A distancia, también al piso contiguo (cielo↔suelo↔subsuelo, suelo↔agua). Las nubes tapan la línea de visión (`ciegas`) y ocultan a quien está dentro a quien mira desde otro piso.
- Las áreas afectan solo al piso al que se apuntan: el del objetivo o, al apuntar una casilla, el piso que se está mirando (`centro.capa`).
- Quien no cabe al cambiar de piso (aterriza sobre otro) baja a la casilla libre más cercana.
- El tablero tiene un selector de piso (por defecto el de quien actúa); las fichas de otros pisos se ven atenuadas.

Pruebas: `tests/pisos.test.mjs`.
