import { Component, OnInit, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { codigoDeErrorCampanias } from '../../services/campanias.service';
import {
  CANALES,
  CanalCampania,
  ConsentimientosPaciente,
} from '../../models/campanias.models';
import { CampaniasService } from '../../services/campanias.service';

const MENSAJES_CODIGO: Record<string, string> = {
  PACIENTE_NO_ENCONTRADO: 'El paciente no existe o pertenece a otra clínica.',
  IDEMPOTENCY_KEY_REUTILIZADA: 'La clave de idempotencia fue usada con evidencia distinta; genere una nueva.',
  CONSENTIMIENTO_EVIDENCIA_REQUERIDA: 'La evidencia de consentimiento es obligatoria.',
};

/** CU38 (crm:read/write): consentimiento comercial por canal, con evidencia e idempotencia. */
@Component({
  selector: 'app-consentimientos',
  standalone: true,
  imports: [ReactiveFormsModule],
  templateUrl: './consentimientos.html',
})
export class Consentimientos implements OnInit {
  private readonly servicio = inject(CampaniasService);

  readonly canales = CANALES;
  readonly cargando = signal(false);
  readonly error = signal<string | null>(null);
  readonly aviso = signal<string | null>(null);
  readonly resultado = signal<ConsentimientosPaciente | null>(null);

  readonly formulario = new FormGroup({
    id_paciente: new FormControl<number | null>(null, { nonNullable: true, validators: [Validators.required, Validators.min(1)] }),
    canal: new FormControl<CanalCampania>('PUSH', { nonNullable: true, validators: Validators.required }),
    otorgado: new FormControl<boolean>(true, { nonNullable: true, validators: Validators.required }),
    origen: new FormControl<string>('WEB', { nonNullable: true, validators: [Validators.required, Validators.maxLength(60)] }),
    version_texto: new FormControl<string>('v1', { nonNullable: true, validators: [Validators.required, Validators.maxLength(30)] }),
    evidencia: new FormControl<string>('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(400)] }),
  });

  ngOnInit(): void {
    // Sin consulta inicial: el paciente se consulta explícitamente.
  }

  consultar(): void {
    const idPaciente = this.formulario.controls.id_paciente.value;
    if (idPaciente === null || idPaciente <= 0) {
      this.formulario.controls.id_paciente.markAsTouched();
      return;
    }
    this.cargando.set(true);
    this.error.set(null);
    this.servicio.consentimientosDePaciente(idPaciente).subscribe({
      next: (res: ConsentimientosPaciente) => {
        this.resultado.set(res);
        this.cargando.set(false);
      },
      error: (err: unknown) => {
        const codigo = codigoDeErrorCampanias(err);
        this.error.set(codigo ? MENSAJES_CODIGO[codigo] ?? `Error: ${codigo}` : 'No se pudo consultar el consentimiento.');
        this.cargando.set(false);
      },
    });
  }

  guardar(): void {
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }
    const valores = this.formulario.getRawValue();
    const idPaciente = valores.id_paciente!;
    const canal = valores.canal;
    const clave = crypto.randomUUID();
    this.error.set(null);
    this.aviso.set(null);
    this.servicio
      .registrarConsentimiento(
        idPaciente,
        canal,
        {
          otorgado: valores.otorgado,
          origen: valores.origen,
          version_texto: valores.version_texto,
          evidencia: valores.evidencia,
        },
        clave,
      )
      .subscribe({
        next: () => {
          this.aviso.set(`Consentimiento ${canal} registrado (Idempotency-Key ${clave}).`);
          this.consultar();
        },
        error: (err: unknown) => {
          const codigo = codigoDeErrorCampanias(err);
          this.error.set(codigo ? MENSAJES_CODIGO[codigo] ?? `Error: ${codigo}` : 'No se pudo registrar el consentimiento.');
        },
      });
  }
}
