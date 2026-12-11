// producto-list.component.ts - VERSIÓN COMPLETA CORREGIDA
import { Component, OnInit, ViewChild, inject, ElementRef } from '@angular/core';
import { forkJoin } from 'rxjs';
import { MatSelectModule } from '@angular/material/select';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule } from '@angular/forms';
import { MatTableModule, MatTableDataSource } from '@angular/material/table';
import { MatPaginatorModule, MatPaginator } from '@angular/material/paginator';
import { MatSortModule, MatSort } from '@angular/material/sort';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatDialogModule, MatDialog } from '@angular/material/dialog';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { Product } from '../../../core/models/producto.model';
import { ProductService } from '../../../core/services/producto.service';
import { LoteService } from '../../../core/services/lote.service';
import { Lote } from '../../../core/models/lote.model';
import { ProductoFormComponent } from '../../../components/producto-form/producto-form.component';
import { ConfirmDialogComponent } from '../../../components/confirm-dialog/confirm-dialog.component';
import { AuthService } from '../../../core/services/auth.service';
import Swal from 'sweetalert2';
@Component({
  selector: 'app-producto-list',
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatTableModule,
    MatPaginatorModule,
    MatSortModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    MatDialogModule,
    MatProgressSpinnerModule,
    MatTooltipModule,
    MatSnackBarModule,
    MatSelectModule
  ],
  templateUrl: './producto-list.component.html',
  styleUrls: ['./producto-list.component.css'],
})
export class ProductoListComponent implements OnInit {
  pageSize = 10;
  displayedColumns: string[] = [
    'nombre',
    'descripcion',
    'precio',
    'stock',
    'stockMinimo',
    'categoria',
    'marca',
    'paisOrigen',
    'acciones'
  ];
 filtroEstado: 'todos' | 'activos' | 'inactivos' = 'todos'; // ✅ NUEVO




  dataSource: MatTableDataSource<any>;
  isLoading = true;
  isVendedor = false;
  lotesCache: Lote[] = [];

  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;
  @ViewChild('tableWrapper') tableWrapper!: ElementRef;

    // ✅ CAMBIAR DE private a public
  public authService = inject(AuthService); // o simplemente authService sin private

  constructor(
    private productService: ProductService,
    private loteService: LoteService,
    public dialog: MatDialog,
    private snackBar: MatSnackBar
  ) {
    this.dataSource = new MatTableDataSource<any>();
  }

ngOnInit(): void {
    const currentUser = this.authService.getCurrentUser();
    this.isVendedor = currentUser?.id_rol === 2;
    
    if (this.isVendedor) {
      this.displayedColumns = this.displayedColumns.filter(col => col !== 'acciones');
    }

    this.loadProductsWithDetails();

   // ✅ NUEVO: Configurar el filterPredicate para activos/inactivos
    this.dataSource.filterPredicate = (data: any, filter: string) => {
      if (!filter || filter === 'todos') return true;
      if (filter === 'activos') return data.activo === true;
      if (filter === 'inactivos') return data.activo === false;
      return true;
    };
  }

 // ✅ NUEVO: Método para cambiar el filtro
  filtrarPorEstado(estado: 'todos' | 'activos' | 'inactivos'): void {
    this.filtroEstado = estado;
    this.dataSource.filter = estado === 'todos' ? '' : estado;
  }


  ngAfterViewInit(): void {
    this.dataSource.paginator = this.paginator;
    this.dataSource.sort = this.sort;
  }

