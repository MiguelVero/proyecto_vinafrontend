// src/app/components/movimiento-stock-unificado-form/movimiento-stock-unificado-form.component.ts
import { Component, Inject, OnInit, OnDestroy } from '@angular/core';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Observable, of } from 'rxjs';
import { startWith, debounceTime, switchMap } from 'rxjs/operators';
import Swal from 'sweetalert2';
import { MovimientoStockService } from '../../core/services/movimiento-stock.service';
import { LoteService } from '../../core/services/lote.service';
import { ProductService } from '../../core/services/producto.service';
import { Product } from '../../core/models/producto.model';
import { Lote } from '../../core/models/lote.model';

import { CommonModule } from '@angular/common';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';
import { MatRadioModule } from '@angular/material/radio';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { MatIconModule } from '@angular/material/icon';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-movimiento-stock-unificado-form',
  templateUrl: './movimiento-stock-unificado-form.component.html',
  styleUrls: ['./movimiento-stock-unificado-form.component.css'],
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    FormsModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatProgressSpinnerModule,
    MatDatepickerModule,
    MatNativeDateModule,
    MatRadioModule,
    MatAutocompleteModule,
    MatIconModule
  ]
})
export class MovimientoStockUnificadoFormComponent implements OnInit, OnDestroy {
  form: FormGroup;
  productos: Product[] = [];
  lotes: Lote[] = [];
  filteredLotes: Observable<Lote[]> = of([]);
  isLoading = false;
  isSubmitting = false;
  
  periodoCaducidadSeleccionado: number = 6;
  fechaCaducidadCalculada: Date = new Date();
  opcionesCaducidadProductoActual: number[] = [6];
  numeroLoteDisplay: string = '';
  private numeroLoteCache: string = '';
 // ✅ NUEVO: Propiedad para el producto seleccionado
  productoSeleccionado: Product | null = null;
  loteSeleccionado: Lote | null = null;

  configProductos: { [key: number]: any } = {
    1: { mesesValidez: 6, prefijoLote: 'BL', tipo: 'bidon', opcionesCaducidad: [3, 6, 12] },
    2: { mesesValidez: 6, prefijoLote: 'VL', tipo: 'bidon', opcionesCaducidad: [3, 6, 12] },
    3: { mesesValidez: 12, prefijoLote: 'BP', tipo: 'paquete', opcionesCaducidad: [12, 18, 24] },
    4: { mesesValidez: 12, prefijoLote: 'VP', tipo: 'paquete', opcionesCaducidad: [12, 18, 24] }
  };

  tiposMovimiento = [
    { value: 'ingreso', label: '📥 Ingreso', creaLote: true },
    { value: 'egreso', label: '📤 Egreso', creaLote: false },
    { value: 'ajuste', label: '⚖️ Ajuste', creaLote: false },
    { value: 'devolucion', label: '🔄 Devolución', creaLote: false }
  ];

  constructor(
    private fb: FormBuilder,
    private movimientoService: MovimientoStockService,
    private loteService: LoteService,
    private productService: ProductService,
    private snackBar: MatSnackBar,
    public dialogRef: MatDialogRef<MovimientoStockUnificadoFormComponent>,
    @Inject(MAT_DIALOG_DATA) public data: any
  ) {
    this.form = this.createForm();
  }

  private createForm(): FormGroup {
    return this.fb.group({
      id_producto: [null, Validators.required],
      tipo_movimiento: ['ingreso', Validators.required],
      cantidad: [null, [Validators.required, Validators.min(1)]],
      descripcion: [''],
      gestion_lote: ['automatico'],
      prefijo_lote: [{value: '', disabled: true}],
      fecha_caducidad_auto: [this.calcularFechaCaducidad()],
      numero_lote_manual: [''],
      fecha_caducidad_manual: [''],
      id_lote_existente: [null],
      lote_search: ['']
    });
  }

  ngOnInit(): void {
    this.cargarProductos();
    this.configurarEventosFormulario();
    this.configurarBusquedaLotes();

    this.form.get('id_lote_existente')?.valueChanges.subscribe(loteId => {
      if (loteId) {
        this.loteSeleccionado = this.lotes.find(l => l.id_lote === loteId) || null;
      } else {
        this.loteSeleccionado = null;
      }
    });
  }

