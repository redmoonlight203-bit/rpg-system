// Genera la Nebulización rehecha (2026-11-30) a partir del documento del jugador, equilibrada.
// Salida: supabase/seeds/nebulizacion.json (fuente de verdad) y la migración que la guarda en forja_maestra.
// Todo usa piezas configurables del Yunque (zonas, recursos, rasgos, invocación): nada está programado para la nube.
import {writeFileSync} from 'node:fs';
const ID=n=>`eeab1125-5201-40af-84cc-${String(n).padStart(12,'0')}`;
const VFX=n=>`/vfx/foundry/${n}-preview.png`;
const SALV=(cd,exito)=>({cd,atributo:'salvacion',exito});
const CIEGO=cd=>({afecta:'enemigos',estado:'ciego',salvacion:{cd,atributo:'salvacion'}});
const tablero=(forma,alcance,tamano,afecta,extra={})=>({color:'azul',forma,alcance,tamano,afecta,...extra});
const base={cantidad:0,caras:4,modificador:0,tipo_dano:'contundente',estado:'',duracion:0,coste_ph:1,naturaleza:'magica'};

// ── Zonas (primitiva genérica). Cifras rebajadas respecto al documento: −2/−3/−4 al impacto (no −4/−6) y +2 salvación (no +5).
const ZONA={
 baja:{id:'nubes_bajas',nombre:'Nubes bajas',color:'blanco',aspecto:'nube',duracion:3,max_activas:2,aliados:{salvacion:2},enemigos:{bono_impacto:-2},al_disiparse:CIEGO(12),
  descripcion:'Percepción de masa y movimiento libre del lanzador dentro de la nube.'},
 media:{id:'nubes_medias',nombre:'Nubes medias',color:'gris',aspecto:'nube',duracion:2,max_activas:1,aliados:{salvacion:2},enemigos:{bono_impacto:-3},al_disiparse:CIEGO(13)},
 alta:{id:'nubes_altas',nombre:'Nubes altas',color:'azul',aspecto:'nube',duracion:2,max_activas:1,aliados:{salvacion:2},enemigos:{bono_impacto:-4},al_disiparse:CIEGO(14)},
 cb:{id:'cumulonimbus',nombre:'Cumulonimbus',color:'violeta',aspecto:'tormenta',duracion:4,mantenimiento_ph:1,max_activas:1,aliados:{salvacion:2},enemigos:{bono_impacto:-3},
  descripcion:'Tormenta con tres secciones (alta, media y baja). Cuesta 1 PH del núcleo por turno.'},
};
const CARGA='carga_tormenta';
// La base solo admite estados del catálogo antiguo en estado_tipo: Mojado va como definición propia (rayo ×2).
const MOJADO={id:'mojado',nombre:'Mojado',icono:'agua',origen:'agua',categoria:'elemental',duracion:{tipo:'turnos',turnos:2},
 efectos:[{tipo:'vulnerabilidad_elemental',consume:true,reacciones:[{nombre:'Conducción',elemento:'electricidad',multiplicador:2}]}]};

