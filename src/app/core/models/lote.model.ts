// src/app/core/models/lote.model.ts
// src/app/core/models/lote.model.ts
export interface Lote {
  id_lote: number;
  id_producto: number;
  numero_lote: string;
  fecha_caducidad: string;
  cantidad_inicial: number;
  cantidad_actual: number;
  fecha_creacion: string;
  // ✅ CAMBIO AQUÍ: Aceptar booleano o número
  activo: boolean | number; 

  producto?: {
    nombre: string;
    descripcion?: string;
    precio?: number;
    marca?: string;
    categoria?: string;
    activo?: boolean | number; 
  };
}

export interface LoteCreate {
  id_producto: number;
  numero_lote: string;
  fecha_caducidad: string; // Siempre string para el backend
  cantidad_inicial: number;
}

export interface LoteUpdate {
  numero_lote?: string;
  fecha_caducidad?: string; // Siempre string para el backend
  cantidad_actual?: number;
  activo?: boolean;
}
