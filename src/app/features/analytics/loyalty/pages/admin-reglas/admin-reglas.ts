import { Component, OnInit, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { DecimalPipe, JsonPipe } from '@angular/common';
import { codigoDeError } from '../../services/crm.service';
import {
  EVENTOS_PUNTOS,
  EstadoRegla,
  EventoPuntos,
  Paginado,
  ReglaPuntos,
} from '../../models/loyalty.models';
import { CrmService } from '../../services/crm.service';

const MENSAJES_CODIGO: Record<string, string> = {
  REGLA_SOLAPADA: 'Ya existe una regla vigente que solapa con estas fechas para el evento.',
  REGLA_DESACTUALIZADA: 'La regla fue modificada por otra persona; recargue e intente de nuevo.',
};

/** CU37 (ADMIN): configuración de reglas de acumulación de puntos. */
@Component({
  selector: 'app-admin-reglas',
  standalone: true,
  imports: [ReactiveFormsModule, DecimalPipe, JsonPipe],
  templateUrl: './admin-reglas.html',
})
export class AdminReglas implements OnInit {
  private readonly crm = inject(CrmService);

  readonly eventos = EVENTOS_PUNTOS;
  readonly items = signal<ReglaPuntos[]>([]);
  readonly total = signal(0);
  readonly pagina = signal(1);
  readonly tamanoPagina = 10;
  readonly cargando = signal(false);
  readonly error = signal<string | null>(null);
  readonly aviso = signal<string | null>(null);
  readonly editandoId = signal<number | null>(null);
  readonly versionEditada = signal<number | null>(null);
  readonly guardando = signal(false);

  readonly filtroEvento = new FormControl<EventoPuntos | ''>('', { nonNullable: true });
  readonly filtroEstado = new FormControl<EstadoRegla | ''>('', { nonNullable: true });

  readonly formulario = new FormGroup({
    evento: new FormControl<EventoPuntos>('CITA_COMPLETADA', { nonNullable: true, validators: Validators.required }),
    puntos: new FormControl<number>(1, { nonNullable: true, validators: [Validators.required, Validators.min(0)] }),
    monto_bloque: new FormControl<string>('100.00', { nonNullable: true }),
    umbral: new FormControl<number>(80, { nonNullable: true }),
    vigencia_inicio: new FormControl<string>('', { nonNullable: true, validators: Validators.required }),
    vigencia_fin: new FormControl<string>('', { nonNullable: true }),
    estado: new FormControl<EstadoRegla>('ACTIVA', { nonNullable: true }),
  });

  ngOnInit(): void {
    this.cargar(1);
  }

  get eventoSeleccionado(): EventoPuntos {
    return this.formulario.controls.evento.value;
  }

  cargar(pagina = 1): void {
    this.cargando.set(true);
    this.error.set(null);
    this.crm
      .listarReglas({
        evento: this.filtroEvento.value || undefined,
        estado: this.filtroEstado.value || undefined,
        page: pagina,
        page_size: this.tamanoPagina,
      })
      .subscribe({
        next: (res: Paginado<ReglaPuntos>) => {
          this.items.set(res.items);
          this.total.set(res.total);
          this.pagina.set(res.page);
          this.cargando.set(false);
        },
        error: () => {
          this.error.set('No se pudieron cargar las reglas.');
          this.cargando.set(false);
        },
      });
  }

  abrirNueva(): void {
    this.editandoId.set(null);
    this.versionEditada.set(null);
    this.formulario.reset({
      evento: 'CITA_COMPLETADA',
      puntos: 1,
      monto_bloque: '100.00',
      umbral: 80,
      vigencia_inicio: '',
      vigencia_fin: '',
      estado: 'ACTIVA',
    });
    this.aviso.set(null);
  }

  editar(regla: ReglaPuntos): void {
    this.editandoId.set(regla.id_regla);
    this.versionEditada.set(regla.version);
    this.formulario.reset({
      evento: regla.evento,
      puntos: regla.puntos,
      monto_bloque: regla.condicion?.monto_bloque ?? '100.00',
      umbral: regla.condicion?.umbral ?? 80,
      vigencia_inicio: regla.vigencia_inicio,
      vigencia_fin: regla.vigencia_fin ?? '',
      estado: regla.estado,
    });
    this.aviso.set(null);
  }

  private construirCondicion() {
    if (this.formulario.controls.evento.value === 'PAGO_CONFIRMADO') {
      return { monto_bloque: this.formulario.controls.monto_bloque.value || '100.00' };
    }
    if (this.formulario.controls.evento.value === 'ADHERENCIA_MENSUAL') {
      return { umbral: this.formulario.controls.umbral.value };
    }
    return {};
  }

  guardar(): void {
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }
    const valores = this.formulario.getRawValue();
    const condicion = this.construirCondicion();
    this.guardando.set(true);
    this.aviso.set(null);
    this.error.set(null);

    const alTerminar = {
      next: () => {
        this.guardando.set(false);
        this.aviso.set(this.editandoId() ? 'Regla actualizada.' : 'Regla creada.');
        this.abrirNueva();
        this.cargar(1);
      },
      error: (err: unknown) => {
        this.guardando.set(false);
        const codigo = codigoDeError(err);
        this.error.set(codigo ? MENSAJES_CODIGO[codigo] ?? `Error: ${codigo}` : 'No se pudo guardar la regla.');
      },
    };

    if (this.editandoId() !== null && this.versionEditada() !== null) {
      this.crm
        .actualizarRegla(this.editandoId()!, {
          version: this.versionEditada()!,
          puntos: valores.puntos,
          condicion,
          vigencia_inicio: valores.vigencia_inicio,
          vigencia_fin: valores.vigencia_fin || null,
          estado: valores.estado,
        })
        .subscribe(alTerminar);
    } else {
      this.crm
        .crearRegla({
          evento: valores.evento,
          puntos: valores.puntos,
          condicion,
          vigencia_inicio: valores.vigencia_inicio,
          vigencia_fin: valores.vigencia_fin || null,
          estado: valores.estado,
        })
        .subscribe(alTerminar);
    }
  }
}