  ngOnDestroy(): void {
    this.numeroLoteCache = '';
    this.numeroLoteDisplay = '';
  }

// src/app/components/movimiento-stock-unificado-form/movimiento-stock-unificado-form.component.ts

 private configurarEventosFormulario(): void {
    this.form.get('id_producto')?.valueChanges.subscribe(productoId => {
      // ✅ Actualizar la propiedad productoSeleccionado
      this.productoSeleccionado = this.productos.find(p => p.id_producto === productoId) || null;

      if (productoId) {
        // ✅ VALIDACIÓN: Si es ingreso y el producto tiene receta, bloquear
        if (this.form.get('tipo_movimiento')?.value === 'ingreso' && this.productoSeleccionado?.tiene_receta) {
          Swal.fire({
            icon: 'info',
            title: 'Producto con Receta',
            html: `
              <p>El producto <strong>${this.productoSeleccionado.nombre}</strong> se fabrica a partir de insumos.</p>
              <p>Para ingresar stock de este producto, utiliza el botón <strong>🏭 Producción Rápida</strong>.</p>
            `,
            confirmButtonText: 'Entendido',
            confirmButtonColor: '#3085d6'
          }).then(() => {
            // Cambiar a otro tipo de movimiento o limpiar
            this.form.patchValue({ tipo_movimiento: 'egreso' });
          });
        }
        
        this.actualizarConfiguracionProducto(productoId);
        this.cargarLotesDelProducto(productoId);
        this.form.patchValue({ id_lote_existente: null });
        this.loteSeleccionado = null;
      } else {
        this.productoSeleccionado = null;
      }
    });

    this.form.get('tipo_movimiento')?.valueChanges.subscribe(tipo => {
      this.actualizarModoLote(tipo);
      this.form.patchValue({ id_lote_existente: null });
      this.loteSeleccionado = null;
    });

    this.form.get('gestion_lote')?.valueChanges.subscribe(modo => {
      this.actualizarValidacionesLote(modo);
      this.form.patchValue({ id_lote_existente: null });
      this.loteSeleccionado = null;
    });
  }

  private configurarBusquedaLotes(): void {
    this.filteredLotes = this.form.get('lote_search')!.valueChanges.pipe(
      startWith(''),
      debounceTime(300),
      switchMap(value => this.filterLotes(value || ''))
    );
  }

  private filterLotes(value: string): Observable<Lote[]> {
    const filterValue = value.toLowerCase();
    return of(this.lotes.filter(lote => 
      lote.numero_lote.toLowerCase().includes(filterValue) ||
      (lote.producto?.nombre && lote.producto.nombre.toLowerCase().includes(filterValue))
    ));
  }

  private actualizarConfiguracionProducto(productoId: number): void {
    const config = this.configProductos[productoId];
    if (config) {
      this.opcionesCaducidadProductoActual = config.opcionesCaducidad || [6];
      this.periodoCaducidadSeleccionado = this.opcionesCaducidadProductoActual[0];
      this.actualizarFechaCaducidad();
      this.regenerarNumeroLote(config.prefijoLote);
    }
  }

  actualizarFechaCaducidad(): void {
    if (!this.periodoCaducidadSeleccionado) return;
    
    const fecha = new Date();
    fecha.setMonth(fecha.getMonth() + this.periodoCaducidadSeleccionado);
    this.fechaCaducidadCalculada = fecha;
    
    this.form.patchValue({
      fecha_caducidad_auto: fecha
    });
  }

  private regenerarNumeroLote(prefijo: string): void {
    const fecha = new Date();
    const consecutivo = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
    this.numeroLoteCache = `${prefijo}-${fecha.getFullYear()}${(fecha.getMonth()+1).toString().padStart(2, '0')}-${consecutivo}`;
    this.numeroLoteDisplay = this.numeroLoteCache;
  }

  private actualizarModoLote(tipoMovimiento: string): void {
    const esIngreso = tipoMovimiento === 'ingreso';
    
    if (esIngreso) {
      this.form.patchValue({ gestion_lote: 'automatico' });
    } else {
      this.form.patchValue({ gestion_lote: 'existente' });
    }
    
    this.actualizarValidacionesLote(this.form.get('gestion_lote')?.value);
  }

