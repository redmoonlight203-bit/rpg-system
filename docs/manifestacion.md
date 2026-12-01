# Manifestación remota, cadenas, conexiones y objetos vivos · 30-11-2026

Primitivas nuevas del Yunque para crear sin programar armas que actúan solas (Tsukikage), objetos con vida
propia (Flor Negra), rayos que rebotan, enlaces y cables de energía. Nacieron de la ficha de la Matriarca Kuro,
pero ningún nombre llega al motor: son combinaciones de piezas. Código: `lib/manifestacion.ts` (tipos,
validación, geometría) y `lib/combate.ts` (motor). Pruebas: `tests/manifestacion.test.mjs`,
`tests/bioelectricidad-flor.test.mjs`, `tests/vida-objetos-database.mjs`.

## Qué faltaba y qué se añadió

| Faltaba en el Yunque | Ahora |
|---|---|
| Un arma que se separa y actúa como entidad sin desequiparse | Módulo **Manifestación** en una acción del objeto |
| Técnicas que usa el objeto separado y las pagan los PH del portador | Módulo **Vínculo remoto** (emisor) + «Sus técnicas las paga: el portador» |
| Acciones solo unidas o solo separadas | Vínculo remoto → «Disponible» |
| Teletransporte del portador al objeto y unión | Vínculo remoto → «Llega y golpea» / «Golpea y llega» |
| Intercambiar casillas (sin unir) y redirigir un ataque | Vínculo remoto → «Intercambiar»; reacción «Antes de que me ataquen» → «Intercambiar con su objeto» |
| Daño al atravesar criaturas, una vez por objetivo y turno | Manifestación → «Atraviesa criaturas» |
| Unión por contacto y al ser atacada | Automática; «Vuelve al portador: si la atacan / si la impactan / solo por contacto» |
| Inmunidad al siguiente ataque, recargable solo al reunirse | Primitiva de estado **Anular ataques** + regla «Al unirse con mi manifestación» |
| Áreas centradas en el objeto, corredor entre ambos, tablero de ajedrez | Alcance → «Origen del área» |
| Rayo que rebota con máximo de impactos por objetivo | Módulo **Cadena** |
| Enlace con el objetivo y descargas adicionales | Módulo **Conexión** + Avanzado «Solo contra conectados» |
| Cable de daño persistente que barre el tablero | Conexión → «tiende un cable» (dirigida a la propia manifestación) |
| Esquiva enfrentada con empate a la mitad, empuje y protección remota | Reacción → Esquiva enfrentada (opciones nuevas) |
| Objetos con vida propia | Pasiva del objeto → «El objeto está vivo» |
| Coste en vida del objeto (sacrificio) | Avanzado → «Cuesta vida del objeto vivo equipado» |
| Reglas al ser atacado, al morir alguien cerca, al unirse/separarse | Eventos nuevos en «Cuándo» |
| «Si el atacante está a 1 casilla» y «todos alrededor» | Condición **Distancia** y destino **Alrededor** |
| Usos por combate de una acción | Avanzado → «Usos por encuentro» |
| Estado solo si falla la salvación (con mitad de daño al superarla) | Avanzado → «El estado al impactar solo se aplica si falla la salvación» |

## Receta: la Matriarca Kuro

**Tsukikage** (objeto, dos manos):

1. Acción «Abrir a distancia» + módulo **Manifestación**: aparece a 6, mueve 12, ARM 0, PH 1, vuelve si la
   atacan, paga el portador, manos reservadas, atraviesa 1d20 a todos y avanza a la siguiente casilla libre.
2. «Proyección lunar» (1d6) + Vínculo remoto «Solo con el objeto unido».
3. «Reencuentro lunar» (2d12, 1 PH, salvación «evita el estado», estado al impactar Aturdido, alcance desde el
   lanzador cuadrado 3) + Vínculo remoto «Llega y golpea».
4. «Eclipse de los mil pétalos» (5d20, 5 PH, usos por encuentro 1, salvación mitad, Aturdido «solo si falla»,
   origen «Corredor entre ambos» con 3 casillas a cada lado) + Vínculo remoto «Golpea y llega».
5. «Lluvia de pétalos», «Protección», «Atracción lunar» + Vínculo remoto «La usa el objeto separado» con alcance
   desde el lanzador (el lanzador es el paraguas).
6. «Reflejo lunar»: reacción «Antes de que me ataquen» → «Intercambiar con su objeto separado».
7. «Refugio de seda»: Vínculo remoto «objeto separado» + reacción «Cuando atacan a un aliado» alcance 3 →
   «Interponerse».
8. Regla del objeto «Al unirse con mi manifestación» → Estado al portador: estado propio con la primitiva
   **Anular ataques** (1 carga, se gasta con cualquier ataque, duración: combate).

**Bioelectricidad** (habilidad): «Línea eléctrica» con módulo Conexión (+ cable, 4 PH por turno), «Descarga»
adicional «Solo contra conectados», «Chispazo» con origen «Dos emisores», «Relámpago errante» con módulo
Cadena (2 por objetivo, conductor: la manifestación), «Velo de tormenta» como reacción con esquiva enfrentada
(empate mitad, por debajo completo, contra 1d12 solo adyacente, repele 2, protege a 1 casilla del objeto).

