// src/app/features/pages/servicios/servicio-list.component.ts
import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatTableModule } from '@angular/material/table';
import { MatPaginatorModule, MatPaginator } from '@angular/material/paginator';
import { MatSortModule, MatSort } from '@angular/material/sort';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

import { ProductService } from '../../../core/services/producto.service';
import { ServicioFormComponent } from '../../../components/servicio-form/servicio-form.component';
import { ConfirmDialogComponent } from '../../../components/confirm-dialog/confirm-dialog.component';
import { AuthService } from '../../../core/services/auth.service';

@Component({
  selector: 'app-servicio-list',
  standalone: true,
  imports: [
    CommonModule,
    MatDialogModule,
    MatSnackBarModule,
    MatIconModule,
    MatButtonModule,
    MatTableModule,
    MatPaginatorModule,
    MatSortModule,
    MatFormFieldModule,
    MatInputModule,
    MatTooltipModule,
    MatProgressSpinnerModule
  ],
  templateUrl: './servicio-list.component.html',
  styleUrls: ['./servicio-list.component.css']
})
export class ServicioListComponent implements OnInit {
  private productService = inject(ProductService);
  private dialog = inject(MatDialog);
  private snackBar = inject(MatSnackBar);
  private authService = inject(AuthService);

  // ✅ Quitamos 'marca' de las columnas
  displayedColumns: string[] = ['nombre', 'descripcion', 'precio', 'stock', 'categoria', 'acciones'];
  servicios: any[] = [];
  isLoading = false;

  ngOnInit(): void {
    this.cargarServicios();
  }

  cargarServicios(): void {
    this.isLoading = true;
    // ✅ Usamos getProductsWithDetails para obtener nombres de categoría
    this.productService.getProductsWithDetails().subscribe({
      next: (productos) => {
        // Filtramos los servicios (id=5 o nombre que contenga 'servicio')
        this.servicios = productos.filter(p => 
          p.id_producto === 5 || 
          p.nombre.toLowerCase().includes('servicio')
        );
        this.isLoading = false;
      },
      error: (error) => {
        console.error('Error cargando servicios:', error);
        this.servicios = [];
        this.isLoading = false;
        this.mostrarError('No se pudieron cargar los servicios');
      }
    });
  }

  // ✅ Nuevo Servicio
  nuevoServicio(): void {
    const dialogRef = this.dialog.open(ServicioFormComponent, {
      width: '600px',
      maxWidth: '95vw',
      height: 'auto',
      maxHeight: '85vh',
      panelClass: 'servicio-form-dialog',
      autoFocus: false,
      data: { servicio: null } // Modo creación
    });

    dialogRef.afterClosed().subscribe(result => {
      if (result) {
        this.cargarServicios();
        this.mostrarExito('Servicio creado correctamente');
      }
    });
  }

  // ✅ Editar servicio (usando formulario dedicado)
  editarServicio(servicio: any): void {
    if (!this.authService.isAdmin()) {
      this.mostrarError('Solo los administradores pueden editar servicios');
      return;
    }

    const dialogRef = this.dialog.open(ServicioFormComponent, {
      width: '600px',
      maxWidth: '95vw',
      height: 'auto',
      maxHeight: '85vh',
      panelClass: 'servicio-form-dialog',
      autoFocus: false,
      data: { servicio }
    });

    dialogRef.afterClosed().subscribe(result => {
      if (result) {
        this.cargarServicios();
        this.mostrarExito('Servicio actualizado correctamente');
      }
    });
  }

  // ✅ Desactivar servicio (en lugar de eliminar)
  desactivarServicio(servicio: any): void {
    if (!this.authService.isAdmin()) {
      this.mostrarError('Solo los administradores pueden desactivar servicios');
      return;
    }

    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: '450px',
      data: {
        message: `¿Estás seguro de desactivar el servicio "${servicio.nombre}"? 
                  No aparecerá en ventas ni movimientos, pero se mantendrá en el historial.`
      }
    });

    dialogRef.afterClosed().subscribe(result => {
      if (result) {
        this.productService.updateProduct(servicio.id_producto, { activo: false }).subscribe({
          next: () => {
            this.cargarServicios();
            this.mostrarExito('Servicio desactivado correctamente');
          },
          error: (error) => {
            console.error('Error desactivando servicio:', error);
            this.mostrarError('No se pudo desactivar el servicio');
          }
        });
      }
    });
  }

  // ✅ Reactivar servicio
  reactivarServicio(servicio: any): void {
    if (!this.authService.isAdmin()) {
      this.mostrarError('Solo los administradores pueden reactivar servicios');
      return;
    }

    this.productService.updateProduct(servicio.id_producto, { activo: true }).subscribe({
      next: () => {
        this.cargarServicios();
        this.mostrarExito('Servicio reactivado correctamente');
      },
      error: (error) => {
        console.error('Error reactivando servicio:', error);
        this.mostrarError('No se pudo reactivar el servicio');
      }
    });
  }

  // Mensajes de feedback
  private mostrarExito(mensaje: string): void {
    this.snackBar.open(mensaje, 'Cerrar', {
      duration: 3000,
      panelClass: ['success-snackbar'],
      horizontalPosition: 'right',
      verticalPosition: 'top'
    });
  }

  private mostrarError(mensaje: string): void {
    this.snackBar.open(mensaje, 'Cerrar', {
      duration: 5000,
      panelClass: ['error-snackbar'],
      horizontalPosition: 'right',
      verticalPosition: 'top'
    });
  }
}