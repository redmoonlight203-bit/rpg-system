# Zonas en el tablero (primitiva «Zona») · 30-11-2026

Una acción con alcance puede dejar su área en el tablero: nubes, niebla, un campo de fuerza… Se configura en el
Yunque con el módulo **Zona** (lienzo: soltar un cable desde una acción → «Zona»; grimorio: «Zona», «Nube
protectora», «Niebla cegadora», «Campo sostenido»). No hace falta programar nada.

| Campo | Qué hace |
|---|---|
| Nombre y clave | La clave agrupa zonas del mismo tipo: dos zonas con la misma clave no suman sus bonos sobre una criatura. |
| Dura | Turnos del creador. El turno en que nace no cuenta. |
| PH por turno | Se pagan al terminar cada turno del creador. Si no puede pagar, la zona se disipa. |
| Máximo a la vez | Al crear una de más, se disipa la más antigua del mismo creador. |
| Solo crea la zona | La acción no necesita objetivos ni aplica su efecto: solo deja el área. |
| Bonos dentro | Para el bando del creador y para el contrario (salvación, impacto, ARM, daño, movimiento, iniciativa; −10 a +10). |
| Al disiparse | Estado del catálogo (p. ej. «Ceguera») a enemigos, aliados o todos los que sigan dentro, con salvación opcional. Nunca al creador. |

Reglas del motor (`lib/combate.ts`):

- Los bonos son estados con origen «zona» que se recalculan tras cada acción, movimiento o cambio de turno: entrar da el bono, salir lo quita.
- Si el creador cae (o la invocación que la creó termina), sus zonas se disipan y aplican su efecto de disipación.
- Al finalizar el combate desaparecen todas.
- Una acción con «Requiere la zona (clave)» solo se puede usar mientras quien la usa mantiene una zona con esa clave.
- El tablero pinta las casillas con el color de la zona; el panel de la casilla muestra su frase y los turnos que le quedan.

## Ejemplo: Nebulización

Rehecha desde el documento del jugador con estas piezas (datos en `supabase/seeds/nebulizacion.json`, generados por
`scripts/generar-nebulizacion.mjs`; migración `20261130150000_nebulizacion_zonas.sql`, que guarda la versión anterior
en `private.respaldo_nebulizacion_v1`).

| Documento | En el Yunque | Ajuste de equilibrio |
|---|---|---|
| Núcleo 3 PH, ARM 15, 20 vida, PH ligados a lo que le des | Invocación (4 PH, 5 turnos) del Núcleo nublear: ARM 15, 20 vida, 8 PH | Coste 4 y reserva fija de 8 en lugar de ilimitada |
| +5 salvación dentro de la nube | Zona: aliados +2 salvación | +2 |
| −4 / −6 al ataque de enemigos dentro (medias / altas) | Zonas: −2 bajas, −3 medias, −4 altas | Rebajado |
| Dispersión: salvación o cegado | Al disiparse: «Ceguera» con salvación CD 12/13/14 | — |
| Mantener: 1 PH por ronda | Cumulonimbus: 1 PH por turno | Las nubes normales duran 2–3 turnos sin coste |
| Estratos +2 ARM, cúmulos d6, estratocúmulos +6 ARM | Manto +2 ARM, ariete 1d6, parapeto +4 ARM (2 PH) | Parapeto rebajado |
| Altocúmulos d8 múltiples que siempre aciertan | Ráfaga de 2 × 1d6 con tirada | Sin acierto automático |
| Altoestratos d10, cobertura total | 1d6 en área (mitad con salvación) + nubes medias | — |
| Cirros/cirrocúmulos d12 | 1d10 látigo / 1d8 línea de hielo | Rebajado |
| Cumulonimbus 6 PH, cargas por acción adicional | Formar 3 PH (nace con 1 carga), «Cargar tormenta» adicional 1 PH, tope 3 | — |
| Granizo 3d8/1d8, rayo d20 que ignora ARM | Granizo 2d8 (mitad), rayo 1d20 con tirada de impacto | Sin ignorar ARM |
| Densidad d4…d20 | Rasgo «Densidad»: +1d4 (1 PH) … +1d10 (4 PH) a un ataque | Sin d12/d20 |
| Percepción de masa, caminar sobre la nube, manipular nubes, reclamar tormentas, terreno nublear | Texto de la habilidad | A criterio del GM (sin motor) |