**Flor Negra** (objeto, torso): pasiva «El objeto está vivo» (vida máxima), «Castigo del amo» (Recuperar PH 4 +
«Cuesta vida del objeto» 2d12, «No se completa» si no alcanza), regla «Cuando me atacan» + condición Distancia
autor ≤ 1 → Salvación a «Alrededor» radio 1 → si falla, estado Quemadura; regla «Cuando cae alguien cerca» →
Curar 1d12 y PH +1 al portador.

Los datos completos de esta receta están en `tests/helpers/matriarca.mjs` (con las cifras provisionales).

## Reglas del motor (decisiones tomadas donde la ficha dejaba pendientes)

Todas son configurables o se pueden cambiar en un solo sitio si el creador decide otra cosa.

- **Separar** se apunta como un dash (casilla libre, visible, a la distancia configurada). La manifestación tira
  iniciativa propia y aparece como una criatura controlada por el jugador del portador (como una invocación).
  Mientras está separada, el objeto sigue equipado: bonos, pasivas, reglas y habilidades se conservan; no se
  puede cambiar esa pieza del equipo hasta reunirse.
- **Ataque básico**: con el arma separada desaparece su ataque y vuelve el desarmado (Palma de Seda) aunque las
  manos estén reservadas.
- **Unión**: entrar en la casilla del otro, cruzarla (la manifestación se detiene), ser atacada (o impactada),
  quedarse sin vida, el teletransporte o la caída del portador. Cada unión real emite «Al unirse» una sola vez;
  el intercambio no une.
- **Ser atacada** con «vuelve si la atacan»: cualquier intento (individual o en área) la devuelve y el ataque se
  pierde. Una manifestación nunca se daña con sus propias áreas.
- **Lanzamiento al separarse** (opcional, Manifestación → «Al separarse sale disparado»): el objeto recorre la línea
  recta hasta la casilla elegida, daña una vez a cada criatura de la trayectoria con su propio daño (salvación
  para la mitad) y aparece al final; si esa casilla está ocupada sigue hasta la siguiente libre. Los muros impiden
  el lanzamiento. No cuenta como «atravesar»: en su primer turno la Danza puede volver a dañar a los mismos.
  La animación de la acción («Editar animación») acompaña al objeto: el trayecto va del portador a la casilla final,
  hay un impacto por cada criatura golpeada y la ficha del objeto sale volando desde su portador.
- **Atravesar**: camino más corto por casillas sin muro; daña al pasar (no al portador) una vez por criatura y
  turno de la manifestación. Si acaba en casilla ocupada sigue en la misma dirección hasta una libre (esas casillas
  también cuentan como atravesadas); sin casilla libre, el movimiento no se permite. Nunca atraviesa muros.
- **Anular ataques**: se gasta antes de la tirada (modo «intento») o tras una tirada que impactaría («impacto»).
  No se acumula: reunirse con la carga sin gastar no añade otra. Persiste mientras están separados.
- **Cadena**: cada salto tira su propio impacto y aplica sus reacciones. Elige primero a quien menos golpes lleva y
  después al más cercano (con línea de visión). El conductor no recibe daño, se usa como máximo las veces
  configuradas y no permite volver al último objetivo. Tope de seguridad: 60 saltos.
- **Conexión**: tras resolver la acción, cada objetivo vivo tira la salvación; si falla queda conectado. La
  descarga solo admite objetivos conectados por esa clave; tras ella, el objetivo puede romper la conexión.
  Las conexiones se rompen si cualquiera de los dos cae.
- **Cable**: se tiende sin daño inicial. Daña a quien cruza su segmento o a quien queda barrido por el movimiento
  de un extremo (incluidos teletransportes, intercambios y empujones), una vez por criatura y turno. Paga el
  mantenimiento al terminar cada turno de quien lo tendió (no el turno en que nace); si no puede pagar, se corta.
  Al unirse (o caer un extremo) se cierra sin cobrar más. Se pinta en el tablero como una franja violeta.
- **Dos emisores**: la paridad se fija al tablero por defecto (blancas y negras siempre complementarias). Sin el
  objeto separado solo emite el portador. La casilla de cada emisor queda fuera salvo que se marque lo contrario.
  Nadie recibe dos veces el mismo golpe por solaparse las áreas.
- **Esquiva enfrentada ampliada**: supera → anula y contraataca; empate y derrota según la configuración (por
  defecto, como antes: empate anula y perder deja la mitad). La protección remota comparte los usos de la
  reacción y la paga su dueño.
- **Vida del objeto**: independiente de la del portador; curarlo no la cura (salvo «Curar → cura objetos vivos»).
  Se guarda en el encuentro y, al confirmar el progreso, en la instancia del inventario
  (`stats.vida_objeto_actual`, migración `20261130181829_vida_objetos.sql`). Qué pasa a 0 queda a criterio del GM.
- **Coste en vida del objeto**: se tira, se valida y se cobra en la misma operación que el efecto; con «No se
  completa» no se cobra nada si no alcanza.
- **Cuando cae alguien cerca**: no exige autoría ni bando; una vez por muerte real.
- **Las reacciones de las piezas equipadas** ya funcionan aunque la pieza no tenga niveles (antes solo las copias
  con progresión las aportaban).

## Pendiente para el creador

Las decisiones que la ficha marca como pendientes y siguen siendo del creador (cifras provisionales, qué ocurre
a 0 de vida de Flor Negra, si el paraguas cuenta como «otro objetivo» de la cadena, etc.) se cambian en los
campos del Yunque sin tocar código. Este cambio no crea a la Matriarca ni sus objetos: se crean en el Yunque.
