import { Component, OnInit, inject, signal } from '@angular/core';
import { DecimalPipe, JsonPipe } from '@angular/common';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { codigoDeErrorCampanias } from '../../services/campanias.service';
import {
  CANALES,
  CanalCampania,
  Envio,
  ESTADOS_ENVIO,
  EstadoEnvio,
} from '../../models/campanias.models';
import { CampaniasService } from '../../services/campanias.service';

const MENSAJES_CODIGO: Record<string, string> = {
  ENVIO_NO_ENCONTRADO: 'La entrega no existe o pertenece a otra clínica.',
  ENTREGA_NO_RECONCILIABLE: 'Solo se reconcilian entregas en CONFIRMACION_PENDIENTE.',
};

/** CU38 (campaigns:manage): entregas de campañas, intentos y conciliación manual. */
@Component({
  selector: 'app-envios',
  standalone: true,
  imports: [ReactiveFormsModule, DecimalPipe, JsonPipe],
  templateUrl: './envios.html',
})
export class Envios implements OnInit {
  private readonly servicio = inject(CampaniasService);

  readonly canales = CANALES;
  readonly estados = ESTADOS_ENVIO;

  readonly items = signal<Envio[]>([]);
  readonly total = signal(0);
  readonly pagina = signal(1);
  readonly tamanoPagina = 20;
  readonly cargando = signal(false);
  readonly error = signal<string | null>(null);
  readonly aviso = signal<string | null>(null);
  readonly detalle = signal<Envio | null>(null);

  readonly filtroCampania = new FormControl<number | null>(null, { nonNullable: true });
  readonly filtroCanal = new FormControl<CanalCampania | ''>('', { nonNullable: true });
  readonly filtroEstado = new FormControl<EstadoEnvio | ''>('', { nonNullable: true });
  readonly filtroModo = new FormControl<'REAL' | 'SIMULADA' | ''>('', { nonNullable: true });

  readonly reconciliar = new FormGroup({
    resultado: new FormControl<'ACEPTADO' | 'RECHAZADO'>('ACEPTADO', { nonNullable: true, validators: Validators.required }),
    evidencia: new FormControl<string>('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(400)] }),
  });

  ngOnInit(): void {
    this.cargar(1);
  }

  cargar(pagina = 1): void {
    const idCampania = this.filtroCampania.value;
    this.cargando.set(true);
    this.error.set(null);
    this.servicio
      .listarEnvios({
        id_campania: idCampania && idCampania > 0 ? idCampania : undefined,
        canal: this.filtroCanal.value || undefined,
        estado: this.filtroEstado.value || undefined,
        modo_entrega: this.filtroModo.value || undefined,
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
          this.error.set('No se pudieron cargar las entregas.');
          this.cargando.set(false);
        },
      });
  }

  verDetalle(envio: Envio): void {
    this.error.set(null);
    this.servicio.obtenerEnvio(envio.id_envio).subscribe({
      next: (res: Envio) => this.detalle.set(res),
      error: (err: unknown) => {
        const codigo = codigoDeErrorCampanias(err);
        this.error.set(codigo ? MENSAJES_CODIGO[codigo] ?? `Error: ${codigo}` : 'No se pudo cargar la entrega.');
      },
    });
  }

  cerrarDetalle(): void {
    this.detalle.set(null);
    this.reconciliar.reset({ resultado: 'ACEPTADO', evidencia: '' });
  }

  reconciliarEnvio(): void {
    const envio = this.detalle();
    if (envio === null) {
      return;
    }
    if (this.reconciliar.invalid) {
      this.reconciliar.markAllAsTouched();
      return;
    }
    const valores = this.reconciliar.getRawValue();
    this.error.set(null);
    this.servicio
      .reconciliarEnvio(envio.id_envio, { resultado: valores.resultado, evidencia: valores.evidencia })
      .subscribe({
        next: (res: Envio) => {
          this.detalle.set(res);
          this.aviso.set(
            res.estado === 'ENVIADO'
              ? 'Entrega marcada ENVIADO con evidencia del proveedor.'
              : 'Entrega marcada FALLIDO (no reintentable desde conciliación).',
          );
          this.cargar(this.pagina());
        },
        error: (err: unknown) => {
          const codigo = codigoDeErrorCampanias(err);
          this.error.set(codigo ? MENSAJES_CODIGO[codigo] ?? `Error: ${codigo}` : 'No se pudo reconciliar la entrega.');
        },
      });
  }
}
