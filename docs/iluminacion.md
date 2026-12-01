# Iluminación y visión en combate · 01-12-2026

La luz se suma a la niebla de guerra. El **cono** dice hacia dónde mira cada ficha y la **luz** dice qué distingue
dentro de ese cono. Sirve para emboscadas y para que pelear en campo abierto no se sienta igual que pelear dentro
de un edificio o de una cueva.

Código: `lib/luz.ts` (módulo puro), `lib/combate.ts` (sección «Iluminación» y «Antorchas, ruido y emboscadas»),
`components/CapaLuz.tsx` (tablero) y `supabase/functions/combate-jugador` (lo que recibe cada jugador).
Pruebas: `tests/luz.test.mjs` y `tests/jugador-edge.test.mjs`.

## Para el GM

1. En **Combate → Visión del encuentro**, elige una niebla (individual o por bando).
2. En **Iluminación**, elige la hora. Con «Sin iluminación» todo funciona como antes.

| Hora | Exterior | Bajo tejado | Mazmorra / caverna |
|---|---|---|---|
| Día | Iluminado | Penumbra | Oscuro |
| Atardecer | Iluminado hasta 4 casillas, penumbra más allá | Oscuro | Oscuro |
| Noche con luna | Penumbra hasta 4 casillas, oscuro más allá | Oscuro | Oscuro |
| Noche cerrada | Oscuro | Oscuro | Oscuro |

- **Fuentes del mapa.** Las piezas **Antorcha** (3 de luz + 2 de penumbra), **Farol** (4 + 2) y **Cristal** (1 + 2) que pintes
  con el editor de mapas alumbran solas. Las casillas con **Tejado** cuentan como interior. Los biomas Mazmorra y
  Caverna son subterráneos.
- **Repartir antorchas.** En preparación, elige a la criatura en «Ver como» y pulsa **Encender**: la lleva desde el
  inicio, sin coste. En combate, el panel actúa sobre quien tiene el turno.
- **Tú ves todo.** Ves el mapa completo, pero el motor aplica las reglas a tus criaturas: si no ven a su objetivo,
  atacan con desventaja y no hacen el crítico de emboscada. Con «Ver como» ves exactamente lo que ve una criatura.

## Niveles de luz

- **Iluminado**: se ve la ficha completa.
- **Penumbra**: un rival se ve como **silueta**, sin nombre, vida ni retrato. Los aliados se reconocen.
- **Oscuro**: no se ve nada.

Reglas de vista con luz:

- El cono decide hacia dónde se mira, y los muros, rocas y piezas sólidas tapan la vista. El **abismo** impide
  el paso pero no la vista: se ve y se dispara por encima.
- Lo **bien iluminado** (de día al aire libre, o junto a una antorcha o farol) se ve a **cualquier distancia**
  dentro del cono. El alcance de la mirada (5 + tamaño, o el del ojo) solo limita lo que está en penumbra.
- La antorcha delata a quien la lleva: el arquero en la oscuridad ve al portador, y el portador no lo ve a él.
- A quien está pegado a ti (a 1 casilla, dentro del cono) lo sientes al menos como silueta.
- Los muros cortan la luz. La cara del muro sí se ilumina.
- **Visión en la oscuridad** (ojo del Yunque, campo «Ve en la oscuridad»): hasta ese alcance la oscuridad cuenta
  como luz. Para una raza, ponla en un ojo permanente de una pasiva.
- **Oscuridad mágica** (zona): dentro no funciona ninguna luz ni la visión en la oscuridad.

Con niebla, el jugador recibe el dibujo del mapa solo de las casillas que ve; el tablero recuerda el de las ya
exploradas. La semilla del mapa nunca se envía.

## Reglas de combate

| Situación | Efecto |
|---|---|
| El objetivo no te ve (oscuridad, fuera de su cono) | **Ventaja** (d20 dos veces, el mayor) |
| Tú no distingues al objetivo (penumbra u oscuridad) | **Desventaja** (el menor) |
| Ambas | Se anulan |
| **Emboscada**: ningún rival te ha detectado desde el inicio y el objetivo no te ve | **Crítico automático** en el primer golpe (salvo un 1 natural) |

La emboscada se pierde en cuanto un rival te ve o te distingue como silueta, haces ruido, lanzas magia o actúas.

**Ataque a ciegas.** Con una acción de un objetivo elegida, toca una casilla oscura o en penumbra dentro del
alcance. Si hay alguien, el ataque sigue con las reglas de arriba. Si no hay nadie, pierdes la acción
(«golpe al vacío»).

## Ruido y destello

- Moverse o actuar **sin estar iluminado** deja una **onda**: una mancha de 3×3 casillas (5×5 para armas a dos manos)
  que contiene al autor, aunque no siempre en el centro. Moverse hace una onda pequeña y atacar, una mediana.
- La onda dura hasta el inicio del siguiente turno de quien la hizo. Solo hay una por criatura: la última.
- Una acción marcada **Silenciosa** en el Yunque (Avanzado) no deja onda.
- **Magia**: lanzarla hace que el lanzador brille hasta el inicio de su siguiente turno. Todos lo ven exacto.
  Marca **Magia sin destello** para excepciones.

## Antorchas

| Acción | Coste | Requisito |
|---|---|---|
| Encender antorcha improvisada | 2 casillas de movimiento | Una mano libre y un fuego al lado (pieza antorcha o farol, antorcha en el suelo, aliado con antorcha o zona de llamas) |
| Soltar | Gratis | Queda encendida en tu casilla |
| Recoger | 1 casilla de movimiento | Antorcha en el suelo en tu casilla o al lado |

- La antorcha improvisada da 3 de luz y 2 de penumbra, ocupa una mano y se consume a las **10 rondas**.
- **Cae al suelo** si el portador queda a 0 de vida o es derribado. Si cae en terreno peligroso o en agua, se apaga.

## En el Yunque y la Forja

- **Zona** (módulo Zona): campo «Luz»: *Ilumina* (con anillo de penumbra de 0 a 4) u *Oscuridad mágica*.
  Plantillas: **Orbe de luz** y **Oscuridad mágica**.
- **Ojo** (módulo Visión → Mirada): «Ve en la oscuridad» con su alcance.
- **Objeto** (pasiva de un objeto): «Da luz a quien lo lleva equipado», con luz y penumbra. No se consume.
- **Estado del catálogo «Luminoso»**: quien lo tiene brilla y no puede esconderse. Úsalo en una acción tipo «Marca luminosa».
- **Acción** (Avanzado): «Silenciosa» y «Magia sin destello».

## Fuera de esta versión

Sombras que proyectan los objetos, colores de luz, viento o lluvia que apagan antorchas y luz que entra por puertas
y ventanas.

## Despliegue

El servidor de combate (`combate-jugador`) anuncia `luz:true` en «capacidades». Hasta que se despliegue la versión
nueva, el selector de Iluminación del GM queda desactivado.
