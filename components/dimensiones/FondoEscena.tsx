'use client';
import { useEffect, useRef } from 'react';
import type { MapaCombate } from '../../lib/combate';
import { dibujarEscenaV4 } from '../../lib/mapas-pintura';
import { esInteriorArquitectura } from '../../lib/mapas-arquitectura';

/** Vista previa pintada de un escenario v4 (miniatura o grande). */
export function FondoEscena({ mapa, grande = false }: { mapa: MapaCombate; grande?: boolean }) {
    const ref = useRef<HTMLCanvasElement>(null), tam = grande ? 32 : 12;
    useEffect(() => {
        const ctx = ref.current?.getContext('2d');
        if (!ctx) return;
        ctx.fillStyle = '#111'; ctx.fillRect(0, 0, mapa.columnas * tam, mapa.filas * tam);
        const escena = mapa.procedural?.escena;
        if (escena) dibujarEscenaV4(ctx, mapa, tam, !esInteriorArquitectura(escena.bioma));
    }, [mapa, tam]);
    return <canvas ref={ref} width={mapa.columnas * tam} height={mapa.filas * tam} aria-hidden="true" style={{ width: grande ? '100%' : '100%', maxWidth: grande ? mapa.columnas * 32 : undefined, height: 'auto', borderRadius: 8 }} />;
}