 // ✅ NUEVO: Método para sincronizar stocks inconsistentes
  sincronizarStocks(): void {
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: '450px',
      data: {
        title: '🛠️ Reparar Stock',
        message: `
          <p>Se detectaron productos con stock inconsistente (el stock total no coincide con la suma de sus lotes activos).</p>
          <p>¿Deseas sincronizar el stock de <strong>todos los productos</strong> basándose en sus lotes activos?</p>
          <p style="color: #f57c00; font-size: 0.9rem;">
            ⚠️ Esto creará un movimiento de ajuste por cada corrección.
          </p>
        `,
        confirmText: 'Sí, Sincronizar',
        cancelText: 'Cancelar',
        confirmColor: 'primary',
        icon: 'build',
        showIcon: true
      }
    });

    dialogRef.afterClosed().subscribe(result => {
      if (result) {
        this.isLoading = true;
        // Obtenemos todos los productos para ver cuáles están inconsistentes
        const productosInconsistentes = this.dataSource.data.filter((p: any) => p.stockInconsistente);
        
        if (productosInconsistentes.length === 0) {
          this.showSuccessMessage('No hay productos inconsistentes para reparar.');
          this.isLoading = false;
          return;
        }

        // Creamos un array de peticiones HTTP para corregir cada producto
        const peticiones = productosInconsistentes.map((p: any) => 
          this.productService.corregirStockProducto(p.id_producto) // Asegúrate de tener este método en tu servicio
        );

        forkJoin(peticiones).subscribe({
          next: (results) => {
            console.log('✅ Stocks corregidos:', results);
            this.showSuccessMessage(`Se repararon ${results.length} productos correctamente.`);
            this.loadProductsWithDetails(); // Recargar la tabla
          },
          error: (err) => {
            console.error('❌ Error sincronizando stocks:', err);
            this.showErrorMessage('Error al sincronizar algunos stocks.');
            this.isLoading = false;
          }
        });
      }
    });
  }
  // ============================================
  // 🔧 NORMALIZAR FECHA A FORMATO YYYY-MM-DD
  // ============================================
  private normalizarFecha(fecha: string): string {
    if (!fecha) return '';
    
    if (/^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
      return fecha;
    }
    
    if (fecha.includes('T')) {
      return fecha.split('T')[0];
    }
    
    if (fecha.includes('/')) {
      const partes = fecha.split('/');
      if (partes.length === 3) {
        const dia = partes[0].padStart(2, '0');
        const mes = partes[1].padStart(2, '0');
        const anio = partes[2];
        const anioCompleto = anio.length === 2 ? `20${anio}` : anio;
        return `${anioCompleto}-${mes}-${dia}`;
      }
    }
    
    if (fecha.includes('-')) {
      const partes = fecha.split('-');
      if (partes.length === 3 && partes[2].length === 4) {
        const dia = partes[0].padStart(2, '0');
        const mes = partes[1].padStart(2, '0');
        const anio = partes[2];
        return `${anio}-${mes}-${dia}`;
      }
    }
    
    try {
      const date = new Date(fecha);
      if (!isNaN(date.getTime())) {
        return date.toISOString().split('T')[0];
      }
    } catch (e) {
      console.warn('Error normalizando fecha:', fecha, e);
    }
    
    return fecha;
  }

  // ============================================
  // 🔍 VERIFICAR CONSISTENCIA DE STOCK
  // ============================================
// src/app/features/pages/producto-list/producto-list.component.ts

// src/app/features/pages/producto-list/producto-list.component.ts

