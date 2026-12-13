// src/app/components/accion-inventario-dialog/accion-inventario-dialog.component.ts
import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatDialogRef, MatDialogModule } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatCardModule } from '@angular/material/card';

@Component({
  selector: 'app-accion-inventario-dialog',
  standalone: true,
  imports: [CommonModule, MatDialogModule, MatButtonModule, MatIconModule, MatCardModule],
  template: `
    <div class="accion-dialog">
      <h2>¿Qué acción deseas realizar?</h2>
      <p class="subtitle">Selecciona una opción para continuar</p>

      <div class="acciones-grid">
        <!-- Opción 1: Movimiento de Stock -->
        <mat-card class="accion-card" (click)="seleccionar('movimiento')">
          <mat-icon class="icon-movimiento">swap_vert</mat-icon>
          <h3>Registrar Movimiento</h3>
          <p>Egresos, Ajustes, Devoluciones o Ingresos manuales.</p>
        </mat-card>

        <!-- Opción 2: Producción Rápida -->
        <mat-card class="accion-card" (click)="seleccionar('produccion')">
          <mat-icon class="icon-produccion">factory</mat-icon>
          <h3>Producir Producto</h3>
          <p>Fabricar productos a partir de insumos (botellas, tapas, etc.).</p>
        </mat-card>
      </div>

      <div class="actions">
        <button mat-button (click)="cancelar()">Cancelar</button>
      </div>
    </div>
  `,
  styles: [`
    .accion-dialog { padding: 24px; text-align: center; }
    .subtitle { color: #666; margin-bottom: 24px; }
    .acciones-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 24px; }
    .accion-card { cursor: pointer; padding: 24px; text-align: center; transition: all 0.2s; border: 2px solid transparent; }
    .accion-card:hover { transform: translateY(-4px); box-shadow: 0 8px 16px rgba(0,0,0,0.1); border-color: #3f51b5; }
    .accion-card h3 { margin: 12px 0 8px; font-size: 1.1rem; color: #333; }
    .accion-card p { font-size: 0.85rem; color: #666; margin: 0; }
    .icon-movimiento { font-size: 48px; width: 48px; height: 48px; color: #3f51b5; }
    .icon-produccion { font-size: 48px; width: 48px; height: 48px; color: #ff4081; }
    .actions { display: flex; justify-content: center; }
  `]
})
export class AccionInventarioDialogComponent {
  constructor(public dialogRef: MatDialogRef<AccionInventarioDialogComponent>) {}

  seleccionar(accion: 'movimiento' | 'produccion'): void {
    this.dialogRef.close(accion);
  }

  cancelar(): void {
    this.dialogRef.close(null);
  }
}