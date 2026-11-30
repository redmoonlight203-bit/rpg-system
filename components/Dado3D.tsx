'use client';

import {memo,useEffect,useRef} from 'react';
import {geometriaDado} from '../lib/geometria-dados';
import {dibujarDado} from '../lib/render-dados';
import {ESTILO_DADO_PREDETERMINADO,type EstiloDado} from '../lib/estilos-dados';
import './dados-3d.css';

export const DURACION_DADO = 860;
export const retrasoDado = (indice: number) => Math.min(indice, 7) * 42;

let logoKuroi: Promise<HTMLImageElement | undefined> | undefined;
function cargarLogo(){
 return logoKuroi??=new Promise(resolve=>{
  const imagen=new Image();
  imagen.onload=()=>resolve(imagen);
  imagen.onerror=()=>resolve(undefined);
  imagen.src='/brand/yugen-kuroi.png';
 });
}

type Props = {
 caras?: number; valor?: number; girando?: boolean; animar?: boolean; indice?: number;
 estilo?: EstiloDado; tamano?: 'normal' | 'bandeja' | 'muestra' | 'mini';
};

function Dado3D({caras=20,valor,girando=false,animar=false,indice=0,estilo=ESTILO_DADO_PREDETERMINADO,tamano='normal'}:Props) {
 const canvas=useRef<HTMLCanvasElement>(null);
 const forma=geometriaDado(caras,valor).forma;
 useEffect(()=>{
  const lienzo=canvas.current, ctx=lienzo?.getContext('2d');
  if(!lienzo||!ctx)return;
  const densidad=Math.min(window.devicePixelRatio||1,2);
  lienzo.width=lienzo.height=Math.round(100*densidad);
  ctx.setTransform(densidad,0,0,densidad,0,0);
  const modelo=geometriaDado(caras,valor);
  const seMueve=indice<8&&(girando||animar)&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const inicio=performance.now()+retrasoDado(indice);
  let logo:HTMLImageElement|undefined, cuadro=0, avance=seMueve?0:1, activo=true;
  const pintar=()=>dibujarDado(ctx,modelo,estilo,valor,girando,avance,logo);
  if(estilo==='kuroi')void cargarLogo().then(imagen=>{if(activo){logo=imagen;pintar();}});
  if(seMueve){
   const fotograma=(ahora:number)=>{
    avance=Math.max(0,Math.min(1,(ahora-inicio)/DURACION_DADO));
    pintar();
    if(avance<1)cuadro=requestAnimationFrame(fotograma);
   };
   cuadro=requestAnimationFrame(fotograma);
  }else pintar();
  return()=>{activo=false;cancelAnimationFrame(cuadro);};
 },[caras,valor,girando,animar,indice,estilo]);

 const resultado=valor!==undefined&&!girando;
 const clases=`dado-3d dado-${tamano}${resultado&&valor===caras?' dado-maximo':resultado&&valor===1?' dado-minimo':''}`;
 return <div className={clases} data-estilo-dado={estilo} data-forma-dado={forma}
  role="img" aria-label={`Dado de ${caras} caras${resultado?`: ${valor}`:girando?', girando':''}`}>
  <canvas ref={canvas} className="dado-cuerpo" aria-hidden="true">{resultado?valor:caras}</canvas>
  {tamano!=='mini'&&<span className="dado-tipo" aria-hidden="true">d{caras}</span>}
 </div>;
}

export default memo(Dado3D);
