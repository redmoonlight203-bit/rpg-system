# Dimensiones de bolsillo

Espacios propios de un personaje (como un Kamui): un **tablero aparte** con su mapa y sus reglas. El combate sigue con el mismo orden de turnos; cada uno actúa en el tablero en el que está.

## Quién hace qué

- **GM** (`/dm/dimensiones`): crea la dimensión, la decora con la Forja de escenarios (vacío, pradera, mazmorra o ciudad), configura sus reglas y la asigna a un personaje. Decide si el dueño puede **decorar el mapa** y/o **ajustar curación y oxígeno** (con curación máxima y oxígeno mínimo).
- **Jugador dueño** (`/ficha/dimensiones`): la ve, y si se le permite la decora y ajusta, siempre **fuera de combate**. El servidor (`dimension_guardar_jugador`) vuelve a comprobar permisos, tamaño y límites, y rechaza el cambio si la dimensión está en un encuentro en preparación o en curso. Si tiene almacén, guarda y saca objetos (`dimension_objetos_jugador`).
- **Habilidad** (Yunque → acción de estado → *Usos especiales* → *Dimensión de bolsillo*): **absorber** (a un objetivo al alcance), **entrar**, **salir** (vuelve a la casilla por la que entró) o **expulsar** (a todos, o al objetivo).

## Reglas configurables (`lib/dimensiones.ts`)

| Regla | Opciones |
|---|---|
| Salida | **Sin rastro** (nada fuera; sale cuando el dueño decide o cae) · **Por tiempo** (N turnos del dueño; luego expulsa a todos) · **Con esfera** (deja una esfera con vida y armadura en el campo; si se destruye, todos vuelven) |
| Entrada | Solo el dueño · el dueño y sus aliados · cualquiera; si puede absorber a otros; capacidad; salvación opcional para resistirse |
| Curación | Cantidad al final del turno de quien está dentro: al dueño, a sus aliados o a todos |
| Oxígeno | Turnos de aire; al agotarse, daño cada turno (a todos o a todos menos el dueño) |
| Monstruos | Fichas de la Forja; aparecen cada N rondas mientras haya alguien dentro, hasta un máximo; del lado del dueño o contra él; pueden desaparecer al vaciarse |
| Almacén | Lista de objetos que se conserva |

Siempre: si el dueño cae (o deja de poder actuar), todos vuelven al campo.

## Persistencia

- Una dimensión **sin tiempo ni oxígeno** es persistente: si al acabar el encuentro quedan cautivos del bando contrario, **no cuentan para la victoria** (el combate puede darse por terminado) y el GM pulsa *Guardar lo que queda dentro* en el panel del combate. En el siguiente encuentro, al añadir la dimensión, siguen dentro.
- Con tiempo u oxígeno, al acabar el encuentro todos son expulsados.
- Los personajes de jugador y los aliados del dueño nunca se quedan dentro entre encuentros. Los monstruos generados que se desvanecen tampoco.

## En combate

- GM (`/dm/combate`): panel *Dimensiones de bolsillo* para añadirlas en preparación (con su dueño), ver quién está dentro, meter/sacar a mano, y al terminar guardar el contenido. Encima del tablero hay un selector *Campo principal / cada dimensión*.
- Jugador: el servidor le envía solo el tablero en el que está su personaje, un aviso «Estás en …» con el oxígeno y el tiempo restantes, y la lista de quién está en otro tablero.
- No se puede atacar ni apuntar áreas a otro tablero.

## Arquitectura

- `lib/dimensiones.ts`: tipos, valores por defecto, validaciones y límites del jugador (puro, incrustado en el motor Edge).
- `lib/combate.ts`: `DimensionActiva` en `Combate.dimensiones`; `en_dimension` en el combatiente; la ocupación, los muros y las medidas salen del tablero de cada uno (`claveSitio`, `mapaDe`, `medidasDe`); acciones (`usarDimension`); fin de turno (curación, oxígeno, tiempo); oleadas al cambiar de ronda; reconciliación tras cada acción (dueño caído, esfera rota); victoria (`cautivo`); cierre (`cerrarDimensiones`); `prepararDimension`, `quitarDimension`, `contenidoDimension`, `moverADimension`.
- Base de datos: `supabase/migrations/20261201120000_dimensiones_bolsillo.sql` (tabla `dimensiones_bolsillo`, RLS: GM todo, dueño lectura; RPC del jugador).

## Límites conocidos

- El almacén es una **lista narrativa** (nombre, cantidad, nota): no mueve objetos reales del inventario del jugador.
- Los efectos por proximidad que no pasan por el tablero de cada uno (algunas reacciones, «al morir alguien cerca», auras) pueden considerar cercano a alguien de otro tablero que esté en las mismas coordenadas. Los ataques, áreas, movimiento, cobertura, línea de visión y ocupación sí distinguen tableros.
- La niebla de guerra no se aplica dentro de una dimensión.

Pruebas: `tests/dimensiones.test.mjs` (motor) y `tests/dimensiones-database.mjs` (permisos y límites en PostgreSQL).
