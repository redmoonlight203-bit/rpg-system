# Conceptos configurables · guía rápida para el GM

Todo se crea en el Yunque, sin JSON ni SQL. Una creación se lo da a un personaje como habilidad o pasiva; con
«herencia» por linaje o clan, a todos los que cumplan el requisito.

| Quiero… | En el Yunque |
|---|---|
| Una criatura inmune al fuego (pero no a Quemadura) | Habilidad → acción → Uso «Rasgo siempre activo» → Defensas: Daño «Fuego», modo «Sin daño» |
| Inmunidad a un estado o a la mente | Misma sección: columna Estado o Categoría (control, miedo, ilusión…) |
| Un objeto que protege mientras se lleva | Objeto equipable → acción «Rasgo siempre activo» → duración «Mientras esté equipada» |
| +2 Fatiga máxima en una capa | Objeto con ranura → «Mientras esté equipado» → Fatiga máxima |
| Un estado nuevo (Pánico, Sopor…) | Acción «Estado» → «Estado propio» → añadir primitivas |
| Una habilidad que atraviesa inmunidades | Acción → «Mente e inmunidades» → «Atraviesa inmunidades» |
| Un rasgo que potencia otras técnicas (Bioelectricidad) | Rasgo siempre activo → «Concede un rasgo combinable» → recursos y potenciadores |
| Un mordisco en lugar de puñetazo | Rasgo siempre activo → «Sustituye un concepto básico» → Ataque desarmado |
| Una guardia distinta | Igual, eligiendo «Guardia» |
| Una nube, niebla o campo que queda en el tablero | Acción con alcance → módulo «Zona»: duración, PH por turno, bonos dentro por bando y estado al disiparse ([guía](zonas.md)) |
| Una acción que solo funciona mientras existe esa zona | Acción → Avanzado → «Requiere la zona (clave)» |
| Cargas que se ganan y se gastan (Carga de tormenta) | Acción → módulo «Recurso» (+1 la gana, −N la gasta); un rasgo con un recurso de la misma clave le pone tope y barra visible |
| Un arma que se separa y actúa sola (Tsukikage) | Objeto → acción con módulo «Manifestación»; sus técnicas con «Vínculo remoto» ([guía](manifestacion.md)) |
| Inmunidad al siguiente ataque que se recarga al reunirse | Regla «Al unirse con mi manifestación» → estado con la primitiva «Anular ataques» |
| Un rayo que rebota entre enemigos | Acción de daño → módulo «Cadena» |
| Enlazar a un objetivo y descargar después, o un cable de energía | Módulo «Conexión» + Avanzado «Solo contra conectados» |
| Un objeto vivo con su propia vida (Flor Negra) | Pasiva del objeto → «El objeto está vivo»; Avanzado «Cuesta vida del objeto» |
| Algo que pasa cuando me atacan desde cerca o cae alguien a mi lado | Eventos «Cuando me atacan» / «Cuando cae alguien cerca» + condición «Distancia» + destino «Alrededor» |
| La animación de un arma | Acción de daño → «Esqueleto de la animación» (o «Nuevo esqueleto», solo el GM) |

Prioridad cuando hay varios conceptos: personaje → objeto equipado → habilidad. Si varios componentes de una técnica
reaccionan con el mismo estado (Mojado), reacciona el que aparece primero en la definición del estado.
