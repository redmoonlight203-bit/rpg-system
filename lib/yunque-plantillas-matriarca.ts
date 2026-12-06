import {nuevaContencion} from './contencion';
import {nuevoEfecto,type Efecto} from './creacion';
import {definicionBase,type DefinicionEstado} from './estados';
import {nuevaOrden} from './ordenes-condicionadas';
import {nuevaRegla,type Regla} from './reglas';
import type {Plantilla} from './yunque-plantillas';

const icono=(id:string)=>`/arte/kara-kuro/iconos/${id}.webp`;
const vfx=(id:string)=>`kara-${id}`;
const salvacion={cd:12,atributo:'salvacion'};
const objetivo=(alcance:number)=>({alcance,forma:'individual' as const,tamano:0,afecta:'enemigos' as const});
const alrededor=(tamano:number,afecta:'todos'|'enemigos'='enemigos')=>({alcance:0,forma:'circulo' as const,tamano,afecta,origen_area:'lanzador' as const,afecta_lanzador:false});
const aturdido=definicionBase('aturdido')!;
const quemadura=definicionBase('quemadura');
const separado={emisor:'manifestacion' as const};
const accion=(id:string,datos:Partial<Efecto>&{nombre:string})=>({tipo:'accion' as const,datos:{...nuevoEfecto(),id,efecto:'estado' as const,estado:datos.nombre,cantidad:0,coste_ph:0,...datos}});
const regla=(id:string,datos:Partial<Regla>&{nombre:string})=>({tipo:'cuando' as const,datos:{...nuevaRegla(),id,...datos}});
const fase=(minimo:number)=>({atributo:'fase_rei_gan',minimo});

const abrazo:DefinicionEstado={id:'abrazo_lunar',nombre:'Abrazo lunar',categoria:'narrativo',duracion:{tipo:'combate'},efectos:[{tipo:'anular_ataques',cargas:1,consume:'intento'}],animacion:{id:vfx('abrazo')}};
const proteccion:DefinicionEstado={id:'proteccion_lunar',nombre:'Protección lunar',categoria:'fisico',duracion:{tipo:'turnos',turnos:1},efectos:[{tipo:'bonos',bonos:{armadura:5}}]};
const derribo=definicionBase('derribado')!;

