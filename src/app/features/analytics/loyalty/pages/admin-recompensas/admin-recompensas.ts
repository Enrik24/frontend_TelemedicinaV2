import { Component, OnInit, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { DecimalPipe } from '@angular/common';
import { codigoDeError } from '../../services/crm.service';
import { EstadoRecompensa, Paginado, Recompensa } from '../../models/loyalty.models';
import { CrmService } from '../../services/crm.service';

const MENSAJES_CODIGO: Record<string, string> = {
  RECOMPENSA_CODIGO_DUPLICADO: 'Ya existe una recompensa con ese código en la clínica.',
  RECOMPENSA_DESACTUALIZADA: 'La recompensa fue modificada por otra persona; recargue e intente de nuevo.',
};

const TIPOS_RECOMPENSA = ['DESCUENTO', 'BENEFICIO', 'PRODUCTO'] as const;

/** CU37 (ADMIN): catálogo de recompensas con desactivación reversible y baja terminal. */
@Component({
  selector: 'app-admin-recompensas',
  standalone: true,
  imports: [ReactiveFormsModule, DecimalPipe],
  templateUrl: './admin-recompensas.html',
})
export class AdminRecompensas implements OnInit {
  private readonly crm = inject(CrmService);

  readonly tipos = TIPOS_RECOMPENSA;
  readonly items = signal<Recompensa[]>([]);
  readonly total = signal(0);
  readonly pagina = signal(1);
  readonly tamanoPagina = 10;
  readonly cargando = signal(false);
  readonly error = signal<string | null>(null);
  readonly aviso = signal<string | null>(null);
  readonly editandoId = signal<number | null>(null);
  readonly versionEditada = signal<number | null>(null);
  readonly guardando = signal(false);

  readonly filtroTexto = new FormControl('', { nonNullable: true });
  readonly filtroEstado = new FormControl<EstadoRecompensa | ''>('', { nonNullable: true });
  readonly filtroVencidas = new FormControl(false, { nonNullable: true });

  readonly formulario = new FormGroup({
    codigo: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(60)] }),
    nombre: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(150)] }),
    descripcion: new FormControl('', { nonNullable: true }),
    costo_puntos: new FormControl<number>(1, { nonNullable: true, validators: [Validators.required, Validators.min(1)] }),
    tipo: new FormControl<(typeof TIPOS_RECOMPENSA)[number]>('DESCUENTO', { nonNullable: true }),
    valor: new FormControl<string>('0.00', { nonNullable: true }),
    stock_ilimitado: new FormControl(true, { nonNullable: true }),
    stock: new FormControl<number>(0, { nonNullable: true, validators: Validators.min(0) }),
    vigencia_inicio: new FormControl<string>('', { nonNullable: true, validators: Validators.required }),
    vigencia_fin: new FormControl<string>('', { nonNullable: true }),
    estado: new FormControl<EstadoRecompensa>('ACTIVA', { nonNullable: true }),
  });

  ngOnInit(): void {
    this.cargar(1);
  }

  cargar(pagina = 1): void {
    this.cargando.set(true);
    this.error.set(null);
    this.crm
      .listarRecompensas({
        q: this.filtroTexto.value || undefined,
        estado: this.filtroEstado.value || undefined,
        incluir_vencidas: this.filtroVencidas.value || undefined,
        page: pagina,
        page_size: this.tamanoPagina,
      })
      .subscribe({
        next: (res: Paginado<Recompensa>) => {
          this.items.set(res.items);
          this.total.set(res.total);
          this.pagina.set(res.page);
          this.cargando.set(false);
        },
        error: () => {
          this.error.set('No se pudo cargar el catálogo.');
          this.cargando.set(false);
        },
      });
  }

  abrirNueva(): void {
    this.editandoId.set(null);
    this.versionEditada.set(null);
    this.formulario.reset({
      codigo: '',
      nombre: '',
      descripcion: '',
      costo_puntos: 1,
      tipo: 'DESCUENTO',
      valor: '0.00',
      stock_ilimitado: true,
      stock: 0,
      vigencia_inicio: '',
      vigencia_fin: '',
      estado: 'ACTIVA',
    });
    this.aviso.set(null);
  }

  editar(recompensa: Recompensa): void {
    this.editandoId.set(recompensa.id_recompensa);
    this.versionEditada.set(recompensa.version);
    this.formulario.reset({
      codigo: recompensa.codigo,
      nombre: recompensa.nombre,
      descripcion: recompensa.descripcion ?? '',
      costo_puntos: recompensa.costo_puntos,
      tipo: (TIPOS_RECOMPENSA as readonly string[]).includes(recompensa.tipo)
        ? (recompensa.tipo as (typeof TIPOS_RECOMPENSA)[number])
        : 'DESCUENTO',
      valor: recompensa.valor ?? '0.00',
      stock_ilimitado: recompensa.stock === null,
      stock: recompensa.stock ?? 0,
      vigencia_inicio: recompensa.vigencia_inicio,
      vigencia_fin: recompensa.vigencia_fin ?? '',
      estado: recompensa.estado,
    });
    this.aviso.set(null);
  }

  guardar(): void {
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }
    const valores = this.formulario.getRawValue();
    this.guardando.set(true);
    this.aviso.set(null);
    this.error.set(null);

    const alTerminar = {
      next: () => {
        this.guardando.set(false);
        this.aviso.set(this.editandoId() ? 'Recompensa actualizada.' : 'Recompensa creada.');
        this.abrirNueva();
        this.cargar(1);
      },
      error: (err: unknown) => {
        this.guardando.set(false);
        const codigo = codigoDeError(err);
        this.error.set(codigo ? MENSAJES_CODIGO[codigo] ?? `Error: ${codigo}` : 'No se pudo guardar la recompensa.');
      },
    };

    const descripcion = valores.descripcion || null;
    const valor = valores.valor || null;
    const stock = valores.stock_ilimitado ? null : valores.stock;

    if (this.editandoId() !== null && this.versionEditada() !== null) {
      this.crm
        .actualizarRecompensa(this.editandoId()!, {
          version: this.versionEditada()!,
          nombre: valores.nombre,
          descripcion,
          costo_puntos: valores.costo_puntos,
          tipo: valores.tipo,
          valor,
          stock,
          vigencia_inicio: valores.vigencia_inicio,
          vigencia_fin: valores.vigencia_fin || null,
          estado: valores.estado,
        })
        .subscribe(alTerminar);
    } else {
      this.crm
        .crearRecompensa({
          codigo: valores.codigo,
          nombre: valores.nombre,
          descripcion,
          costo_puntos: valores.costo_puntos,
          tipo: valores.tipo,
          valor,
          stock,
          vigencia_inicio: valores.vigencia_inicio,
          vigencia_fin: valores.vigencia_fin || null,
        })
        .subscribe(alTerminar);
    }
  }

  desactivar(recompensa: Recompensa): void {
    this.crm.desactivarRecompensa(recompensa.id_recompensa).subscribe({
      next: () => {
        this.aviso.set('Recompensa desactivada (reversible).');
        this.cargar(this.pagina());
      },
      error: () => this.error.set('No se pudo desactivar la recompensa.'),
    });
  }

  darBaja(recompensa: Recompensa): void {
    if (!confirm(`¿Dar de baja "${recompensa.nombre}"? La baja es terminal.`)) {
      return;
    }
    this.crm.darBajaRecompensa(recompensa.id_recompensa).subscribe({
      next: () => {
        this.aviso.set('Recompensa dada de baja.');
        this.cargar(this.pagina());
      },
      error: () => this.error.set('No se pudo dar de baja la recompensa.'),
    });
  }
}
