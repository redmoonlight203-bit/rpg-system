import {dot, geometriaDado, type Vector} from './geometria-dados';
import type {EstiloDado} from './estilos-dados';

const ACABADOS = {
 kuroi: {luz:'#785760',base:'#2d2635',sombra:'#13101a',borde:'#ed6c82',trama:'#c32d5c',tinta:'#fff4ef',contorno:'#181320'},
 marfil: {luz:'#fde7bb',base:'#b99a71',sombra:'#765234',borde:'#f8dbae',trama:'#79552b',tinta:'#382615',contorno:'#f1dcb8'},
 brasa: {luz:'#c86c36',base:'#682c25',sombra:'#2b161d',borde:'#ffbc69',trama:'#ff8d46',tinta:'#fff1ca',contorno:'#4c1d15'},
 abisal: {luz:'#598ab4',base:'#273f60',sombra:'#131930',borde:'#a2dded',trama:'#87c7ed',tinta:'#effaff',contorno:'#102035'},
};
type Modelo = ReturnType<typeof geometriaDado>;
const CAMARA = 310;
const FOCO: Vector = [-.42,-.48,.77];

export function dibujarDado(ctx: CanvasRenderingContext2D, modelo: Modelo, estilo: EstiloDado, valor: number|undefined, girando: boolean, avance: number, logo?: HTMLImageElement) {
 const {frente,caras,compacta}=modelo, piel=ACABADOS[estilo];
 const impulso=(1-avance)**2;
 const alpha=-.21+impulso*6.9, beta=.31+impulso*8.15, gamma=-.11+impulso*1.4;
 const [cx,sx]=[Math.cos(alpha),Math.sin(alpha)], [cy,sy]=[Math.cos(beta),Math.sin(beta)], [cz,sz]=[Math.cos(gamma),Math.sin(gamma)];
 const orientar=(p:Vector):Vector=>{
  const vx=dot(p,frente.ejeX), vy=dot(p,frente.ejeY), vz=dot(p,frente.normal);
  const y=vy*cx-vz*sx, z=vy*sx+vz*cx, x=vx*cy+z*sy;
  return [x*cz-y*sz,x*sz+y*cz,-vx*sy+z*cy];
 };
 const salta=avance===1?0:-12*impulso-5*Math.abs(Math.sin(Math.PI*4*avance))*impulso;
 const proyectar=([x,y,z]:Vector)=>{
  const escala=CAMARA/(CAMARA-z);
  return {x:50+x*escala,y:49+y*escala+salta};
 };
 const proyectadas=caras.map(c=>({c,normal:orientar(c.normal),centro:orientar(c.centro)}))
  .filter(({normal,centro})=>dot(normal,[-centro[0],-centro[1],CAMARA-centro[2]])>0)
  .sort((a,b)=>a.centro[2]-b.centro[2]);
 const sombra=ctx.createRadialGradient(52,86,1,52,86,32);
 sombra.addColorStop(0,'#0009');sombra.addColorStop(1,'#0000');
 ctx.clearRect(0,0,100,100);
 ctx.save();ctx.translate(0,64);ctx.scale(1,.26);ctx.translate(0,-64);
 ctx.fillStyle=sombra;ctx.fillRect(14,54,76,64);ctx.restore();

 for(const {c,normal,centro} of proyectadas){
  const vertices=c.puntos.map(p=>proyectar(orientar(p)));
  const trazar=()=>{
   ctx.beginPath();
   vertices.forEach(({x,y},i)=>{if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);});
   ctx.closePath();
  };
  const medio=proyectar(centro), directa=c.id===frente.id;
  const visible=compacta?directa:directa||avance<1;
  const borde=ctx.createLinearGradient(medio.x-21,medio.y-22,medio.x+20,medio.y+21);
  borde.addColorStop(0,piel.luz);borde.addColorStop(.52,piel.borde);borde.addColorStop(1,piel.sombra);
  trazar();ctx.fillStyle=borde;ctx.fill();
  ctx.save();
  // El interior ligeramente hundido deja una arista pulida en el perímetro.
  ctx.translate(medio.x,medio.y);ctx.scale(.94,.94);ctx.translate(-medio.x,-medio.y);
  trazar();ctx.clip();
  const fondo=ctx.createLinearGradient(medio.x-17,medio.y-19,medio.x+20,medio.y+22);
  fondo.addColorStop(0,piel.luz);fondo.addColorStop(.45,piel.base);fondo.addColorStop(1,piel.sombra);
  ctx.fillStyle=fondo;ctx.fillRect(0,0,100,100);
  ctx.fillStyle=`rgba(7,5,15,${.29*(1-Math.max(0,dot(normal,FOCO)))})`;
  ctx.fillRect(0,0,100,100);
  ctx.globalAlpha=estilo==='brasa'?.27:.15;ctx.strokeStyle=piel.trama;ctx.lineWidth=.9;
  for(let i=-2;i<=2;i++){
   const paso=i*8+(c.id%3)*2;
   ctx.beginPath();ctx.moveTo(medio.x-24,medio.y-21+paso);
   ctx.quadraticCurveTo(medio.x+3,medio.y+4+paso,medio.x+24,medio.y+10+paso);
   ctx.stroke();
  }
  ctx.globalAlpha=1;

  const referencia=(v:Vector)=>proyectar(orientar([c.centro[0]+v[0],c.centro[1]+v[1],c.centro[2]+v[2]]));
  const x=referencia(c.ejeX), y=referencia(c.ejeY);
  ctx.transform(x.x-medio.x,x.y-medio.y,y.x-medio.x,y.y-medio.y,medio.x,medio.y);
  if(estilo==='kuroi'&&directa&&logo){
   const alto=logo.naturalHeight, ancho=logo.naturalWidth;
   const tam=compacta?50:38;
   ctx.drawImage(logo,ancho*.306,alto*.005,ancho*.367,alto*.355,-tam/2,-tam*.95,tam,tam);
  }
  const cifra=directa?(girando?'?':valor):visible?c.id:undefined;
  if(cifra!==undefined){
   const texto=String(cifra), marca=estilo==='kuroi'&&directa;
   ctx.font=`700 ${texto.length>=3?20:directa?(marca?26:28):19}px Georgia,serif`;
   ctx.textAlign='center';ctx.textBaseline='middle';
   ctx.strokeStyle=piel.contorno;ctx.fillStyle=piel.tinta;ctx.lineWidth=directa?2.6:1.1;
   ctx.lineJoin='round';ctx.strokeText(texto,0,marca?8:2);
   ctx.fillText(texto,0,marca?8:2);
  }
  ctx.restore();
 }
}
