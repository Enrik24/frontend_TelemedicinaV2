import { Component, OnInit, inject, signal } from '@angular/core';
import { DecimalPipe, JsonPipe } from '@angular/common';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { codigoDeError } from '../../../loyalty/services/crm.service';
import {
  CAMPOS_REGLA,
  CampoRegla,
  CondicionReglaSegmento,
  ESTADOS_SEGMENTO,
  EstadoSegmento,
  MiembroSegmento,
  OPERADORES_REGLA,
  OperadorRegla,
  Recalculo,
  Segmento,
  TIPOS_SEGMENTO,
  TipoSegmento,
} from '../../models/segmentacion.models';
import { SegmentacionService } from '../../services/segmentacion.service';

const MENSAJES_CODIGO: Record<string, string> = {
  SEGMENTO_DESACTUALIZADO: 'El segmento fue modificado por otra persona; recargue e intente de nuevo.',
  SEGMENTO_NOMBRE_DUPLICADO: 'Ya existe un segmento con ese nombre en la clínica.',
  REGLA_INVALIDA: 'Las reglas dinámicas no cumplen el formato cerrado (campo/operador/valor).',
};

interface FilaRegla {
  campo: CampoRegla;
  operador: OperadorRegla;
  valor: string;
}

/** CU38 (crm:read/write): segmentos estáticos y dinámicos con membresías y recalculos. */
@Component({
  selector: 'app-segmentos',
  standalone: true,
  imports: [ReactiveFormsModule, DecimalPipe, JsonPipe],
  templateUrl: './segmentos.html',
})
export class Segmentos implements OnInit {
  private readonly servicio = inject(SegmentacionService);

  readonly campos = CAMPOS_REGLA;
  readonly operadores = OPERADORES_REGLA;
  readonly tipos = TIPOS_SEGMENTO;
  readonly estados = ESTADOS_SEGMENTO;

  readonly items = signal<Segmento[]>([]);
  readonly total = signal(0);
  readonly pagina = signal(1);
  readonly tamanoPagina = 10;
  readonly cargando = signal(false);
  readonly error = signal<string | null>(null);
  readonly aviso = signal<string | null>(null);

  readonly editandoId = signal<number | null>(null);
  readonly versionEditada = signal<number | null>(null);
  readonly filas = signal<FilaRegla[]>([]);
  readonly guardando = signal(false);

  readonly filtroEstado = new FormControl<EstadoSegmento | ''>('', { nonNullable: true });
  readonly filtroTipo = new FormControl<TipoSegmento | ''>('', { nonNullable: true });

  readonly formulario = new FormGroup({
    nombre: new FormControl<string>('', { nonNullable: true, validators: Validators.required }),
    tipo: new FormControl<TipoSegmento>('ESTATICO', { nonNullable: true, validators: Validators.required }),
    estado: new FormControl<EstadoSegmento>('ACTIVO', { nonNullable: true }),
  });

  // Panel de membresías y recalculos del segmento seleccionado.
  readonly segmentoSeleccionado = signal<Segmento | null>(null);
  readonly miembros = signal<MiembroSegmento[]>([]);
  readonly recalculos = signal<Recalculo[]>([]);
  readonly recalcular = signal(false);
  readonly nuevoMiembro = new FormControl<number | null>(null, { nonNullable: true });

  ngOnInit(): void {
    this.cargar(1);
  }

  get tipoSeleccionado(): TipoSegmento {
    return this.formulario.controls.tipo.value;
  }

  cargar(pagina = 1): void {
    this.cargando.set(true);
    this.error.set(null);
    this.servicio
      .listarSegmentos({
        estado: this.filtroEstado.value || undefined,
        tipo: this.filtroTipo.value || undefined,
        page: pagina,
        page_size: this.tamanoPagina,
      })
      .subscribe({
        next: (res) => {
          this.items.set(res.items);
          this.total.set(res.total);
          this.pagina.set(res.page);
          this.cargando.set(false);
        },
        error: () => {
          this.error.set('No se pudieron cargar los segmentos.');
          this.cargando.set(false);
        },
      });
  }

  abrirNuevo(): void {
    this.editandoId.set(null);
    this.versionEditada.set(null);
    this.filas.set([]);
    this.formulario.reset({ nombre: '', tipo: 'ESTATICO', estado: 'ACTIVO' });
    this.aviso.set(null);
  }

  editar(segmento: Segmento): void {
    this.editandoId.set(segmento.id_segmento);
    this.versionEditada.set(segmento.version);
    this.formulario.reset({ nombre: segmento.nombre, tipo: segmento.tipo, estado: segmento.estado });
    this.filas.set(
      (segmento.reglas?.condiciones ?? []).map((c: CondicionReglaSegmento) => ({
        campo: c.campo,
        operador: c.operador,
        valor: Array.isArray(c.valor) ? c.valor.join(', ') : String(c.valor),
      })),
    );
    this.aviso.set(null);
  }

  agregarFila(): void {
    this.filas.update((prev) => [...prev, { campo: 'recencia_dias', operador: 'lte', valor: '' }]);
  }

  quitarFila(indice: number): void {
    this.filas.update((prev) => prev.filter((_, i) => i !== indice));
  }