const efectos=[
 // ── Nubes bajas ──
 {...base,id:ID(114),nombre:'Estratos · banco de nubes',grupo_barra:'Nubes bajas',efecto:'estado',estado:'Nubes bajas',estado_tipo:'narrativo',imagen:VFX('dust-puff'),
  tablero:tablero('cuadrado',5,3,'todos'),zona:{...ZONA.baja,solo_zona:true},
  descripcion:'Extiende un banco de nubes bajas de 3×3 casillas durante 3 turnos.'},
 {...base,id:ID(101),nombre:'Estratos · manto',grupo_barra:'Nubes bajas',efecto:'estado',estado:'Manto de estratos',estado_tipo:'narrativo',duracion:2,bonos_estado:{armadura:2},imagen:VFX('dust-puff'),
  tablero:tablero('individual',5,0,'aliados')},
 {...base,id:ID(102),nombre:'Cúmulos · ariete',grupo_barra:'Nubes bajas',efecto:'dano',cantidad:1,caras:6,imagen:VFX('bubble-burst'),tablero:tablero('individual',5,0,'enemigos')},
 {...base,id:ID(103),nombre:'Estratocúmulos · parapeto',grupo_barra:'Nubes bajas',efecto:'estado',estado:'Parapeto nublear',estado_tipo:'narrativo',duracion:2,coste_ph:2,bonos_estado:{armadura:4},imagen:VFX('ice-wall'),
  tablero:tablero('individual',5,0,'aliados')},
 // ── Nubes medias ──
 {...base,id:ID(105),nombre:'Altoestratos · velo grueso',grupo_barra:'Nubes medias',efecto:'dano',cantidad:1,caras:6,coste_ph:2,salvacion:SALV(13,'mitad'),imagen:VFX('poison-cloud'),
  tablero:tablero('cuadrado',5,3,'enemigos'),zona:ZONA.media,
  descripcion:'Golpea el área y deja nubes medias: los enemigos dentro tienen −3 al impacto.'},
 {...base,id:ID(104),nombre:'Altocúmulos · proyectiles',grupo_barra:'Nubes medias',efecto:'dano',cantidad:2,caras:6,coste_ph:2,rafaga:true,animacion:'proyectil',imagen:VFX('magic-missile'),
  tablero:tablero('individual',5,0,'enemigos')},
 {...base,id:ID(106),nombre:'Nimboestratos · lluvia',grupo_barra:'Nubes medias',efecto:'estado',estado:'Mojado',estado_tipo:'narrativo',estado_def:MOJADO,duracion:2,imagen:VFX('thunder-cloud'),
  tablero:tablero('individual',5,0,'enemigos')},
 // ── Nubes altas ──
 {...base,id:ID(109),nombre:'Cirroestratos · velo helado',grupo_barra:'Nubes altas',efecto:'estado',estado:'Nubes altas',estado_tipo:'narrativo',coste_ph:2,imagen:VFX('frozen-chill'),
  tablero:tablero('cuadrado',5,3,'todos'),zona:{...ZONA.alta,solo_zona:true},
  descripcion:'Halos de luz que refractan: los enemigos dentro tienen −4 al impacto.'},
 {...base,id:ID(107),nombre:'Cirros · látigo',grupo_barra:'Nubes altas',efecto:'dano',cantidad:1,caras:10,tipo_dano:'cortante',imagen:VFX('frost-breath'),tablero:tablero('individual',3,0,'enemigos')},
 {...base,id:ID(108),nombre:'Cirrocúmulos · esquirlas',grupo_barra:'Nubes altas',efecto:'dano',cantidad:1,caras:8,coste_ph:2,elemento:'hielo',tipo_dano:'hielo',imagen:VFX('ice-shard'),
  tablero:tablero('linea',5,3,'enemigos')},
 // ── Cumulonimbus: zona con mantenimiento + recurso de cargas ──
 {...base,id:ID(110),nombre:'Formar cumulonimbus',grupo_barra:'Cumulonimbus',efecto:'estado',estado:'Cumulonimbus',estado_tipo:'narrativo',coste_ph:3,imagen:VFX('thunder-cloud'),
  tablero:tablero('cuadrado',5,3,'todos'),zona:{...ZONA.cb,solo_zona:true},recurso:{nombre:CARGA,inicial:0,cambio:1},
  descripcion:'Forma la tormenta (nace con 1 carga). Mientras exista, el núcleo puede cargarla y gastar cargas.'},
 {...base,id:ID(115),nombre:'Cargar tormenta',grupo_barra:'Cumulonimbus',presupuesto:'adicional',efecto:'estado',estado_tipo:'narrativo',requiere_zona:'cumulonimbus',imagen:VFX('electrified'),
  tablero:tablero('individual',0,0,'yo'),recurso:{nombre:CARGA,inicial:0,cambio:1},estado:'Tormenta cargada',duracion:1,
  descripcion:'Acción adicional: el núcleo gasta 1 PH y la tormenta gana 1 carga (máximo 3).'},
 {...base,id:ID(116),nombre:'Tormenta · lluvia',grupo_barra:'Cumulonimbus',coste_ph:0,naturaleza:'automatica',requiere_zona:'cumulonimbus',efecto:'estado',estado:'Mojado',estado_tipo:'narrativo',estado_def:MOJADO,duracion:2,recurso:{nombre:CARGA,inicial:0,cambio:-1},imagen:VFX('thunder-cloud'),
  tablero:tablero('cruz',5,1,'enemigos'),descripcion:'1 carga: empapa (el rayo hace el doble).'},
 {...base,id:ID(111),nombre:'Tormenta · viento caliente y frío',grupo_barra:'Cumulonimbus',coste_ph:0,naturaleza:'automatica',requiere_zona:'cumulonimbus',efecto:'dano',cantidad:1,caras:8,salvacion:SALV(13,'anula'),recurso:{nombre:CARGA,inicial:0,cambio:-1},imagen:VFX('leaf-storm'),
  tablero:tablero('linea',5,3,'enemigos',{desplazamiento:{tipo:'empujar',cuando:'fallo_salvacion',casillas:3}}),descripcion:'1 carga: si fallan, 1d8 y empujados 3 casillas.'},
 {...base,id:ID(112),nombre:'Tormenta · granizo',grupo_barra:'Cumulonimbus',coste_ph:0,naturaleza:'automatica',requiere_zona:'cumulonimbus',efecto:'dano',cantidad:2,caras:8,elemento:'hielo',salvacion:SALV(13,'mitad'),recurso:{nombre:CARGA,inicial:0,cambio:-2},imagen:VFX('blizzard'),
  tablero:tablero('cruz',5,1,'enemigos'),descripcion:'2 cargas: 2d8 contundente en cruz; mitad si superan la salvación.'},
 {...base,id:ID(113),nombre:'Tormenta · rayo',grupo_barra:'Cumulonimbus',coste_ph:0,naturaleza:'automatica',requiere_zona:'cumulonimbus',efecto:'dano',cantidad:1,caras:20,elemento:'electricidad',tipo_dano:'electricidad',animacion:'proyectil',recurso:{nombre:CARGA,inicial:0,cambio:-3},imagen:VFX('lightning-strike'),
  tablero:tablero('individual',6,0,'enemigos'),descripcion:'3 cargas: 1d20 de rayo a un objetivo (necesita impactar; no ignora la ARM).'},
 // ── Densidad y cargas: rasgo combinable (potenciadores pagados con PH; se elige uno por ataque) ──
 {...base,id:ID(117),nombre:'Densidad',efecto:'estado',estado:'Densidad',estado_tipo:'narrativo',coste_ph:0,naturaleza:'automatica',solo_pasivo:true,
  rasgo:{id:'densidad_nublear',nombre:'Densidad',origen:'adquirido',descripcion:'Compacta la nube para que golpee más fuerte.',
   recursos:[{id:CARGA,nombre:'Carga de tormenta',tope:{tipo:'fijo',valor:3},inicial:0,generacion:[],recuperacion:'vaciar',visible:'todos',color:'#a88bd8'}],
   potenciadores:[[4,1],[6,2],[8,3],[10,4]].map(([caras,ph])=>({id:`densidad_d${caras}`,nombre:`Densidad d${caras}`,acepta:['ataque'],coste:{ph},componentes_anadidos:[{elemento:'ninguno',cantidad:1,caras}],limite_por_uso:1}))},
  descripcion:'Al atacar con una nube puedes pagar PH extra: +1d4 (1 PH), +1d6 (2), +1d8 (3) o +1d10 (4).'},
].map(e=>Object.fromEntries(Object.entries(e).filter(([,v])=>v!==undefined)));

