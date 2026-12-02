# YŪGEN · Rei-Gan de Cuatro Kuro

La colección incluye 40 iconos PNG y 40 animaciones WebP con transparencia. Los iconos hereditarios representan el ojo y sus técnicas. La galería `/arte/rei-gan/vista-previa.html` abre con el Rei-Gan Despertado y permite filtrar las invocaciones y los clavos de Cuatro. Las láminas de cada familia están en `public/arte/rei-gan/laminas`.

El **Rei-Gan** es una sola habilidad de la Forja con herencia automática para el linaje Kuro. Cada portador tiene su propia maestría y acceso a las fases comunes. El poder único de la cristalización se crea como habilidad personal del portador, con un requisito de fase activa. Un Kuro puede usar las técnicas oculares comunes aunque su poder personal aún no esté definido.

## Cuatro Kuro

| Técnica | Regla |
| --- | --- |
| Clavo impulsado | Los **Clavos bioeléctricos** conceden esta técnica al equiparlos en una mano. **Estática**, el potenciador de la Bioelectricidad Kuro de la Forja, puede gastar de 1 a 3 Cargas (CB) para añadir 1d6 eléctrico por carga. |
| Espejo de Obsidiana | Con el ojo cristalizado o marchitado, Cuatro invoca una réplica de su aspecto y de sus clavos equipados. La réplica usa la Bioelectricidad Kuro con una reserva propia. Cuando un golpe la destruye, se derrite, prende a las criaturas cercanas y deja un foco en el suelo. |
| Llama negra | La llama adherida inflige 1d4 de fuego al inicio de cada uno de los tres turnos del afectado. El foco del suelo dura tres turnos de Cuatro y también prende a las criaturas que lo pisan. Una misma zona prende una sola vez a cada criatura. Las llamas caducan si Cuatro deja vencer su duración. |
| Sostener llama | Durante su turno, Cuatro elige un foco del suelo o una criatura afectada. Cada extensión paga 1 Fatiga, añade un turno al foco elegido y puede comprarse una vez por foco y turno de Cuatro. |
| Cerbero de Luto | La marchitación permite dar vida a una criatura de tres cabezas directamente con llama negra. El Cerbero tiene turno y vida propios. Su Mordida del Umbral inflige 2d6 perforantes. |

Para las pruebas, los clones duran tres turnos propios, cuestan 2 Fatiga y pueden coexistir dos. El Cerbero dura tres turnos propios, cuesta 4 Fatiga y tiene un límite de uno. El radio al caer es de una casilla y alcanza a criaturas de ambos bandos. Un clon que agota su duración se desvanece. Los dados, límites y costes son valores iniciales para el laboratorio.

## Montaje en el Yunque

- **Rei-Gan · Fases oculares** configura el linaje Kuro y la herencia automática al desplegarse. En el catálogo de campaña se usa la entrada general **Rei-Gan**, con el umbral del despertar y la revelación en combate al nivel 5.
- Despliega **Cuatro Kuro · Clavos bioeléctricos** en un borrador de objeto y equípalo en la ficha. Vincula la **Bioelectricidad Kuro** aprobada de la Forja como habilidad de Cuatro. **Espejo de Obsidiana** y **Cerbero de Luto** son habilidades personales. En Requisitos, enlaza Espejo de Obsidiana como habilidad previa del Cerbero.
- La configuración del motor incluye la migración SQL `20261201143506_progresion_latente_de_creaciones.sql`. Las funciones Edge se publican mediante el flujo de GitHub del repositorio. La migración de la base de datos se gestiona por separado.
- Abre la ficha de Cuatro Kuro en la Forja y entra en la Arena del Yunque para probar los clavos equipados, Bioelectricidad Kuro, Rei-Gan heredado y sus dos poderes personales. El laboratorio simula la maestría de las habilidades con requisitos de fase. La experiencia de la campaña se conserva por separado.
- Al añadir a Cuatro desde La Creación a un encuentro, su aparición independiente también carga el Rei-Gan con la maestría de demostración. Los cuerpos de campaña usan la maestría de su copia en el inventario.

## Nivel de cada portador

Cada Kuro recibe su propia copia del Rei-Gan al cumplir el linaje. El GM elige el nivel de esa copia en **Personajes → ficha → Niveles de habilidades heredadas y ocultas** (migración `20261202120000_niveles_heredados_gm.sql`). Al elegir un nivel, la copia recibe los puntos de ese nivel y las habilidades que enseñan los niveles alcanzados. El cambio se aplica desde el siguiente encuentro.

- Por debajo del nivel 5, el jugador no ve la habilidad.
- En su ficha y en combate solo aparecen las fases que ya alcanzó: Despertado en el nivel 5, Cristalizado en el 8 y Marchitado en el 10. Tampoco aparecen las técnicas ni los poderes personales que requieren una fase superior.
- Si el personaje deja de cumplir el linaje o el clan, la copia queda suspendida y conserva su nivel. Al volver a cumplirlo, recupera la misma copia.
- Una copia oculta sigue ganando puntos en los encuentros oficiales (terminar el combate, recibir daño y sobrevivir a un impacto) y aparece al alcanzar su nivel de revelación.

Las fichas de la Forja, como Cuatro Kuro, eligen el nivel en **Yunque → Niveles heredados** (migración `20261202150000_niveles_heredados_forja.sql`). Ese nivel se usa cuando la ficha entra en un encuentro y cuando se crea un cuerpo de campaña a partir de ella. Si no se elige ninguno, Cuatro entra con el nivel máximo y las demás fichas Kuro con el nivel inicial.

## Alcance del laboratorio

Las fases aplican sus bonos de ARM individualmente. El despertar cobra 1 PH en niveles 5–6, la cristalización gasta HP y Fatiga y retrocede al 20 %, y la marchitación acumula merma de HP máximo mientras dura el encuentro. El dominio sigue al portador y usa área 16 × 16 y salvación CD 18. Solo afecta a rivales del mismo tablero, y cada criatura tira una sola vez por encuentro: reabrir Marchitado no repite la salvación. El trance de la mirada tampoco asusta a los aliados ni cruza dimensiones. Liberar el dominio devuelve el control y la visión prestada. Las acciones temporales se eliminan al cerrar o terminar el encuentro y se recortan a la capacidad de la fase al descender.

El coste de las llamas, las estadísticas de invocación, la CD 13 de réplica y el reemplazo de la copia más antigua son decisiones de este montaje. La merma máxima y el Sueño eterno se resuelven dentro del encuentro. La persistencia de secuelas, las dos reacciones excepcionales de Marchitado y los premios narrativos de XP quedan pendientes de definición y validación. Se incluyeron iconos y animaciones de esas reacciones. La Red de clavos tiene recurso visual y queda disponible como variante artística.

Las pruebas específicas se ejecutan en TypeScript y en el motor que usa Supabase Edge. Las políticas de revelación se probaron en una base PostgreSQL local con usuarios simulados. La migración y las creaciones requieren validación en un entorno de pruebas antes de usarse en la campaña.