private verificarConsistenciaStock(producto: any, lotes: Lote[]): boolean {
  if (producto.nombre.toLowerCase().includes('recarga') || producto.id_producto === 5) {
    return false;
  }
  
  const lotesProducto = lotes.filter(l => l.id_producto === producto.id_producto);
  
  if (lotesProducto.length === 0) {
    return producto.stock !== 0;
  }
  
  const hoy = new Date();
  const hoyStr = hoy.toLocaleDateString('en-CA', { timeZone: 'America/Lima' });
  
  let stockLotesValidos = 0;
  
  lotesProducto.forEach(l => {
    // ✅ SOLUCIÓN: Castear a 'any' para comparar con 1 sin errores de tipos
    const estaActivo = l.activo === true || (l.activo as any) === 1;
    const fechaStr = this.normalizarFecha(l.fecha_caducidad);
    const noEstaCaducado = fechaStr >= hoyStr;
    
    if (estaActivo && noEstaCaducado) {
      stockLotesValidos += l.cantidad_actual;
    }
  });
  
  const esInconsistente = producto.stock !== stockLotesValidos;
  
  if (esInconsistente) {
    console.log(`⚠️ Producto "${producto.nombre}" - INCONSISTENTE:`, {
      stockProducto: producto.stock,
      stockLotesValidos: stockLotesValidos,
      hoy: hoyStr,
      diferencia: producto.stock - stockLotesValidos
    });
  }
  
  return esInconsistente;
}

  // ============================================
  // 📥 CARGAR PRODUCTOS CON DETALLES
  // ============================================
  loadProductsWithDetails(): void {
    this.isLoading = true;

    if (this.isVendedor) {
      this.productService.getProductsForSales().subscribe({
        next: (products) => {
          const productosFiltrados = products.filter(p => p.id_producto !== 5);
          this.dataSource.data = productosFiltrados;
          this.dataSource.paginator = this.paginator;
          this.dataSource.sort = this.sort;
          this.isLoading = false;
          
          // ✅ Volver a aplicar el filtro actual
          this.dataSource.filter = this.filtroEstado === 'todos' ? '' : this.filtroEstado;
        },
      error: (error) => {
        console.error('Error cargando productos para ventas:', error);
        this.isLoading = false;
        this.loadBasicProducts();
      }
    });
   } else {
      forkJoin({
        productos: this.productService.getProductsWithDetails(),
        lotes: this.loteService.getLotes()
      }).subscribe({
        next: ({ productos, lotes }) => {
          this.lotesCache = lotes;
          const productosConStock = productos
            .map((producto: any) => ({
              ...producto,
              stockInconsistente: this.verificarConsistenciaStock(producto, lotes)
            }))
            .filter(p => p.id_producto !== 5);

          this.dataSource.data = productosConStock;
          this.dataSource.paginator = this.paginator;
          this.dataSource.sort = this.sort;
          this.isLoading = false;

          // ✅ Volver a aplicar el filtro actual
          this.dataSource.filter = this.filtroEstado === 'todos' ? '' : this.filtroEstado;
        },
        error: (error) =>  {
        console.error('Error cargando productos con detalles:', error);
        this.isLoading = false;
        this.loadBasicProducts();
      }
    });
  }
}

  // ============================================
  // 📥 CARGAR PRODUCTOS BÁSICOS (FALLBACK)
  // ============================================
  loadBasicProducts(): void {
    this.productService.getProducts().subscribe({
      next: (products) => {
        const productsWithPlaceholders = products.map(p => ({
          ...p,
          stockMinimo: p.stock_minimo || 0,
          categoriaNombre: 'No disponible',
          marcaNombre: 'No disponible',
          proveedorNombre: 'No disponible',
          paisOrigenNombre: 'No disponible',
          stockInconsistente: false
        }));
        
        this.dataSource = new MatTableDataSource(productsWithPlaceholders);
        this.dataSource.paginator = this.paginator;
        this.dataSource.sort = this.sort;
        this.isLoading = false;
      },
      error: (error) => {
        console.error('Error cargando productos básicos:', error);
        this.isLoading = false;
      }
    });
  }

  // ============================================
  // 🔄 RECARGAR DATOS
  // ============================================
  recargarDatos(): void {
    this.loadProductsWithDetails();
  }

  // ============================================
  // 🔍 FILTRO DE BÚSQUEDA
  // ============================================
  applyFilter(event: Event): void {
    const filterValue = (event.target as HTMLInputElement).value;
    this.dataSource.filter = filterValue.trim().toLowerCase();

    if (this.dataSource.paginator) {
      this.dataSource.paginator.firstPage();
    }
  }

  // ============================================
  // ➕ AGREGAR PRODUCTO
  // ============================================
  openAddDialog(): void {
    if (this.isVendedor) {
      this.showErrorMessage('No tienes permisos para agregar productos');
      return;
    }

    const dialogRef = this.dialog.open(ProductoFormComponent, {
      width: '600px',
      maxWidth: '95vw',
      height: 'auto',
      maxHeight: '85vh',
      panelClass: 'product-form-dialog',
      autoFocus: false
    });
    
    dialogRef.afterClosed().subscribe(result => {
      if (result) {
        this.loadProductsWithDetails();
      }
    });
  }

  // ============================================
  // ✏️ EDITAR PRODUCTO
  // ============================================
  openEditDialog(product: Product): void {
    if (this.isVendedor) {
      this.showErrorMessage('No tienes permisos para editar productos');
      return;
    }

    const dialogRef = this.dialog.open(ProductoFormComponent, {
      width: '600px',
      maxWidth: '95vw',
      height: 'auto',
      maxHeight: '85vh',
      panelClass: 'product-form-dialog',
      autoFocus: false,
      data: { product }
    });

    dialogRef.afterClosed().subscribe(result => {
      if (result) {
        this.loadProductsWithDetails();
      }
    });
  }


  // ============================================
  // 📢 NOTIFICACIONES
  // ============================================
  private showSuccessMessage(message: string): void {
    this.snackBar.open(message, 'Cerrar', {
      duration: 3000,
      panelClass: ['success-snackbar'],
      horizontalPosition: 'right',
      verticalPosition: 'top'
    });
  }

  private showErrorMessage(message: string): void {
    this.snackBar.open(message, 'Cerrar', {
      duration: 5000,
      panelClass: ['error-snackbar'],
      horizontalPosition: 'right',
      verticalPosition: 'top'
    });
  }

  // ============================================
  // 🔐 VERIFICAR PERMISOS
  // ============================================
  canEdit(): boolean {
    return !this.isVendedor;
  }

  // ============================================
  // 📊 OBTENER CONTEO DE PRODUCTOS INCONSISTENTES
  // ============================================
  getProductosInconsistentes(): number {
    return this.dataSource.data.filter((p: any) => p.stockInconsistente).length;
  }

