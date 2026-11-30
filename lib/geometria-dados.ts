export type Vector = [number, number, number];
type Cara = {normal: Vector; ejeX: Vector; ejeY: Vector; centro: Vector; puntos: Vector[]};

const TOLERANCIA = 1e-6;
const sumar = (a: Vector, b: Vector): Vector => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const restar = (a: Vector, b: Vector): Vector => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const escalar = (v: Vector, n: number): Vector => [v[0] * n, v[1] * n, v[2] * n];
export const dot = (a: Vector, b: Vector) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cruz = (a: Vector, b: Vector): Vector => [
 a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0],
];
const modulo = (v: Vector) => Math.hypot(...v);
const unitario = (v: Vector) => escalar(v, 1 / modulo(v));
const centro = (vs: Vector[]) => escalar(vs.reduce(sumar, [0, 0, 0]), 1 / vs.length);

// Cada plano de apoyo forma una cara. Los puntos coplanares se quedan en el mismo polígono.
function carasConvexas(vertices: Vector[]): Cara[] {
 const caras = new Map<string, Cara>();
 for (let a = 0; a < vertices.length - 2; a++) {
  for (let b = a + 1; b < vertices.length - 1; b++) {
   for (let c = b + 1; c < vertices.length; c++) {
    const producto = cruz(restar(vertices[b], vertices[a]), restar(vertices[c], vertices[a]));
    if (modulo(producto) < TOLERANCIA) continue;
    let normal = unitario(producto);
    const distancias = vertices.map(v => dot(normal, restar(v, vertices[a])));
    const positivo = distancias.some(d => d > TOLERANCIA);
    if (positivo && distancias.some(d => d < -TOLERANCIA)) continue;
    const indices = distancias.flatMap((d, i) => Math.abs(d) < TOLERANCIA ? [i] : []);
    const clave = indices.join(',');
    if (caras.has(clave)) continue;
    if (positivo) normal = escalar(normal, -1);
    const puntos = indices.map(i => vertices[i]);
    const medio = centro(puntos);
    const arriba: Vector = Math.abs(normal[1]) > .98 ? [0, 0, -1] : [0, 1, 0];
    const ejeY:Vector = puntos.length === 3 ? unitario(restar(medio, puntos[0])) : cruz(normal, unitario(cruz(arriba, normal)));
    const ejeX = cruz(ejeY, normal);
    const angulo = (v: Vector) => Math.atan2(dot(restar(v, medio), ejeY), dot(restar(v, medio), ejeX));
    puntos.sort((primero, segundo) => angulo(primero) - angulo(segundo));
    caras.set(clave, {normal, ejeX, ejeY, centro: medio, puntos});
   }
  }
 }
 return [...caras.values()];
}

const dual = (vertices: Vector[]) => carasConvexas(vertices).map(({normal, centro}) => escalar(normal, 1 / dot(normal, centro)));
const corona = (n: number, y: number, giro = 0): Vector[] => Array.from({length: n}, (_, i) => {
 const angulo = i * 2 * Math.PI / n + giro;
 return [Math.sin(angulo), y, Math.cos(angulo)];
});
const prisma = (n: number, h: number) => [...corona(n, -h), ...corona(n, h)];
const oro = (1 + Math.sqrt(5)) / 2;
const tetraedro: Vector[] = [[1,1,1],[-1,-1,1],[-1,1,-1],[1,-1,-1]];
const cubo: Vector[] = [-1,1].flatMap(x => [-1,1].flatMap(y => [-1,1].map((z): Vector => [x,y,z])));
const octaedro: Vector[] = [[0,1,0],[0,-1,0],[1,0,0],[-1,0,0],[0,0,1],[0,0,-1]];
const icosaedro: Vector[] = [
 [0,-1,-oro],[0,-1,oro],[0,1,-oro],[0,1,oro],
 [-1,-oro,0],[-1,oro,0],[1,-oro,0],[1,oro,0],
 [-oro,0,-1],[oro,0,-1],[-oro,0,1],[oro,0,1],
];

// El dual de un antiprisma pentagonal tiene diez caras en forma de cometa.
const altoAntiprisma = Math.sqrt(4 * Math.sin(Math.PI / 5) ** 2 - 4 * Math.sin(Math.PI / 10) ** 2) / 2;
const trapezoedro = dual([...corona(5, -altoAntiprisma), ...corona(5, altoAntiprisma, Math.PI / 5)]);

function modelo(vertices: Vector[], numerarTapas = false) {
 const radio = Math.max(...vertices.map(modulo));
 const caras = carasConvexas(vertices.map(v => escalar(v, 42 / radio)));
 if(numerarTapas)caras.sort((a,b) => Math.abs(b.normal[1]) - Math.abs(a.normal[1]));
 return caras.map((cara,i) => ({...cara,id:i+1}));
}

const solidos = {
 moneda: modelo(prisma(14, .105), true),
 tetraedro: modelo(tetraedro),
 cubo: modelo(cubo),
 octaedro: modelo(octaedro),
 trapezoedro: modelo(trapezoedro),
 dodecaedro: modelo(dual(icosaedro)),
 icosaedro: modelo(icosaedro),
 ficha: modelo(prisma(8, .29), true),
};
const porCaras: Record<number, keyof typeof solidos> = {
 2: 'moneda', 4: 'tetraedro', 6: 'cubo', 8: 'octaedro',
 10: 'trapezoedro', 12: 'dodecaedro', 20: 'icosaedro',
};

export function geometriaDado(numeroCaras: number, valor = numeroCaras) {
 const forma = porCaras[numeroCaras] || 'ficha';
 const caras = solidos[forma];
 const elegida = porCaras[numeroCaras] && Number.isInteger(valor) && valor >= 1 && valor <= numeroCaras ? valor - 1 : 0;
 return {forma, caras, frente: caras[elegida], compacta: forma === 'ficha' || forma === 'moneda'};
}
