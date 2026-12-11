export interface Product {
  id_producto?: number;
  nombre: string;
  descripcion: string;
  precio: number;
  stock: number;
  stock_minimo?: number; // 👈 NUEVO CAMPO OPCIONAL
  categoriaId: number;
  marcaId: number;
  paisOrigenId: number;
  categoriaNombre?: string;
  marcaNombre?: string;
  paisOrigenNombre?: string;
  imagen?: string;
  // ✅ NUEVO: Campo activo
  activo?: boolean; // true = activo, false = inactivo
  tiene_receta?: boolean; // ✅ NUEVO CAMPO
}

export interface Country {
  id: number;
  nombre: string;
}

export interface Category {
  id_categoria: number;
  nombre: string;
}

export interface Brand {
  id_marca: number;
  nombre: string;
}

export interface Supplier {
  id_proveedor: number;
  nombre: string;
}