export const PLANTILLAS_MATRIARCA:Plantilla[]=[
 {id:'palma-de-seda',version:1,nombre:'Palma de Seda',descripcion:'Sustituye el desarmado por una técnica de mano abierta.',icono:'espada',para:'personaje',imagen:icono('palma'),fragmentos:[
  accion('palma-de-seda',{nombre:'Palma de Seda',solo_pasivo:true,imagen:icono('palma'),
   concepto:{id:'desarmado',nombre:'Palma de Seda',alcance:1,dano:{cantidad:1,caras:6,modificador:0,tipo_dano:'contundente'},coste:{ph:0,fatiga:0},animacion:'punos',requiere_mano:true,vfx:{impacto:vfx('palma')}}}),
 ]},
 {id:'tsukikage',version:2,nombre:'Tsukikage',descripcion:'Wagasa de dos manos. Une o separa la misma pieza y sostiene dos posiciones de combate.',icono:'luna',para:'objeto',slot:'dos_manos',imagen:icono('tsukikage'),fragmentos:[
  accion('abrir-a-distancia',{nombre:'Abrir a distancia',efecto:'desplazamiento',imagen:icono('tsukikage'),tablero:{...objetivo(6),afecta:'todos'},
   manifestacion:{movimiento:12,armadura:0,ph:1,vida:1,alcance_separar:6,retorno:'al_ser_atacado',paga:'portador',reservar_manos:true,
    atravesar:{cantidad:1,caras:20,tipo_dano:'cortante',afecta:'todos',al_terminar_ocupada:'avanzar',animacion:vfx('danza')}},vfx:{impacto:vfx('separacion')}}),
  accion('proyeccion-lunar',{nombre:'Proyección lunar',efecto:'dano',cantidad:1,caras:6,tipo_dano:'arcano',imagen:icono('abrazo'),remoto:{requiere:'unido'},tablero:objetivo(8),vfx:{recorrido:vfx('proyeccion'),impacto:vfx('proyeccion')}}),
  accion('reencuentro-lunar',{nombre:'Reencuentro lunar',efecto:'dano',cantidad:2,caras:12,coste_ph:1,imagen:icono('reflejo'),remoto:{reunir:'antes'},
   salvacion:{...salvacion,exito:'solo_estado'},estado_impacto:aturdido,tablero:{...alrededor(3),forma:'cuadrado'},vfx:{impacto:vfx('reencuentro')}}),
  accion('proteccion-lunar',{nombre:'Protección lunar',imagen:icono('abrazo'),coste_ph:1,duracion:1,estado:'Protección lunar',estado_def:proteccion,
   remoto:separado,tablero:{...alrededor(3,'todos'),afecta_lanzador:true},vfx:{lanzamiento:vfx('proteccion'),impacto:vfx('proteccion')}}),
  accion('atraccion-lunar',{nombre:'Atracción lunar',imagen:icono('petalos'),coste_ph:2,desplaza_sin_estado:true,remoto:separado,salvacion:{...salvacion,exito:'anula'},
   tablero:{...alrededor(4,'todos'),desplazamiento:{tipo:'atraer',casillas:2,cuando:'fallo_salvacion'}},vfx:{lanzamiento:vfx('atraccion')}}),
  accion('lluvia-petalos',{nombre:'Lluvia de pétalos',efecto:'dano',cantidad:3,caras:8,coste_ph:2,tipo_dano:'cortante',imagen:icono('petalos'),remoto:separado,tablero:alrededor(3),vfx:{lanzamiento:vfx('petalos'),impacto:vfx('petalos')}}),
  accion('reflejo-lunar',{nombre:'Reflejo lunar',coste_ph:1,imagen:icono('reflejo'),remoto:{requiere:'separado'},reaccion:{disparador:'antes_ser_atacado',principal:{intercambiar:{},animacion:vfx('reflejo')}}}),
  accion('refugio-de-seda',{nombre:'Refugio de seda',coste_ph:2,imagen:icono('abrazo'),remoto:separado,reaccion:{disparador:'aliado_atacado',alcance:3,principal:{interponerse:{},animacion:vfx('refugio')}}}),
  accion('eclipse-petalos',{nombre:'Eclipse de los mil pétalos',efecto:'dano',cantidad:5,caras:20,tipo_dano:'cortante',coste_ph:5,usos_encuentro:1,imagen:icono('eclipse'),presupuesto:'legendaria',remoto:{reunir:'despues'},
   salvacion:{...salvacion,exito:'mitad'},estado_impacto:aturdido,estado_solo_fallo:true,tablero:{...alrededor(1),forma:'cuadrado',origen_area:'corredor',ancho_corredor:3},vfx:{lanzamiento:vfx('eclipse'),impacto:vfx('eclipse')}}),
  regla('abrazo-lunar',{nombre:'Abrazo lunar',evento:'unirse',efectos:[{tipo:'estado',destino:'yo',clave:abrazo.id,estado_def:abrazo}],animacion:{id:vfx('abrazo')}}),
 ]},
 {id:'flor-negra',version:1,nombre:'Flor Negra',descripcion:'Kimono viviente. Su propia vida alimenta el fuego del Ate y puede convertirse en PH de la portadora.',icono:'fuego',para:'objeto',slot:'pechera',imagen:icono('flor-negra'),fragmentos:[
  accion('ate-viviente',{nombre:'Ate viviente',solo_pasivo:true,vida_objeto:{maxima:120,nombre:'Flor Negra'}}),
  accion('aliento-infernal',{nombre:'Aliento infernal',efecto:'dano',cantidad:3,caras:12,coste_ph:3,elemento:'fuego',tipo_dano:'fuego',imagen:icono('aliento'),
   estado_impacto:quemadura,salvacion_estado_impacto:salvacion,tablero:{...objetivo(6),forma:'cono',tamano:6,afecta:'todos',afecta_lanzador:false},vfx:{lanzamiento:vfx('aliento'),impacto:vfx('aliento')}}),
  accion('castigo-del-amo',{nombre:'Castigo del amo',efecto:'recuperar_ph',modificador:4,imagen:icono('hambre'),coste_vida_objeto:{cantidad:2,caras:12,insuficiente:'impedir'},
   tablero:{...objetivo(0),afecta:'yo',origen_area:'lanzador'},vfx:{impacto:vfx('castigo')}}),
  regla('aliento-instintivo',{nombre:'Aliento instintivo',evento:'ser_atacado',condicion:{tipo:'distancia',sujeto:'actor',operador:'<=',valor:1},
   efectos:[{tipo:'salvacion',destino:'cercanos',radio:1,...salvacion,exito:[],fallo:[{tipo:'estado',destino:'objetivo',clave:'quemadura'}]}],animacion:{id:vfx('aliento')}}),
  regla('hambre-insaciable',{nombre:'Hambre insaciable',evento:'muerte_cercana',alcance_evento:1,
   efectos:[{tipo:'curar',destino:'yo',valor:{dados:1,caras:12}},{tipo:'ph',destino:'yo',valor:1}],animacion:{id:vfx('hambre')}}),
 ]},
 {id:'conduccion-violeta',version:1,nombre:'Conducción violeta',descripcion:'Especialización personal que proyecta la bioelectricidad del clan mediante magia y usa una manifestación como segundo emisor.',icono:'rayo',para:'habilidad',imagen:icono('linea'),fragmentos:[
  accion('linea-electrica',{nombre:'Línea eléctrica',efecto:'dano',cantidad:1,caras:12,coste_ph:2,naturaleza:'magica',elemento:'electricidad',imagen:icono('linea'),tablero:objetivo(15),
   conexion:{clave:'linea_electrica',nombre:'Línea eléctrica',salvacion,cable:{cantidad:1,caras:12,mantenimiento_ph:4,afecta:'todos',una_vez_por_turno:true}},vfx:{lanzamiento:vfx('linea'),recorrido:vfx('linea'),impacto:vfx('descarga')}}),
  accion('descarga-electrica',{nombre:'Descarga conectada',efecto:'dano',cantidad:1,caras:12,presupuesto:'adicional',coste_ph:1,naturaleza:'magica',elemento:'electricidad',imagen:icono('linea'),
   descarga:{clave:'linea_electrica',salvacion_romper:salvacion},tablero:objetivo(15),vfx:{impacto:vfx('descarga')}}),
  accion('chispazo',{nombre:'Chispazo',efecto:'dano',cantidad:1,caras:12,coste_ph:3,naturaleza:'magica',elemento:'electricidad',imagen:icono('chispazo'),
   tablero:{...alrededor(7),forma:'cuadrado',origen_area:'dos_emisores',paridad:{portador:'blancas',referencia:'tablero'}},vfx:{lanzamiento:vfx('chispazo'),impacto:vfx('chispazo')}}),
  accion('relampago-errante',{nombre:'Relámpago errante',efecto:'dano',cantidad:1,caras:12,coste_ph:3,naturaleza:'magica',elemento:'electricidad',imagen:icono('relampago'),
   tablero:objetivo(10),cadena:{alcance_rebote:4,max_por_objetivo:2,afecta:'enemigos',conductor_manifestacion:true},vfx:{recorrido:vfx('relampago'),impacto:vfx('descarga')}}),
  accion('velo-tormenta',{nombre:'Velo de tormenta',coste_ph:2,imagen:icono('velo'),reaccion:{una_por_ronda:true,esquiva_opuesta:{caras:20,contra_caras:12,empate:'mitad',al_fallar:'completo',contra_solo_adyacente:true,empujar:2,protege:{alcance:1,desde:'manifestacion'}},principal:{reducir:{modo:'mitad'},animacion:vfx('velo')}}}),
 ]},
 {id:'contencion-irreversible',version:1,nombre:'Contención irreversible',descripcion:'Sello pasivo que se agrieta bajo un umbral. Su desgaste aumenta cada turno y deja un encuentro sucesor pendiente al morir el portador.',icono:'alma',para:'pasiva',fragmentos:[
  accion('contencion-irreversible',{nombre:'Contención irreversible',solo_pasivo:true,contencion:nuevaContencion()}),
 ]},
 {id:'orden-condicionada',version:1,nombre:'Orden condicionada',descripcion:'Implanta una orden latente con disparador, resistencia y resolución de un solo uso.',icono:'ojo',para:'habilidad',fragmentos:[
  accion('orden-condicionada',{nombre:'Orden condicionada',coste_ph:3,naturaleza:'magica',salvacion:{cd:18,atributo:'salvacion',exito:'anula'},tablero:objetivo(8),orden_condicionada:nuevaOrden()}),
 ]},
 {id:'esclavitud-laboratorio',version:1,nombre:'Esclavitud · Laboratorio',descripcion:'Propuesta editable del poder personal. Comprueba el contacto ocular y exige Rei-Gan Cristalizado.',icono:'ojo',para:'habilidad',imagen:icono('mandato'),fragmentos:[
  accion('mandato-diferido',{nombre:'Mandato diferido',coste_ph:3,naturaleza:'magica',imagen:icono('mandato'),requisito_forma:fase(2),contacto_visual:true,inmunidad_ocular:'rei_gan',
   salvacion:{cd:18,atributo:'salvacion',exito:'anula'},tablero:objetivo(8),orden_condicionada:nuevaOrden(),vfx:{impacto:vfx('mandato')}}),
  accion('arrodillate',{nombre:'Soberanía absoluta · Arrodíllate',coste_ph:4,naturaleza:'magica',imagen:icono('mandato'),requisito_forma:fase(3),requiere_dominio:true,
   estado:'Derribado',estado_def:derribo,tablero:{...objetivo(8),forma:'circulo',tamano:2,afecta:'todos',afecta_lanzador:false},vfx:{lanzamiento:vfx('decreto'),impacto:vfx('decreto')}}),
 ]},
];
