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
import { ProduccionService, VerificacionProduccion } from '../../core/services/produccion.service';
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
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-movimiento-stock-unificado-form',
  templateUrl: './movimiento-stock-unificado-form.component.html',
  styleUrls: ['./movimiento-stock-unificado-form.component.css'],
  standalone: true,
  imports: [
    CommonModule, ReactiveFormsModule, FormsModule,
    MatFormFieldModule, MatInputModule, MatSelectModule, MatButtonModule,
    MatProgressSpinnerModule, MatDatepickerModule, MatNativeDateModule,
    MatRadioModule, MatAutocompleteModule, MatIconModule, MatProgressBarModule
  ]
})
export class MovimientoStockUnificadoFormComponent implements OnInit, OnDestroy {
  form: FormGroup;
  productos: Product[] = [];
  lotes: Lote[] = [];
  filteredLotes: Observable<Lote[]> = of([]);
  isLoading = false;
  isSubmitting = false;
  
  // Variables para Lotes (Ingreso/Egreso)
  periodoCaducidadSeleccionado: number = 6;
  fechaCaducidadCalculada: Date = new Date();
  opcionesCaducidadProductoActual: number[] = [6];
  numeroLoteDisplay: string = '';
  private numeroLoteCache: string = '';
  productoSeleccionado: Product | null = null;
  loteSeleccionado: Lote | null = null;

  // Variables para Producción
  verificacionProduccion: VerificacionProduccion | null = null;
  verificandoProduccion = false;
  periodoCaducidadProduccion = 12;
  opcionesCaducidadProduccion = [3, 6, 12, 18, 24];

  configProductos: { [key: number]: any } = {
    1: { mesesValidez: 6, prefijoLote: 'BL', tipo: 'bidon', opcionesCaducidad: [3, 6, 12] },
    2: { mesesValidez: 6, prefijoLote: 'VL', tipo: 'bidon', opcionesCaducidad: [3, 6, 12] },
    3: { mesesValidez: 12, prefijoLote: 'BP', tipo: 'paquete', opcionesCaducidad: [12, 18, 24] },
    4: { mesesValidez: 12, prefijoLote: 'VP', tipo: 'paquete', opcionesCaducidad: [12, 18, 24] }
  };

  // ✅ GETTERS NECESARIOS PARA EL HTML
  get esIngreso(): boolean { return this.form.get('tipo_movimiento')?.value === 'ingreso'; }
  get esProduccion(): boolean { return this.form.get('tipo_movimiento')?.value === 'produccion'; }
  get modoLoteActual(): string { return this.form.get('gestion_lote')?.value; }
  get esProductoPaquete(): boolean {
    return !!this.productoSeleccionado && 
           (this.productoSeleccionado.nombre.includes('Paquete') || this.productoSeleccionado.nombre.includes('Botella'));
  }

