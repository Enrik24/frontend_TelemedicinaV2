import { Component, OnInit, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { codigoDeErrorCampanias } from '../../services/campanias.service';
import {
  CANALES,
  Campania,
  CanalCampania,
  ESTADOS_CAMPANIA,
  EstadoCampania,
  Plantilla,
  ResultadoEnvio,
} from '../../models/campanias.models';
import { CampaniasService } from '../../services/campanias.service';
import { Segmento } from '../../../patient-segmentation/models/segmentacion.models';
import { SegmentacionService } from '../../../patient-segmentation/services/segmentacion.service';

const MENSAJES_CODIGO: Record<string, string> = {
  CAMPANIA_DESACTUALIZADA: 'La campaña fue modificada por otra persona; recargue e intente de nuevo.',
  SEGMENTO_NO_ENCONTRADO: 'El segmento indicado no existe o pertenece a otra clínica.',
  PLANTILLA_INACTIVA: 'La plantilla indicada no está activa en la clínica.',
  FECHA_INVALIDA: 'Las fechas de la programación no son válidas (inicio futuro y fin posterior al inicio).',
  CAMPANIA_NO_ENVIABLE: 'La campaña no está en un estado que permita esta operación.',
  ENTREGA_NO_REINTENTABLE: 'No hay entregas reintentables (FALLIDO con reintentos disponibles).',
};

/** CU38 (campaigns:manage): ciclo de vida de campañas sobre segmentos y plantillas. */
@Component({
  selector: 'app-campanias',
  standalone: true,
  imports: [ReactiveFormsModule, DecimalPipe],
  templateUrl: './campanias.html',
})
export class Campanias implements OnInit {
  private readonly servicio = inject(CampaniasService);
  private readonly segmentos = inject(SegmentacionService);

  readonly canales = CANALES;
  readonly estados = ESTADOS_CAMPANIA;

  readonly items = signal<Campania[]>([]);
  readonly total = signal(0);
  readonly pagina = signal(1);
  readonly tamanoPagina = 10;
  readonly cargando = signal(false);
  readonly error = signal<string | null>(null);
  readonly aviso = signal<string | null>(null);
  readonly editandoId = signal<number | null>(null);
  readonly versionEditada = signal<number | null>(null);
  readonly guardando = signal(false);
  readonly resultadoEnvio = signal<{ id: number; datos: ResultadoEnvio } | null>(null);
  readonly segmentosLista = signal<Segmento[]>([]);
  readonly plantillasLista = signal<Plantilla[]>([]);

  readonly filtroEstado = new FormControl<EstadoCampania | ''>('', { nonNullable: true });

  readonly formulario = new FormGroup({
    nombre: new FormControl<string>('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(120)] }),
    id_segmento: new FormControl<number | null>(null, { nonNullable: true, validators: [Validators.required, Validators.min(1)] }),
    id_plantilla: new FormControl<number | null>(null, { nonNullable: true, validators: [Validators.required, Validators.min(1)] }),
    canalPUSH: new FormControl<boolean>(true, { nonNullable: true }),
    canalEMAIL: new FormControl<boolean>(false, { nonNullable: true }),
    canalSMS: new FormControl<boolean>(false, { nonNullable: true }),
  });

  readonly programar = new FormGroup({
    fecha_inicio: new FormControl<string>('', { nonNullable: true, validators: Validators.required }),
    fecha_fin: new FormControl<string>('', { nonNullable: true }),
  });

  ngOnInit(): void {
    this.cargar(1);
    this.cargarCatalogos();
  }

  cargarCatalogos(): void {
    this.segmentos.listarSegmentos({ estado: 'ACTIVO', page: 1, page_size: 50 }).subscribe({
      next: (res) => this.segmentosLista.set(res.items),
      error: () => this.error.set('No se pudieron cargar los segmentos.'),
    });
    this.servicio.listarPlantillas({ estado: 'ACTIVA', page: 1, page_size: 50 }).subscribe({
      next: (res) => this.plantillasLista.set(res.items),
      error: () => this.error.set('No se pudieron cargar las plantillas.'),
    });
  }

  cargar(pagina = 1): void {
    this.cargando.set(true);
    this.error.set(null);
    this.servicio
      .listarCampanias({ estado: this.filtroEstado.value || undefined, page: pagina, page_size: this.tamanoPagina })
      .subscribe({
        next: (res) => {
          this.items.set(res.items);
          this.total.set(res.total);
          this.pagina.set(res.page);
          this.cargando.set(false);
        },
        error: () => {
          this.error.set('No se pudieron cargar las campañas.');
          this.cargando.set(false);
        },
      });
  }

  abrirNueva(): void {
    this.editandoId.set(null);
    this.versionEditada.set(null);
    this.formulario.reset({ nombre: '', id_segmento: null, id_plantilla: null, canalPUSH: true, canalEMAIL: false, canalSMS: false });
    this.aviso.set(null);
  }

  editar(campania: Campania): void {
    this.editandoId.set(campania.id_campania);
    this.versionEditada.set(campania.version);
    this.formulario.reset({
      nombre: campania.nombre,
      id_segmento: campania.id_segmento,
      id_plantilla: campania.id_plantilla,
      canalPUSH: campania.canales.includes('PUSH'),
      canalEMAIL: campania.canales.includes('EMAIL'),
      canalSMS: campania.canales.includes('SMS'),
    });
    this.aviso.set(null);
  }

  private canalesSeleccionados(): CanalCampania[] {
    const valores = this.formulario.getRawValue();
    const seleccion: Record<CanalCampania, boolean> = {
      PUSH: valores.canalPUSH,
      EMAIL: valores.canalEMAIL,
      SMS: valores.canalSMS,
    };
    return this.canales.filter((canal) => seleccion[canal]);
  }

  guardar(): void {
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }
    const valores = this.formulario.getRawValue();
    const canales = this.canalesSeleccionados();
    if (canales.length === 0) {
      this.error.set('Seleccione al menos un canal.');
      return;
    }
    this.guardando.set(true);
    this.aviso.set(null);
    this.error.set(null);

    const alTerminar = {
      next: () => {
        this.guardando.set(false);
        this.aviso.set(this.editandoId() ? 'Campaña actualizada.' : 'Campaña creada como BORRADOR.');
        this.abrirNueva();
        this.cargar(1);
      },
      error: (err: unknown) => {
        this.guardando.set(false);
        const codigo = codigoDeErrorCampanias(err);
        this.error.set(codigo ? MENSAJES_CODIGO[codigo] ?? `Error: ${codigo}` : 'No se pudo guardar la campaña.');
      },
    };

    const cuerpo = {
      nombre: valores.nombre,
      id_segmento: valores.id_segmento!,
      id_plantilla: valores.id_plantilla!,
      canales,
    };

    if (this.editandoId() !== null && this.versionEditada() !== null) {
      this.servicio.actualizarCampania(this.editandoId()!, { version: this.versionEditada()!, ...cuerpo }).subscribe(alTerminar);
    } else {
      this.servicio.crearCampania(cuerpo).subscribe(alTerminar);
    }
  }

  programarCampania(campania: Campania): void {
    if (this.programar.controls.fecha_inicio.value === '') {
      this.programar.controls.fecha_inicio.markAsTouched();
      return;
    }
    const valores = this.programar.getRawValue();
    this.error.set(null);
    this.servicio
      .programarCampania(campania.id_campania, {
        fecha_inicio: valores.fecha_inicio,
        fecha_fin: valores.fecha_fin || null,
      })
      .subscribe({
        next: () => {
          this.aviso.set(`Campaña #${campania.id_campania} PROGRAMADA.`);
          this.cargar(this.pagina());
        },
        error: (err: unknown) => {
          const codigo = codigoDeErrorCampanias(err);
          this.error.set(codigo ? MENSAJES_CODIGO[codigo] ?? `Error: ${codigo}` : 'No se pudo programar la campaña.');
        },
      });
  }

  enviar(campania: Campania): void {
    this.error.set(null);
    this.aviso.set(null);
    this.servicio.enviarCampania(campania.id_campania).subscribe({
      next: (datos: ResultadoEnvio) => {
        this.resultadoEnvio.set({ id: campania.id_campania, datos });
        this.cargar(this.pagina());
      },
      error: (err: unknown) => {
        const codigo = codigoDeErrorCampanias(err);
        this.error.set(codigo ? MENSAJES_CODIGO[codigo] ?? `Error: ${codigo}` : 'No se pudo iniciar el envío.');
      },
    });
  }

  cancelar(campania: Campania): void {
    this.error.set(null);
    this.servicio.cancelarCampania(campania.id_campania).subscribe({
      next: () => {
        this.aviso.set(`Campaña #${campania.id_campania} CANCELADA; envíos pendientes se omiten.`);
        this.cargar(this.pagina());
      },
      error: (err: unknown) => {
        const codigo = codigoDeErrorCampanias(err);
        this.error.set(codigo ? MENSAJES_CODIGO[codigo] ?? `Error: ${codigo}` : 'No se pudo cancelar la campaña.');
      },
    });
  }

  reintentar(campania: Campania): void {
    this.error.set(null);
    this.servicio.reintentarEnvios(campania.id_campania).subscribe({
      next: (res) => {
        this.aviso.set(`Reintentadas ${res.total} entrega(s) de la campaña #${campania.id_campania}.`);
        this.cargar(this.pagina());
      },
      error: (err: unknown) => {
        const codigo = codigoDeErrorCampanias(err);
        this.error.set(codigo ? MENSAJES_CODIGO[codigo] ?? `Error: ${codigo}` : 'No se pudo reintentar.');
      },
    });
  }
}
