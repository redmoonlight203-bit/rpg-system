// Matriarca Kuro, Tsukikage y Flor Negra configurados SOLO con datos del Yunque (ningún nombre llega al motor).
// Las cifras son las provisionales de la ficha (docs/manifestacion.md); sirven para probar las primitivas.
const base={cantidad:0,caras:4,modificador:0,tipo_dano:'',estado:'',duracion:0,coste_ph:0};
const SALV={cd:12,atributo:'salvacion'};
const ATURDIDO={id:'aturdido',nombre:'Aturdido',icono:'estrellas',categoria:'fisico',duracion:{tipo:'turnos',turnos:1},efectos:[{tipo:'perder_turno',consumir:true}]};
export const ABRAZO={id:'abrazo_lunar',nombre:'Abrazo lunar',categoria:'narrativo',duracion:{tipo:'combate'},efectos:[{tipo:'anular_ataques',cargas:1,consume:'intento'}]};
export const MANIFESTACION={movimiento:12,armadura:0,ph:1,vida:1,alcance_separar:6,retorno:'al_ser_atacado',paga:'portador',reservar_manos:true,
 atravesar:{cantidad:1,caras:20,tipo_dano:'cortante',afecta:'todos',al_terminar_ocupada:'avanzar'}};
export const tsukikage={
 id:'tsukikage',nombre:'Tsukikage',slot_tipo:'dos_manos',tipo_creacion:'objeto',stats:{armadura:2,bono_impacto:1},
 efectos:[
  {...base,id:'separar',nombre:'Abrir a distancia',efecto:'desplazamiento',tablero:{alcance:6,forma:'individual',tamano:0,afecta:'todos'},manifestacion:MANIFESTACION},
  {...base,id:'proyeccion',nombre:'Proyección lunar',efecto:'dano',cantidad:1,caras:6,tipo_dano:'arcano',remoto:{requiere:'unido'},tablero:{alcance:8,forma:'individual',tamano:0,afecta:'enemigos'}},
  {...base,id:'reencuentro',nombre:'Reencuentro lunar',efecto:'dano',cantidad:2,caras:12,coste_ph:1,remoto:{reunir:'antes'},
   salvacion:{...SALV,exito:'solo_estado'},estado_impacto:ATURDIDO,tablero:{alcance:0,forma:'cuadrado',tamano:3,afecta:'enemigos',origen_area:'lanzador'}},
  {...base,id:'eclipse',nombre:'Eclipse de los mil pétalos',efecto:'dano',cantidad:5,caras:20,coste_ph:5,usos_encuentro:1,remoto:{reunir:'despues'},presupuesto:'principal',
   salvacion:{...SALV,exito:'mitad'},estado_impacto:ATURDIDO,estado_solo_fallo:true,tablero:{alcance:0,forma:'cuadrado',tamano:1,afecta:'enemigos',origen_area:'corredor',ancho_corredor:1}},
  {...base,id:'lluvia',nombre:'Lluvia de pétalos',efecto:'dano',cantidad:3,caras:8,coste_ph:2,tipo_dano:'cortante',remoto:{emisor:'manifestacion'},tablero:{alcance:0,forma:'circulo',tamano:3,afecta:'enemigos',origen_area:'lanzador'}},
  {...base,id:'reflejo_lunar',nombre:'Reflejo lunar',efecto:'estado',coste_ph:1,reaccion:{disparador:'antes_ser_atacado',principal:{intercambiar:{}}}},
  {...base,id:'refugio',nombre:'Refugio de seda',efecto:'estado',coste_ph:2,remoto:{emisor:'manifestacion'},reaccion:{disparador:'aliado_atacado',alcance:3,principal:{interponerse:{}}}},
 ],
 reglas:[{id:'abrazo',nombre:'Abrazo lunar',evento:'unirse',condicion:{tipo:'siempre'},efectos:[{tipo:'estado',destino:'yo',clave:'abrazo_lunar',estado_def:ABRAZO}],coste_ph:0,coste_fatiga:0,enfriamiento:0,usos:0,prioridad:0}],
};
export const florNegra={
 id:'flor_negra',nombre:'Flor Negra',slot_tipo:'pechera',tipo_creacion:'objeto',stats:{},
 efectos:[
  {...base,id:'vida',nombre:'Ate viviente',efecto:'estado',solo_pasivo:true,vida_objeto:{maxima:30,nombre:'Ate'}},
  {...base,id:'castigo',nombre:'Castigo del amo',efecto:'recuperar_ph',modificador:4,coste_vida_objeto:{cantidad:2,caras:12,insuficiente:'impedir'},tablero:{alcance:0,forma:'individual',tamano:0,afecta:'yo'}},
 ],
 reglas:[
  {id:'aliento',nombre:'Aliento instintivo',evento:'ser_atacado',condicion:{tipo:'distancia',sujeto:'actor',operador:'<=',valor:1},
   efectos:[{tipo:'salvacion',destino:'cercanos',radio:1,cd:12,atributo:'salvacion',exito:[],fallo:[{tipo:'estado',destino:'objetivo',clave:'quemadura'}]}],coste_ph:0,coste_fatiga:0,enfriamiento:0,usos:0,prioridad:0},
  {id:'hambre',nombre:'Hambre insaciable',evento:'muerte_cercana',alcance_evento:1,condicion:{tipo:'siempre'},
   efectos:[{tipo:'curar',destino:'yo',valor:{dados:1,caras:12}},{tipo:'ph',destino:'yo',valor:1}],coste_ph:0,coste_fatiga:0,enfriamiento:0,usos:0,prioridad:0},
 ],
};
export const bioelectricidad={id:'bio',nombre:'Bioelectricidad',stats:{},efectos:[
 {...base,id:'linea',nombre:'Línea eléctrica',efecto:'dano',cantidad:1,caras:12,coste_ph:2,elemento:'electricidad',tablero:{alcance:15,forma:'individual',tamano:0,afecta:'enemigos'},
  conexion:{clave:'linea',nombre:'Línea eléctrica',salvacion:SALV,cable:{cantidad:1,caras:12,mantenimiento_ph:4,afecta:'enemigos',una_vez_por_turno:true}}},
 {...base,id:'descarga',nombre:'Descarga',efecto:'dano',cantidad:1,caras:12,presupuesto:'adicional',elemento:'electricidad',descarga:{clave:'linea',salvacion_romper:SALV},tablero:{alcance:15,forma:'individual',tamano:0,afecta:'enemigos'}},
 {...base,id:'chispazo',nombre:'Chispazo',efecto:'dano',cantidad:1,caras:12,coste_ph:3,elemento:'electricidad',tablero:{alcance:0,forma:'cuadrado',tamano:7,afecta:'enemigos',origen_area:'dos_emisores',paridad:{portador:'blancas',referencia:'tablero'}}},
 {...base,id:'relampago',nombre:'Relámpago errante',efecto:'dano',cantidad:1,caras:12,coste_ph:3,elemento:'electricidad',tablero:{alcance:10,forma:'individual',tamano:0,afecta:'enemigos'},
  cadena:{alcance_rebote:4,max_por_objetivo:2,afecta:'enemigos',conductor_manifestacion:true}},
 {...base,id:'velo',nombre:'Velo de tormenta',efecto:'estado',coste_ph:2,reaccion:{usos:{tipo:'turno',maximo:1},
  esquiva_opuesta:{caras:20,contra_caras:12,empate:'mitad',al_fallar:'completo',contra_solo_adyacente:true,empujar:2,protege:{alcance:1,desde:'manifestacion'}},principal:{reducir:{modo:'mitad'}}}},
]};
export function matriarca(extra={}){
 return {id:'kuro',forja_id:null,nombre:'Matriarca',stats:{vida:60,ph:30,fatiga:10,armadura:10,salvacion:0,bono_impacto:2,movimiento:6,iniciativa:30,acciones_adicional:1,...extra.stats},
  configuracion:{tipo_creacion:'personaje',equipamiento:{mano_der:tsukikage,pechera:florNegra},habilidades:[bioelectricidad],
   conceptos:[{id:'desarmado',nombre:'Palma de Seda',alcance:1,dano:{cantidad:1,caras:6,modificador:0,tipo_dano:'contundente'},coste:{ph:0,fatiga:0},animacion:'punos',requiere_mano:true}],...extra.configuracion}};
}
export function criatura(id,stats={}){
 return {id,forja_id:null,nombre:id,stats:{vida:40,ph:0,fatiga:10,armadura:0,salvacion:0,bono_impacto:0,movimiento:6,iniciativa:0,...stats},configuracion:{tipo_creacion:'personaje'}};
}