  private construirReglas(): { reglas: Segmento['reglas'] | null } {
    if (this.formulario.controls.tipo.value !== 'DINAMICO') {
      return { reglas: null };
    }
    const condiciones: CondicionReglaSegmento[] = [];
    for (const fila of this.filas()) {
      const texto = fila.valor.trim();
      if (fila.operador === 'in') {
        const partes = texto
          .split(',')
          .map((p) => p.trim())
          .filter((p) => p !== '');
        condiciones.push({
          campo: fila.campo,
          operador: 'in',
          valor: this.camposNumericos(fila.campo) ? partes.map((p) => Number(p)) : partes,
        });
      } else if (fila.operador === 'between') {
        const [desde, hasta] = texto.split(',').map((p) => Number(p.trim()));
        condiciones.push({ campo: fila.campo, operador: 'between', valor: [desde, hasta] });
      } else if (this.camposNumericos(fila.campo)) {
        condiciones.push({ campo: fila.campo, operador: fila.operador, valor: Number(texto) });
      } else {
        condiciones.push({ campo: fila.campo, operador: fila.operador, valor: texto });
      }
    }
    return { reglas: { condiciones } };
  }

  /** Campos numéricos de reglas; modalidad y adherencia se tratan por operador. */
  private camposNumericos(campo: CampoRegla): boolean {
    return (
      campo === 'recencia_dias' ||
      campo === 'frecuencia_6m' ||
      campo === 'frecuencia_12m' ||
      campo === 'monto_pagado' ||
      campo === 'id_especialidad'
    );
  }

  guardar(): void {
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }
    const valores = this.formulario.getRawValue();
    const { reglas } = this.construirReglas();
    this.guardando.set(true);
    this.aviso.set(null);
    this.error.set(null);

    const alTerminar = {
      next: () => {
        this.guardando.set(false);
        this.aviso.set(this.editandoId() ? 'Segmento actualizado.' : 'Segmento creado.');
        this.abrirNuevo();
        this.cargar(1);
      },
      error: (err: unknown) => {
        this.guardando.set(false);
        const codigo = codigoDeError(err);
        this.error.set(codigo ? MENSAJES_CODIGO[codigo] ?? `Error: ${codigo}` : 'No se pudo guardar el segmento.');
      },
    };

    if (this.editandoId() !== null && this.versionEditada() !== null) {
      this.servicio
        .actualizarSegmento(this.editandoId()!, {
          version: this.versionEditada()!,
          nombre: valores.nombre,
          reglas,
          estado: valores.estado,
        })
        .subscribe(alTerminar);
    } else {
      this.servicio.crearSegmento({ nombre: valores.nombre, tipo: valores.tipo, reglas }).subscribe(alTerminar);
    }
  }

  seleccionar(segmento: Segmento): void {
    this.segmentoSeleccionado.set(segmento);
    this.miembros.set([]);
    this.recalculos.set([]);
    this.cargarMiembros(segmento.id_segmento);
    if (segmento.tipo === 'DINAMICO') {
      this.cargarRecalculos(segmento.id_segmento);
    }
  }

  private cargarMiembros(idSegmento: number): void {
    this.servicio.listarMiembros(idSegmento, 1, 50).subscribe({
      next: (res) => this.miembros.set(res.items),
      error: () => this.error.set('No se pudieron cargar los miembros.'),
    });
  }

  private cargarRecalculos(idSegmento: number): void {
    this.servicio.listarRecalculos(idSegmento, 1, 20).subscribe({
      next: (res) => this.recalculos.set(res.items),
      error: () => this.error.set('No se pudo cargar el historial de recalculos.'),
    });
  }

  recalcularSegmento(): void {
    const segmento = this.segmentoSeleccionado();
    if (segmento === null) {
      return;
    }
    this.recalcular.set(true);
    this.error.set(null);
    this.servicio.recalcularSegmento(segmento.id_segmento).subscribe({
      next: () => {
        this.recalcular.set(false);
        this.aviso.set('Recalculo registrado.');
        this.cargarMiembros(segmento.id_segmento);
        this.cargarRecalculos(segmento.id_segmento);
        this.cargar(this.pagina());
      },
      error: (err: unknown) => {
        this.recalcular.set(false);
        const codigo = codigoDeError(err);
        this.error.set(codigo ? MENSAJES_CODIGO[codigo] ?? `Error: ${codigo}` : 'No se pudo recalcular el segmento.');
      },
    });
  }

  agregarMiembro(): void {
    const segmento = this.segmentoSeleccionado();
    const idPaciente = this.nuevoMiembro.value;
    if (segmento === null || idPaciente === null || idPaciente <= 0) {
      return;
    }
    this.servicio.agregarMiembro(segmento.id_segmento, idPaciente).subscribe({
      next: () => {
        this.aviso.set(`Paciente #${idPaciente} agregado.`);
        this.nuevoMiembro.setValue(null);
        this.cargarMiembros(segmento.id_segmento);
      },
      error: (err: unknown) => {
        const codigo = codigoDeError(err);
        this.error.set(codigo ? MENSAJES_CODIGO[codigo] ?? `Error: ${codigo}` : 'No se pudo agregar el miembro.');
      },
    });
  }

  retirarMiembro(idPaciente: number): void {
    const segmento = this.segmentoSeleccionado();
    if (segmento === null) {
      return;
    }
    this.servicio.retirarMiembro(segmento.id_segmento, idPaciente).subscribe({
      next: () => {
        this.miembros.update((prev) => prev.filter((m) => m.id_paciente !== idPaciente));
        this.aviso.set(`Paciente #${idPaciente} retirado.`);
      },
      error: () => this.error.set('No se pudo retirar el miembro.'),
    });
  }
}
