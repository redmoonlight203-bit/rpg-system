import {distanciasMovimiento,rutaMovimiento,type MapaCombate,type Posicion} from '../lib/combate';
import {casillasHuella,claveHuella} from '../lib/huellas-combate';
import {capaFicha} from '../lib/combate-interfaz';
import {mapaDeCapa} from '../lib/pisos';
import type {FichaTablero} from './TableroCombate';

export const claveCasilla=claveHuella;
const reserva=(f:FichaTablero)=>({huella:f.huella_reserva??f.huella});
export const otrasHuellas=(ficha:FichaTablero,fichas:FichaTablero[],mapa?:MapaCombate)=>
 fichas.filter(f=>f.id!==ficha.id&&(!mapa?.pisos||capaFicha(f)===capaFicha(ficha))).flatMap(f=>casillasHuella(reserva(f),f.posicion));

export function distanciasFicha(ficha:FichaTablero,inicio:Posicion,fichas:FichaTablero[],columnas:number,filas:number,mapa:MapaCombate|undefined,limite:number){
 const capa=capaFicha(ficha);
 return distanciasMovimiento(inicio,otrasHuellas(ficha,fichas,mapa),columnas,filas,mapaDeCapa(mapa,capa),limite,capa==='aire',ficha,reserva(ficha));
}

export function rutaFicha(ficha:FichaTablero,inicio:Posicion,fin:Posicion,fichas:FichaTablero[],columnas:number,filas:number,mapa?:MapaCombate,distancias?:Record<string,number>):Posicion[]{
 const d=distancias??distanciasFicha(ficha,inicio,fichas,columnas,filas,mapa,columnas*filas*2),capa=capaFicha(ficha);
 return rutaMovimiento(ficha,inicio,fin,d,mapaDeCapa(mapa,capa),capa==='aire',reserva(ficha));
}