const formas={
 nombre:'Formas de Nebulización',
 descripcion:[
  'Técnicas del Núcleo nublear; todas gastan la reserva de PH del núcleo, nunca la del lanzador.',
  'Nubes: cada banco queda en el tablero. Dentro, tus aliados tienen +2 a la salvación; los enemigos sufren −2 (bajas), −3 (medias) o −4 (altas) al impacto. Al disiparse, los enemigos que sigan dentro tiran salvación o quedan cegados.',
  'Cumulonimbus: tormenta que cuesta 1 PH por turno. Como acción adicional el núcleo gasta 1 PH para ganar 1 carga (máx. 3). Lluvia y viento cuestan 1 carga, granizo 2 y rayo 3.',
  'Densidad: al atacar puedes pagar PH extra para añadir +1d4 a +1d10 de daño.',
 ].join('\n\n'),
 configuracion_dados:efectos,
};
const nucleo={
 nombre:'Núcleo nublear',
 descripcion:'Núcleo de energía exclusivo de la Nebulización. ARM 15, 20 de vida y una reserva de 8 PH con la que crea y sostiene las nubes. No requiere concentración. Si cae, todas sus nubes se disipan. Tiene una acción adicional por turno (cargar la tormenta).',
 stats:{ph:8,dano:0,vida:20,fatiga:4,armadura:15,salvacion:0,iniciativa:0,movimiento:4,bono_impacto:2,acciones_adicional:1},
};
const nebulizacion={
 nombre:'Nebulización',
 descripcion:[
  'Gastas 4 PH para crear un Núcleo nublear (ARM 15, 20 de vida, 8 PH propios) que dura 5 turnos. El núcleo crea y sostiene las nubes con su propia reserva; no necesitas concentración.',
  'Dentro de tus nubes: +2 a la salvación (tú y tus aliados) y percepción de masa (sabes dónde está y qué tamaño tiene todo lo que hay dentro). Puedes caminar sobre la nube y moverte en vertical.',
  'Dispersión: cuando una nube se disipa, los enemigos que sigan dentro tiran salvación o quedan cegados.',
  'A criterio del GM (narrativo): manipular la forma de las nubes (muros, suelos, escaleras), reclamar nubes o tormentas naturales cercanas y el terreno nublear (las nubes sostienen hasta 1.000 lb por casilla y caen si el núcleo desaparece).',
 ].join('\n\n'),
 configuracion_invocacion:{modo:'existente',costePh:4,origenId:ID(2),maxActivas:1,claseMaxima:'S',duracionTurnos:5,maxHabilidades:1},
};
const datos={generado:'2026-11-30',formas:{id:ID(1),...formas},nucleo:{id:ID(2),...nucleo},nebulizacion:{id:ID(3),...nebulizacion}};
writeFileSync(new URL('../supabase/seeds/nebulizacion.json',import.meta.url),JSON.stringify(datos,null,1)+'\n');
const lit=v=>`'${JSON.stringify(v).replace(/'/g,"''")}'`;
const texto=v=>`'${v.replace(/'/g,"''")}'`;
const sql=`-- Nebulización rehecha desde el documento del jugador (2026-11-30). Generado por scripts/generar-nebulizacion.mjs.
-- Conserva los mismos ids: las copias ya entregadas guardan su snapshot y no cambian.
-- Antes de cambiar nada guarda la versión anterior en private.respaldo_nebulizacion_v1 (revertir: copiar de vuelta).
create table if not exists private.respaldo_nebulizacion_v1 (id uuid primary key, fila jsonb not null, guardado timestamptz not null default now());
alter table private.respaldo_nebulizacion_v1 enable row level security;
revoke all on private.respaldo_nebulizacion_v1 from public,anon,authenticated;
insert into private.respaldo_nebulizacion_v1(id,fila)
 select id,jsonb_build_object('descripcion',descripcion,'stats',stats,'configuracion_dados',configuracion_dados,'configuracion_invocacion',configuracion_invocacion)
 from public.forja_maestra where id in ('${ID(1)}','${ID(2)}','${ID(3)}')
 on conflict (id) do nothing;
update public.forja_maestra set descripcion=${texto(formas.descripcion)}, configuracion_dados=${lit(formas.configuracion_dados)}::jsonb where id='${ID(1)}';
update public.forja_maestra set descripcion=${texto(nucleo.descripcion)}, stats=${lit(nucleo.stats)}::jsonb where id='${ID(2)}';
update public.forja_maestra set descripcion=${texto(nebulizacion.descripcion)}, configuracion_invocacion=${lit(nebulizacion.configuracion_invocacion)}::jsonb where id='${ID(3)}';
`;
writeFileSync(new URL('../supabase/migrations/20261130150000_nebulizacion_zonas.sql',import.meta.url),sql);
console.log(`${efectos.length} acciones generadas.`);