  private actualizarValidacionesLote(modo: string): void {
    const controles = {
      manual: ['numero_lote_manual', 'fecha_caducidad_manual'],
      existente: ['id_lote_existente']
    };

    Object.values(controles).flat().forEach(controlName => {
      const control = this.form.get(controlName);
      control?.clearValidators();
      control?.updateValueAndValidity();
    });

    if (controles[modo as keyof typeof controles]) {
      controles[modo as keyof typeof controles].forEach(controlName => {
        const control = this.form.get(controlName);
        control?.setValidators(Validators.required);
        control?.updateValueAndValidity();
      });
    }
  }

  private cargarLotesDelProducto(productoId: number): void {
    this.isLoading = true;
    this.loteService.getLotes().subscribe({
      next: (lotes) => {
        this.lotes = lotes.filter(lote => 
          lote.id_producto === productoId && 
          lote.activo
        );
        this.isLoading = false;
      },
      error: (err) => {
        console.error('Error cargando lotes:', err);
        this.lotes = [];
        this.isLoading = false;
      }
    });
  }

  private calcularFechaCaducidad(meses: number = 6): Date {
    const fecha = new Date();
    fecha.setMonth(fecha.getMonth() + meses);
    return fecha;
  }

  generarNumeroLote(): string {
    if (!this.numeroLoteCache) {
      const prefijo = this.form.get('prefijo_lote')?.value || 'LOTE';
      this.regenerarNumeroLote(prefijo);
    }
    return this.numeroLoteCache;
  }

  estaCaducado(fechaCaducidad: string): boolean {
    if (!fechaCaducidad) return false;
    const hoy = new Date();
    const fecha = new Date(fechaCaducidad + 'T23:59:59-05:00');
    return fecha < hoy;
  }

  private formatearFechaParaMostrar(fecha: string): string {
    if (!fecha) return '';
    
    try {
      const fechaObj = new Date(fecha + 'T00:00:00-05:00');
      
      if (isNaN(fechaObj.getTime())) {
        const fechaObj2 = new Date(fecha);
        if (isNaN(fechaObj2.getTime())) return fecha;
        
        const dia = fechaObj2.getDate().toString().padStart(2, '0');
        const mes = (fechaObj2.getMonth() + 1).toString().padStart(2, '0');
        const anio = fechaObj2.getFullYear();
        return `${dia}/${mes}/${anio}`;
      }
      
      const dia = fechaObj.getDate().toString().padStart(2, '0');
      const mes = (fechaObj.getMonth() + 1).toString().padStart(2, '0');
      const anio = fechaObj.getFullYear();
      
      return `${dia}/${mes}/${anio}`;
    } catch (error) {
      console.error('Error formateando fecha:', error, fecha);
      return fecha;
    }
  }

  displayLote(lote: Lote): string {
    if (!lote) return '';
    const fechaFormateada = this.formatearFechaParaMostrar(lote.fecha_caducidad);
    return `${lote.numero_lote} | Stock: ${lote.cantidad_actual} | Caduca: ${fechaFormateada}`;
  }

  onLoteSelected(event: any): void {
    const lote = event.option.value;
    if (lote) {
      const fechaFormateada = this.formatearFechaParaMostrar(lote.fecha_caducidad);
      const displayText = `${lote.numero_lote} | Stock: ${lote.cantidad_actual} | Caduca: ${fechaFormateada}`;
      
      this.form.patchValue({
        id_lote_existente: lote.id_lote,
        lote_search: displayText
      });
      this.loteSeleccionado = lote;
    }
  }