// ✅ Desactivar producto
desactivarProducto(product: Product): void {
  Swal.fire({
    title: '⚠️ Confirmar acción',
    html: `¿Estás seguro de desactivar el producto <strong>"${product.nombre}"</strong>?<br><br>
           <span style="color: #6c757d; font-size: 0.9rem;">No aparecerá en ventas ni movimientos, pero se mantendrá en el historial.</span>`,
    icon: 'warning',
    showCancelButton: true,
    confirmButtonText: 'Sí, Desactivar',
    cancelButtonText: 'Cancelar',
    confirmButtonColor: '#d33',
    cancelButtonColor: '#6c757d',
    backdrop: 'rgba(0,0,0,0.4)'
  }).then((result) => {
    if (result.isConfirmed) {
      this.productService.updateProduct(product.id_producto!, { activo: false }).subscribe({
        next: () => {
          Swal.fire({
            title: '✅ Producto desactivado',
            text: 'El producto ha sido desactivado correctamente.',
            icon: 'success',
            timer: 2000,
            showConfirmButton: false,
            timerProgressBar: true,
            toast: true,
            position: 'top-end'
          });
          this.loadProductsWithDetails();
        },
        error: (error) => {
          console.error('Error desactivando producto:', error);
          Swal.fire({
            title: '❌ Error',
            text: 'No se pudo desactivar el producto.',
            icon: 'error',
            confirmButtonText: 'Entendido',
            confirmButtonColor: '#dc3545'
          });
        }
      });
    }
  });
}

 // ✅ Reactivar producto
  reactivarProducto(product: Product): void {
    this.productService.updateProduct(product.id_producto!, { activo: true }).subscribe({
      next: () => {
        this.loadProductsWithDetails();
        this.showSuccessMessage('Producto reactivado correctamente');
      },
      error: (error) => {
        console.error('Error reactivando producto:', error);
        this.showErrorMessage('Error al reactivar el producto');
      }
    });
  }


}