import type { Producto } from './tipos.ts';

type Fila = [id: number, nombre: string, categoria: string, precio: number, tallas: Record<string, number>, descripcion: string];

// El catálogo de Brújula: los nombres y los precios son los de toda la empresa. Los números son las unidades que quedan de cada talla.
const FILAS: Fila[] = [
  [101, 'Botas Aneto', 'Calzado', 12990, { 36: 0, 37: 6, 38: 12, 39: 12, 40: 16, 41: 0, 42: 3, 43: 15, 44: 15, 45: 13, 46: 9 }, 'Botas de senderismo para primavera, verano y otoño, con mochila ligera. Sujetan bien el tobillo y no pesan. Elige medio número más que en tu calzado de calle.'],
  [102, 'Botas Teide', 'Calzado', 16450, { 36: 14, 37: 13, 38: 11, 39: 14, 40: 10, 41: 3, 42: 0, 43: 15, 44: 0, 45: 0, 46: 5 }, 'Botas de alta montaña para mochila pesada y terreno roto. Suela rígida que admite crampones semiautomáticos. Elige medio número más que en tu calzado de calle.'],
  [103, 'Zapatillas Cares', 'Calzado', 8995, { 36: 0, 37: 10, 38: 0, 39: 17, 40: 11, 41: 17, 42: 6, 43: 2, 44: 8, 45: 4, 46: 7 }, 'Zapatillas ligeras para caminos y rutas cortas. Transpiran bien en verano. No son impermeables.'],
  [104, 'Zapatillas Ordesa', 'Calzado', 10900, { 36: 7, 37: 8, 38: 12, 39: 16, 40: 0, 41: 6, 42: 0, 43: 13, 44: 13, 45: 5, 46: 5 }, 'Zapatillas para rutas de un día, con membrana impermeable y suela con buen agarre sobre roca mojada.'],
  [105, 'Sandalias Nerín', 'Calzado', 5490, { 36: 10, 37: 0, 38: 16, 39: 18, 40: 18, 41: 14, 42: 5, 43: 0, 44: 18, 45: 7, 46: 7 }, 'Sandalias de marcha con tres cierres regulables. Para el camino al río y para descansar en el refugio.'],
  [106, 'Botas de nieve Aísa', 'Calzado', 11900, { 36: 10, 37: 9, 38: 0, 39: 8, 40: 14, 41: 13, 42: 11, 43: 0, 44: 9, 45: 12, 46: 15 }, 'Botas forradas para pasear por la nieve y caminar con raquetas. Abrigan hasta 15 grados bajo cero. No sirven para crampones.'],
  [107, 'Chaqueta Posets', 'Ropa', 17900, { XS: 11, S: 8, M: 12, L: 4, XL: 9 }, 'Chaqueta impermeable de tres capas, con costuras selladas y capucha que cabe sobre el casco. Se pliega en su propio bolsillo.'],
  [108, 'Chaqueta de plumas Vallibierna', 'Ropa', 21900, { XS: 14, S: 11, M: 12, L: 12, XL: 0 }, 'Chaqueta de pluma para paradas y noches frías. Abriga mucho, pesa 390 gramos y se guarda en una bolsa pequeña.'],
  [109, 'Forro polar Gredos', 'Ropa', 4995, { XS: 14, S: 3, M: 0, L: 0, XL: 18 }, 'Forro polar de grosor medio, para llevar bajo la chaqueta. Seca rápido y no se deforma con los lavados.'],
  [110, 'Pantalón Urbión', 'Ropa', 7490, { XS: 12, S: 17, M: 0, L: 18, XL: 15 }, 'Pantalón de montaña elástico, con rodillas reforzadas y dos bolsillos con cremallera.'],
  [111, 'Camiseta térmica Neila', 'Ropa', 3495, { XS: 9, S: 11, M: 0, L: 11, XL: 3 }, 'Camiseta interior de manga larga con lana merina. Mantiene el calor aunque sudes y no coge olor.'],
  [112, 'Camiseta técnica Moncayo', 'Ropa', 2750, { XS: 0, S: 16, M: 18, L: 10, XL: 17 }, 'Camiseta de manga corta que seca en minutos. Costuras planas para llevar mochila sin rozaduras.'],
  [113, 'Guantes Cebollera', 'Ropa', 2490, { XS: 11, S: 18, M: 13, L: 4, XL: 13 }, 'Guantes finos con palma antideslizante. Puedes usar el móvil sin quitártelos.'],
  [114, 'Gorro Abantos', 'Ropa', 1795, { Única: 8 }, 'Gorro de punto con forro polar por dentro. Cubre bien las orejas y cabe bajo el casco.'],
  [115, 'Calcetines Siete Picos', 'Ropa', 1295, { XS: 17, S: 5, M: 13, L: 16, XL: 12 }, 'Calcetines de marcha con refuerzo en el talón y la puntera. Van precintados por higiene.'],
  [116, 'Mochila Peñalara 20 L', 'Mochilas', 5990, { Única: 18 }, 'Mochila de 20 litros para salidas de un día. Espalda ventilada y bolsillo para la bolsa de agua.'],
  [117, 'Mochila Peñalara 35 L', 'Mochilas', 8490, { Única: 11 }, 'Mochila de 35 litros para un fin de semana. Cinturón acolchado y acceso lateral.'],
  [118, 'Mochila Almanzor 60 L', 'Mochilas', 13900, { Única: 8 }, 'Mochila de 60 litros para travesías de varios días. La espalda se ajusta a tu altura.'],
  [119, 'Riñonera Pedriza', 'Mochilas', 2250, { Única: 9 }, 'Riñonera con dos bolsillos y sitio para una botella pequeña.'],
  [120, 'Funda impermeable', 'Mochilas', 1490, { Única: 2 }, 'Funda para proteger la mochila de la lluvia. Se ajusta con una goma y sirve para mochilas de 20 a 40 litros.'],
  [121, 'Tienda Cabrales 2P', 'Acampada', 18900, { Única: 5 }, 'Tienda de campaña para dos personas. Pesa 1,9 kilos y se monta en cinco minutos.'],
  [122, 'Tienda Cabrales 4P', 'Acampada', 28900, { Única: 4 }, 'Tienda de campaña para cuatro personas, con un avance para dejar las mochilas y las botas.'],
  [123, 'Saco Monte Perdido', 'Acampada', 11400, { Única: 0 }, 'Saco de dormir de tres estaciones. Se está cómodo hasta los 2 grados.'],
  [124, 'Esterilla Bujaruelo', 'Acampada', 3995, { Única: 0 }, 'Esterilla hinchable de 5 centímetros. Aísla del suelo y se hincha en doce soplidos.'],
  [125, 'Hornillo Goriz', 'Acampada', 4490, { Única: 0 }, 'Hornillo de gas plegable. Hierve medio litro de agua en tres minutos. El cartucho no va incluido.'],
  [126, 'Juego de cocina Tobacor', 'Acampada', 3650, { Única: 16 }, 'Dos cazos, una sartén y dos cuencos de aluminio que se guardan uno dentro de otro.'],
  [127, 'Frontal Alba', 'Electrónica', 4290, { Única: 15 }, 'Linterna frontal de 350 lúmenes con luz roja para no deslumbrar en el refugio. Se carga por USB.'],
  [128, 'Reloj GPS Norte', 'Electrónica', 24900, { Única: 10 }, 'Reloj con GPS, altímetro y mapa. La batería dura 30 horas con el GPS encendido.'],
  [129, 'Batería solar Ruta', 'Electrónica', 6900, { Única: 12 }, 'Batería de 10.000 mAh con panel solar plegable. Carga dos móviles a la vez.'],
  [130, 'Radiobaliza Alud', 'Electrónica', 29900, { Única: 11 }, 'Radiobaliza para localizar a personas atrapadas por un alud. Tres antenas y 50 metros de alcance.'],
  [131, 'Bastones Veleta', 'Accesorios', 4650, { Única: 7 }, 'Par de bastones plegables con empuñadura de corcho. Se ajustan de 100 a 130 centímetros.'],
  [132, 'Cantimplora Cinca', 'Accesorios', 1890, { Única: 2 }, 'Cantimplora de aluminio de 1 litro, con tapón de rosca y mosquetón.'],
  [133, 'Cantimplora térmica Ésera', 'Accesorios', 2990, { Única: 4 }, 'Cantimplora de acero de 750 mililitros. Mantiene el agua fría un día y el café caliente doce horas.'],
  [134, 'Botiquín Refugio', 'Accesorios', 2590, { Única: 18 }, 'Botiquín de montaña con vendas, apósitos, tijeras y manta térmica. Cabe en el bolsillo de la mochila.'],
  [135, 'Mapa plegable Pirineos', 'Accesorios', 1350, { Única: 11 }, 'Mapa de los Pirineos a escala 1:50.000, en papel resistente al agua.'],
  [136, 'Crema solar Collado', 'Accesorios', 1590, { Única: 10 }, 'Crema solar con factor 50 para la cara y las manos. Va precintada por higiene.'],
];

const PRECINTADOS = new Set(['Calcetines Siete Picos', 'Camiseta térmica Neila', 'Crema solar Collado']);

export const catalogoInicial = (): Producto[] =>
  FILAS.map(([id, nombre, categoria, precio, tallas, descripcion]) => ({
    id,
    nombre,
    categoria,
    descripcion,
    precio,
    precintado: PRECINTADOS.has(nombre),
    tallas: Object.entries(tallas).map(([talla, unidades]) => ({ talla, unidades })),
  }));