  async guardar(): Promise<void> {
    if (this.form.invalid) {
      this.marcarCamposInvalidos();
      
      await Swal.fire({
        icon: 'warning',
        title: 'Campos incompletos',
        text: 'Por favor complete todos los campos requeridos',
        confirmButtonColor: '#3f51b5',
        confirmButtonText: 'Entendido'
      });
      return;
    }

    this.isSubmitting = true;
    const formValue = this.form.getRawValue();

    try {
      let idLote: number | undefined = undefined;
      let movimientoData: any;

      if (formValue.tipo_movimiento === 'ingreso') {
        idLote = await this.gestionarLoteIngreso(formValue);
        
        const nombreProducto = this.productos.find(p => p.id_producto === formValue.id_producto)?.nombre || 'Producto';
        
        movimientoData = {
          id_producto: formValue.id_producto,
          tipo_movimiento: formValue.tipo_movimiento,
          cantidad: formValue.cantidad,
          descripcion: formValue.descripcion || `Ingreso - ${nombreProducto} - ${formValue.cantidad} unidades`,
          id_lote: idLote
        };
      } else {
        idLote = formValue.id_lote_existente || undefined;
        
        // ✅ VALIDACIÓN PARA EGRESO (stock insuficiente)
        if (formValue.tipo_movimiento === 'egreso' && idLote) {
          const loteSeleccionado = this.lotes.find(l => l.id_lote === idLote);
          if (loteSeleccionado && loteSeleccionado.cantidad_actual < formValue.cantidad) {
            await Swal.fire({
              icon: 'error',
              title: '❌ Stock insuficiente',
              html: `
                <div style="text-align: left; padding: 10px;">
                  <p><strong>Producto:</strong> ${this.productos.find(p => p.id_producto === formValue.id_producto)?.nombre}</p>
                  <p><strong>Lote:</strong> ${loteSeleccionado.numero_lote}</p>
                  <p><strong>Stock disponible:</strong> <span style="color: #2e7d32; font-weight: bold;">${loteSeleccionado.cantidad_actual}</span></p>
                  <p><strong>Cantidad solicitada:</strong> <span style="color: #d32f2f; font-weight: bold;">${formValue.cantidad}</span></p>
                  <hr style="margin: 10px 0;">
                  <p style="color: #d32f2f; font-weight: bold;">⚠️ No hay suficiente stock en este lote</p>
                </div>
              `,
              confirmButtonColor: '#d32f2f',
              confirmButtonText: 'Entendido'
            });
            this.isSubmitting = false;
            return;
          }
        }

        // ✅ VALIDACIÓN PARA DEVOLUCIÓN (no superar capacidad del lote)
        if (formValue.tipo_movimiento === 'devolucion' && idLote) {
          const loteSeleccionado = this.lotes.find(l => l.id_lote === idLote);
          if (loteSeleccionado) {
            const nuevoStock = loteSeleccionado.cantidad_actual + formValue.cantidad;
            if (nuevoStock > loteSeleccionado.cantidad_inicial) {
              await Swal.fire({
                icon: 'error',
                title: '❌ Capacidad excedida',
                html: `
                  <div style="text-align: left; padding: 10px;">
                    <p><strong>Lote:</strong> ${loteSeleccionado.numero_lote}</p>
                    <p><strong>Capacidad inicial:</strong> ${loteSeleccionado.cantidad_inicial} unidades</p>
                    <p><strong>Stock actual:</strong> ${loteSeleccionado.cantidad_actual} unidades</p>
                    <p><strong>Cantidad a devolver:</strong> ${formValue.cantidad} unidades</p>
                    <hr style="margin: 10px 0;">
                    <p style="color: #d32f2f; font-weight: bold;">⚠️ No puedes superar la capacidad inicial del lote.</p>
                  </div>
                `,
                confirmButtonColor: '#d32f2f',
                confirmButtonText: 'Entendido'
              });
              this.isSubmitting = false;
              return;
            }
          }
        }
        
        movimientoData = {
          id_producto: formValue.id_producto,
          tipo_movimiento: formValue.tipo_movimiento,
          cantidad: formValue.cantidad,
          descripcion: formValue.descripcion || this.generarDescripcionAutomatica(formValue),
          id_lote: idLote
        };
      }

      await this.movimientoService.createMovimiento(movimientoData).toPromise();
      
      await Swal.fire({
        icon: 'success',
        title: '✅ Movimiento registrado',
        text: 'El movimiento de stock se ha registrado correctamente',
        timer: 2000,
        showConfirmButton: false,
        timerProgressBar: true
      });
      
      window.dispatchEvent(new CustomEvent('inventario-actualizado'));
      
      setTimeout(() => {
        this.dialogRef.close(true);
      }, 500);

    } catch (error: any) {
      console.error('Error:', error);
      
      await Swal.fire({
        icon: 'error',
        title: '❌ Error al registrar movimiento',
        text: error.message || 'Ha ocurrido un error inesperado',
        confirmButtonColor: '#d32f2f',
        confirmButtonText: 'Cerrar'
      });
      
      this.isSubmitting = false;
    }
  }