  constructor(
    private fb: FormBuilder,
    private movimientoService: MovimientoStockService,
    private loteService: LoteService,
    private productService: ProductService,
    private produccionService: ProduccionService,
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

  private configurarEventosFormulario(): void {
    this.form.get('id_producto')?.valueChanges.subscribe(productoId => {
      this.productoSeleccionado = this.productos.find(p => p.id_producto === productoId) || null;

      if (productoId) {
        const tipoActual = this.form.get('tipo_movimiento')?.value;
        
        if (this.productoSeleccionado?.tiene_receta) {
          if (tipoActual === 'ingreso') this.form.patchValue({ tipo_movimiento: 'produccion' });
        } else {
          if (tipoActual === 'produccion') this.form.patchValue({ tipo_movimiento: 'ingreso' });
        }

        this.actualizarConfiguracionProducto(productoId);
        this.cargarLotesDelProducto(productoId);
        this.form.patchValue({ id_lote_existente: null });
        this.loteSeleccionado = null;
        
        if (this.esProduccion) this.verificarDisponibilidadProduccion();
      } else {
        this.productoSeleccionado = null;
        this.verificacionProduccion = null;
      }
    });

    this.form.get('tipo_movimiento')?.valueChanges.subscribe(tipo => {
      if (tipo === 'produccion') {
        this.form.get('gestion_lote')?.clearValidators();
        this.form.get('gestion_lote')?.updateValueAndValidity();
        this.form.get('id_lote_existente')?.clearValidators();
        this.form.get('id_lote_existente')?.updateValueAndValidity();
        this.verificarDisponibilidadProduccion();
      } else {
        this.actualizarModoLote(tipo);
        this.form.patchValue({ id_lote_existente: null });
        this.loteSeleccionado = null;
        this.verificacionProduccion = null;
      }
    });
    
    this.form.get('cantidad')?.valueChanges.subscribe(() => {
      if (this.esProduccion) this.verificarDisponibilidadProduccion();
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
    this.form.patchValue({ fecha_caducidad_auto: fecha });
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
        this.lotes = lotes.filter(lote => lote.id_producto === productoId && lote.activo);
        this.isLoading = false;
      },
      error: () => { this.lotes = []; this.isLoading = false; }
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
    return new Date(fechaCaducidad + 'T23:59:59-05:00') < new Date();
  }

  verificarDisponibilidadProduccion(): void {
    const cantidad = this.form.get('cantidad')?.value;
    if (!this.productoSeleccionado || !cantidad || cantidad <= 0) return;
    
    this.verificandoProduccion = true;
    this.produccionService.verificarDisponibilidad(this.productoSeleccionado.id_producto!, cantidad).subscribe({
      next: (res) => {
        this.verificacionProduccion = res;
        this.verificandoProduccion = false;
      },
      error: () => {
        this.verificandoProduccion = false;
        this.verificacionProduccion = null;
      }
    });
  }

  // ✅ MÉTODO GUARDAR ÚNICO
  async guardar(): Promise<void> {
    if (this.form.invalid) {
      this.marcarCamposInvalidos();
      await Swal.fire({ icon: 'warning', title: 'Campos incompletos', text: 'Por favor complete todos los campos', confirmButtonColor: '#3f51b5' });
      return;
    }

    this.isSubmitting = true;
    const formValue = this.form.getRawValue();

    try {
      if (this.esProduccion) {
        // --- LÓGICA DE PRODUCCIÓN ---
        if (!this.verificacionProduccion?.disponible) {
          Swal.fire({ icon: 'error', title: 'Stock insuficiente', text: 'Faltan insumos para la producción.', confirmButtonColor: '#d32f2f' });
          this.isSubmitting = false;
          return;
        }
        
        await this.produccionService.ejecutarProduccion(
          this.productoSeleccionado!.id_producto!,
          formValue.cantidad,
          formValue.descripcion,
          this.periodoCaducidadProduccion
        ).toPromise();

        Swal.fire({ icon: 'success', title: '✅ Producción exitosa', text: 'El producto se ha fabricado correctamente', timer: 2000, showConfirmButton: false });

      } else {
        // --- LÓGICA DE MOVIMIENTO NORMAL ---
        let idLote: number | undefined = undefined;
        let movimientoData: any;

        if (formValue.tipo_movimiento === 'ingreso') {
          idLote = await this.gestionarLoteIngreso(formValue);
          const nombreProducto = this.productos.find(p => p.id_producto === formValue.id_producto)?.nombre || 'Producto';
          movimientoData = {
            id_producto: formValue.id_producto,
            tipo_movimiento: formValue.tipo_movimiento,
            cantidad: formValue.cantidad,
            descripcion: formValue.descripcion || `Ingreso - ${nombreProducto}`,
            id_lote: idLote
          };
        } else {
          idLote = formValue.id_lote_existente || undefined;
          movimientoData = {
            id_producto: formValue.id_producto,
            tipo_movimiento: formValue.tipo_movimiento,
            cantidad: formValue.cantidad,
            descripcion: formValue.descripcion || `Movimiento - ${formValue.tipo_movimiento}`,
            id_lote: idLote
          };
        }

        await this.movimientoService.createMovimiento(movimientoData).toPromise();
        Swal.fire({ icon: 'success', title: '✅ Movimiento registrado', text: 'Guardado correctamente', timer: 2000, showConfirmButton: false });
      }

      window.dispatchEvent(new CustomEvent('inventario-actualizado'));
      setTimeout(() => this.dialogRef.close(true), 500);

    } catch (error: any) {
      Swal.fire({ icon: 'error', title: '❌ Error', text: error.message || 'Ha ocurrido un error', confirmButtonColor: '#d32f2f' });
      this.isSubmitting = false;
    }
  }

  private async gestionarLoteIngreso(formValue: any): Promise<number> {
    if (formValue.gestion_lote === 'existente') return formValue.id_lote_existente;
    
    const loteData = {
      id_producto: formValue.id_producto,
      numero_lote: this.generarNumeroLote(),
      fecha_caducidad: this.formatDateForBackend(formValue.fecha_caducidad_auto || this.calcularFechaCaducidad()),
      cantidad_inicial: formValue.cantidad
    };
    const lote = await this.loteService.createLote(loteData).toPromise();
    if (!lote) throw new Error('Error al crear lote');
    return lote.id_lote;
  }

  private formatDateForBackend(date: Date | string): string {
    if (!date) return new Date().toISOString().split('T')[0];
    const d = typeof date === 'string' ? new Date(date) : date;
    return isNaN(d.getTime()) ? new Date().toISOString().split('T')[0] : d.toISOString().split('T')[0];
  }

  private marcarCamposInvalidos(): void {
    Object.keys(this.form.controls).forEach(key => this.form.get(key)?.markAsTouched());
  }

  cancelar(): void { this.dialogRef.close(); }

  cargarProductos(): void {
    this.isLoading = true;
    this.productService.getProducts().subscribe({
      next: (productos) => {
        this.productos = productos.filter(p => !p.nombre.toLowerCase().includes('recarga') && p.id_producto !== 5);
        this.isLoading = false;
        this.form.get('id_producto')?.enable();
      },
      error: () => { this.isLoading = false; }
    });
  }
}