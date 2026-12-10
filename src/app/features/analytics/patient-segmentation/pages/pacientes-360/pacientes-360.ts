import { Component, OnInit, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { codigoDeError } from '../../../loyalty/services/crm.service';
import { Paciente360 } from '../../models/segmentacion.models';
import { SegmentacionService } from '../../services/segmentacion.service';

const MENSAJES_CODIGO: Record<string, string> = {
  PACIENTE_NO_ENCONTRADO: 'El paciente no existe o pertenece a otra clínica.',
};

/** CU38 (crm:read): vista administrativa Paciente 360 (métricas sin datos clínicos). */
@Component({
  selector: 'app-pacientes-360',
  standalone: true,
  imports: [ReactiveFormsModule, DecimalPipe],
  templateUrl: './pacientes-360.html',
})
export class Pacientes360 implements OnInit {
  private readonly servicio = inject(SegmentacionService);

  readonly items = signal<Paciente360[]>([]);
  readonly total = signal(0);
  readonly pagina = signal(1);
  readonly tamanoPagina = 10;
  readonly cargando = signal(false);
  readonly error = signal<string | null>(null);
  readonly detalle = signal<Paciente360 | null>(null);
  readonly detalleError = signal<string | null>(null);

  readonly filtroQ = new FormControl<string>('', { nonNullable: true });

  ngOnInit(): void {
    this.cargar(1);
  }

  cargar(pagina = 1): void {
    this.cargando.set(true);
    this.error.set(null);
    this.servicio
      .listarPacientes({ q: this.filtroQ.value || undefined, page: pagina, page_size: this.tamanoPagina })
      .subscribe({
        next: (res) => {
          this.items.set(res.items);
          this.total.set(res.total);
          this.pagina.set(res.page);
          this.cargando.set(false);
        },
        error: () => {
          this.error.set('No se pudo cargar el listado de pacientes.');
          this.cargando.set(false);
        },
      });
  }

  verDetalle(idPaciente: number): void {
    this.detalleError.set(null);
    this.servicio.obtenerPaciente(idPaciente).subscribe({
      next: (res: Paciente360) => this.detalle.set(res),
      error: (err: unknown) => {
        const codigo = codigoDeError(err);
        this.detalleError.set(codigo ? MENSAJES_CODIGO[codigo] ?? `Error: ${codigo}` : 'No se pudo cargar el detalle.');
      },
    });
  }

  cerrarDetalle(): void {
    this.detalle.set(null);
    this.detalleError.set(null);
  }

  adherenciaTexto(paciente: Paciente360): string {
    if (!paciente.adherencia.disponible) {
      return paciente.adherencia.causa ?? 'SIN_DATOS';
    }
    return `${paciente.adherencia.valor} %`;
  }
}