  private async gestionarLoteIngreso(formValue: any): Promise<number> {
    if (!formValue.id_producto) {
      throw new Error('Debe seleccionar un producto');
    }

    switch (formValue.gestion_lote) {
      case 'automatico':
        const fechaCaducidad = formValue.fecha_caducidad_auto || this.calcularFechaCaducidad();
        const loteAutoData = {
          id_producto: formValue.id_producto,
          numero_lote: this.generarNumeroLote(),
          fecha_caducidad: this.formatDateForBackend(fechaCaducidad),
          cantidad_inicial: formValue.cantidad
        };
        
        const loteAuto = await this.loteService.createLote(loteAutoData).toPromise();
        if (!loteAuto || !loteAuto.id_lote) {
          throw new Error('Error al crear lote automático');
        }
        return loteAuto.id_lote;

      case 'manual':
        if (!formValue.numero_lote_manual || !formValue.fecha_caducidad_manual) {
          throw new Error('Complete los datos del lote manual');
        }
        const loteManualData = {
          id_producto: formValue.id_producto,
          numero_lote: formValue.numero_lote_manual,
          fecha_caducidad: this.formatDateForBackend(formValue.fecha_caducidad_manual),
          cantidad_inicial: formValue.cantidad
        };
        
        const loteManual = await this.loteService.createLote(loteManualData).toPromise();
        if (!loteManual) {
          throw new Error('Error al crear lote manual');
        }
        return loteManual.id_lote;

      case 'existente':
        if (!formValue.id_lote_existente) {
          throw new Error('Seleccione un lote existente');
        }
        return formValue.id_lote_existente;

      default:
        throw new Error('Modo de gestión de lote no válido');
    }
  }

  private generarDescripcionAutomatica(formValue: any): string {
    const tipo = this.tiposMovimiento.find(t => t.value === formValue.tipo_movimiento)?.label;
    const producto = this.productos.find(p => p.id_producto === formValue.id_producto)?.nombre;
    return `${tipo} - ${producto} - ${formValue.cantidad} unidades`;
  }

  private formatDateForBackend(date: Date | string): string {
    if (!date) return new Date().toISOString().split('T')[0];
    
    if (typeof date === 'string') {
      const parsed = new Date(date);
      return isNaN(parsed.getTime()) 
        ? new Date().toISOString().split('T')[0] 
        : parsed.toISOString().split('T')[0];
    }
    
    return date.toISOString().split('T')[0];
  }

  private marcarCamposInvalidos(): void {
    Object.keys(this.form.controls).forEach(key => {
      const control = this.form.get(key);
      if (control?.invalid) {
        control.markAsTouched();
      }
    });
  }

  private mostrarError(mensaje: string): void {
    this.snackBar.open(`❌ ${mensaje}`, 'Cerrar', { 
      duration: 5000,
      panelClass: ['error-snackbar'] 
    });
  }

  private mostrarExito(mensaje: string): void {
    this.snackBar.open(`✅ ${mensaje}`, 'Cerrar', { 
      duration: 3000,
      panelClass: ['success-snackbar'] 
    });
  }

  cancelar(): void {
    this.dialogRef.close();
  }

  cargarProductos(): void {
    this.isLoading = true;
    this.productService.getProducts().subscribe({
      next: (productos) => {
        this.productos = productos.filter(p => 
          !p.nombre.toLowerCase().includes('recarga') &&
          p.id_producto !== 5
        );
        this.isLoading = false;
        this.form.get('id_producto')?.enable();
      },
      error: (err) => {
        this.mostrarError('Error cargando productos');
        this.isLoading = false;
        this.form.get('id_producto')?.enable();
      }
    });
  }

  get esIngreso(): boolean {
    return this.form.get('tipo_movimiento')?.value === 'ingreso';
  }

  get modoLoteActual(): string {
    return this.form.get('gestion_lote')?.value;
  }
}