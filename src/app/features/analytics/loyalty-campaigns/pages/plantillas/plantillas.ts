import { Component, OnInit, inject, signal } from '@angular/core';
import { DecimalPipe, JsonPipe } from '@angular/common';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { codigoDeErrorCampanias } from '../../services/campanias.service';
import { Plantilla, PlantillaPayload } from '../../models/campanias.models';
import { CampaniasService } from '../../services/campanias.service';

const MENSAJES_CODIGO: Record<string, string> = {
  PLANTILLA_NOMBRE_DUPLICADO: 'Ya existe una plantilla con ese nombre en la clínica.',
  PLANTILLA_DESACTUALIZADA: 'La plantilla fue modificada por otra persona; recargue e intente de nuevo.',
  PLANTILLA_VARIABLE_INVALIDA: 'La plantilla usa variables fuera de la lista blanca o sintaxis inválida.',
  PLANTILLA_CONTENIDO_SENSIBLE: 'La plantilla menciona términos clínicos no permitidos.',
};

/** CU38 (campaigns:manage): plantillas con variables de lista blanca y vista previa sintética. */
@Component({
  selector: 'app-plantillas',
  standalone: true,
  imports: [ReactiveFormsModule, DecimalPipe, JsonPipe],
  templateUrl: './plantillas.html',
})
export class Plantillas implements OnInit {
  private readonly servicio = inject(CampaniasService);

  readonly items = signal<Plantilla[]>([]);
  readonly total = signal(0);
  readonly pagina = signal(1);
  readonly tamanoPagina = 10;
  readonly cargando = signal(false);
  readonly error = signal<string | null>(null);
  readonly aviso = signal<string | null>(null);
  readonly editandoId = signal<number | null>(null);
  readonly versionEditada = signal<number | null>(null);
  readonly guardando = signal(false);
  readonly vistaPrevia = signal<Plantilla | null>(null);

  readonly filtroEstado = new FormControl<'ACTIVA' | 'INACTIVA' | ''>('', { nonNullable: true });
  readonly filtroQ = new FormControl<string>('', { nonNullable: true });

  readonly formulario = new FormGroup({
    nombre: new FormControl<string>('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(120)] }),
    asunto: new FormControl<string>('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(200)] }),
    cuerpo: new FormControl<string>('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(2000)] }),
    estado: new FormControl<'ACTIVA' | 'INACTIVA'>('ACTIVA', { nonNullable: true }),
  });

  ngOnInit(): void {
    this.cargar(1);
  }

  cargar(pagina = 1): void {
    this.cargando.set(true);
    this.error.set(null);
    this.servicio
      .listarPlantillas({
        estado: this.filtroEstado.value || undefined,
        q: this.filtroQ.value || undefined,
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
          this.error.set('No se pudieron cargar las plantillas.');
          this.cargando.set(false);
        },
      });
  }

  abrirNueva(): void {
    this.editandoId.set(null);
    this.versionEditada.set(null);
    this.vistaPrevia.set(null);
    this.formulario.reset({ nombre: '', asunto: '', cuerpo: '', estado: 'ACTIVA' });
    this.aviso.set(null);
  }

  editar(plantilla: Plantilla): void {
    this.editandoId.set(plantilla.id_plantilla);
    this.versionEditada.set(plantilla.version);
    this.vistaPrevia.set(null);
    this.formulario.reset({
      nombre: plantilla.nombre,
      asunto: plantilla.asunto,
      cuerpo: plantilla.cuerpo,
      estado: plantilla.estado,
    });
    this.aviso.set(null);
  }

  verPreview(plantilla: Plantilla): void {
    this.servicio.obtenerPlantilla(plantilla.id_plantilla).subscribe({
      next: (res: Plantilla) => this.vistaPrevia.set(res),
      error: () => this.error.set('No se pudo generar la vista previa.'),
    });
  }

  guardar(): void {
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }
    const valores = this.formulario.getRawValue();
    const payload: PlantillaPayload = { nombre: valores.nombre, asunto: valores.asunto, cuerpo: valores.cuerpo };
    this.guardando.set(true);
    this.aviso.set(null);
    this.error.set(null);

    const alTerminar = {
      next: () => {
        this.guardando.set(false);
        this.aviso.set(this.editandoId() ? 'Plantilla actualizada.' : 'Plantilla creada.');
        this.abrirNueva();
        this.cargar(1);
      },
      error: (err: unknown) => {
        this.guardando.set(false);
        const codigo = codigoDeErrorCampanias(err);
        this.error.set(codigo ? MENSAJES_CODIGO[codigo] ?? `Error: ${codigo}` : 'No se pudo guardar la plantilla.');
      },
    };

    if (this.editandoId() !== null && this.versionEditada() !== null) {
      this.servicio
        .actualizarPlantilla(this.editandoId()!, {
          version: this.versionEditada()!,
          ...payload,
          estado: valores.estado,
        })
        .subscribe(alTerminar);
    } else {
      this.servicio.crearPlantilla(payload).subscribe(alTerminar);
    }
  }
}
