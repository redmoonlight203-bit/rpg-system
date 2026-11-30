'use client';

import {useRef, useState, type PointerEvent} from 'react';
import {RotateCcw} from 'lucide-react';
import FotoEncuadrada from '../../FotoEncuadrada';
import IconoYugen from '../../IconoYugen';
import {MAX_HUELLA, normalizarHuella, type Huella} from '../../../lib/huellas-combate';

const CASILLAS = Array.from({length: MAX_HUELLA ** 2}, (_, i) => ({
  ancho: i % MAX_HUELLA + 1, alto: Math.floor(i / MAX_HUELLA) + 1,
}));
const misma = (a: Huella, b: Huella) => a.ancho === b.ancho && a.alto === b.alto;

export default function TableroTamano({valor, heredada, imagen, onChange}: {
  valor?: Huella;
  heredada?: Huella;
  imagen?: string;
  onChange: (huella?: Huella) => void;
}) {
  const actual = normalizarHuella(valor || heredada);
  const [borrador, setBorrador] = useState<Huella | null>(null);
  const tablero = useRef<HTMLDivElement>(null);
  const arrastre = useRef<number | null>(null);
  const previa = borrador || actual;

  function casilla(e: PointerEvent<HTMLDivElement>): Huella {
    const r = e.currentTarget.getBoundingClientRect();
    return normalizarHuella({
      ancho: Math.max(1, Math.min(MAX_HUELLA, Math.floor((e.clientX - r.left) / r.width * MAX_HUELLA) + 1)),
      alto: Math.max(1, Math.min(MAX_HUELLA, Math.floor((e.clientY - r.top) / r.height * MAX_HUELLA) + 1)),
    });
  }

  return <div className="yq-editor yq-tamano-editor">
    <div className="yq-tamano-lectura"><IconoYugen id="escudo" size={24}/>
      <output aria-live={borrador ? 'off' : 'polite'}>{previa.ancho} × {previa.alto}</output>
      <span>{previa.ancho * previa.alto} casillas · {valor || borrador ? 'Tamaño propio' : heredada ? 'Tamaño de la especie' : 'Tamaño normal'}</span>
    </div>
    <p className="yq-nota">Marca la esquina hasta la que se extiende la ficha.</p>
    <div className="yq-tamano-tablero" aria-label="Tablero de tamaño" role="group" ref={tablero}
      onPointerDown={e=>{
        if(e.button!==0||arrastre.current!==null)return;
        e.stopPropagation();
        e.currentTarget.setPointerCapture(e.pointerId);
        arrastre.current=e.pointerId;
        setBorrador(casilla(e));
      }}
      onPointerMove={e=>{if(arrastre.current===e.pointerId)setBorrador(casilla(e));}}
      onPointerUp={e=>{
        if(arrastre.current!==e.pointerId)return;
        arrastre.current=null;
        const huella=casilla(e);
        setBorrador(null);
        if(!valor||!misma(valor,huella))onChange(huella);
      }}
      onLostPointerCapture={()=>{arrastre.current=null;setBorrador(null);}}>
      {CASILLAS.map((h,i)=><button type="button" key={i} data-casilla={i}
        style={{gridColumn:h.ancho,gridRow:h.alto}}
        aria-label={`${h.ancho} de ancho por ${h.alto} de alto`} aria-pressed={misma(actual,h)} tabIndex={misma(actual,h)?0:-1}
        data-ocupa={h.ancho<=previa.ancho&&h.alto<=previa.alto||undefined}
        onClick={e=>{if(e.detail===0)onChange(h);}}
        onKeyDown={e=>{
          const movimientos:Record<string,number>={ArrowLeft:-1,ArrowRight:1,ArrowUp:-MAX_HUELLA,ArrowDown:MAX_HUELLA};
          const paso=movimientos[e.key];
          if(paso===undefined)return;
          e.preventDefault();
          const vecino=CASILLAS[i+paso];
          if(vecino&&(!(Math.abs(paso)===1)||vecino.alto===h.alto)){
            tablero.current?.querySelector<HTMLElement>(`[data-casilla="${i+paso}"]`)?.focus();
          }
        }}>
        {h.ancho===previa.ancho&&h.alto===previa.alto&&<span aria-hidden="true">◆</span>}
      </button>)}
      <div className="yq-tamano-retrato" aria-hidden="true" style={{gridArea:`1 / 1 / span ${previa.alto} / span ${previa.ancho}`}}>
        <FotoEncuadrada src={imagen} enfoque="cara" fallback={<IconoYugen id="bestia" size={34}/>}/>
      </div>
    </div>
    {valor&&<button className="yq-boton" type="button" onClick={()=>onChange(undefined)}>
      <RotateCcw size={14}/> {heredada?'Heredar tamaño de la especie':'Volver a 1 × 1'}
    </button>}
  </div>;
}
