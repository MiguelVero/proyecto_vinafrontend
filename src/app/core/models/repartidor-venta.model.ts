// src/app/core/models/repartidor-venta.model.ts
export interface RepartidorVenta {
  id_venta: number;
  id_cliente: number;
  fecha: string;
  hora: string;
  total: number;
  id_estado_venta: number;
  estado: string;
  nombre_completo: string;
  telefono: string;
  direccion: string;
  coordenadas?: string;
  razon_social?: string;
  id_metodo_pago: number;
  metodo_pago: string;
  tipo_comprobante_solicitado?: string;
  notas?: string;
  fecha_creacion: string;
  fecha_inicio_ruta?: string;
  fecha_fin_ruta?: string;
  ubicacion_inicio_ruta?: string;
  tracking_activo?: boolean;
  
  // ✅ AGREGAR ESTAS PROPIEDADES
  vendedor?: string;      // <-- NUEVA
  repartidor?: string;    // <-- NUEVA
  
  detalles?: VentaDetalle[];
}

export interface VentaDetalle {
  id_producto: number;
  cantidad: number;
  precio_unitario: number;
  producto_nombre: string;
  subtotal: number;
}