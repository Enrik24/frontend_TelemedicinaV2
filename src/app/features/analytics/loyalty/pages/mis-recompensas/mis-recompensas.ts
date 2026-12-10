import { Component, OnInit, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { DecimalPipe } from '@angular/common';
import { codigoDeError } from '../../services/crm.service';
import { Paginado, Recompensa } from '../../models/loyalty.models';
import { CrmService } from '../../services/crm.service';

const MENSAJES_CODIGO: Record<string, string> = {
  SALDO_INSUFICIENTE: 'No tienes saldo suficiente para esta recompensa.',
  RECOMPENSA_SIN_STOCK: 'La recompensa se agotó.',
  RECOMPENSA_NO_DISPONIBLE: 'La recompensa ya no está disponible.',
  IDEMPOTENCY_KEY_REUTILIZADA: 'Conflicto de reintentos; vuelve a intentar el canje.',
  PACIENTE_NO_ENCONTRADO: 'No hay un perfil de paciente vinculado en esta clínica.',
};

function nuevaClaveIdempotencia(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `canje-${Date.now()}-${Math.floor(Math.random() * 1e9)}`;
}

/** CU37 (PACIENTE): catálogo vigente y canje con Idempotency-Key. */
@Component({
  selector: 'app-mis-recompensas',
  standalone: true,
  imports: [DecimalPipe],
  templateUrl: './mis-recompensas.html',
})
export class MisRecompensas implements OnInit {
  private readonly crm = inject(CrmService);
  private readonly router = inject(Router);

  readonly items = signal<Recompensa[]>([]);
  readonly total = signal(0);
  readonly pagina = signal(1);
  readonly tamanoPagina = 12;
  readonly cargando = signal(false);
  readonly canjeandoId = signal<number | null>(null);
  readonly error = signal<string | null>(null);
  readonly aviso = signal<string | null>(null);

  ngOnInit(): void {
    this.cargar(1);
  }

  cargar(pagina = 1): void {
    this.cargando.set(true);
    this.error.set(null);
    this.crm
      .listarRecompensas({ page: pagina, page_size: this.tamanoPagina })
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

  canjear(recompensa: Recompensa): void {
    this.canjeandoId.set(recompensa.id_recompensa);
    this.error.set(null);
    this.aviso.set(null);
    this.crm.canjear(recompensa.id_recompensa, nuevaClaveIdempotencia()).subscribe({
      next: (cupon) => {
        this.canjeandoId.set(null);
        this.aviso.set(`¡Canje exitoso! Tu cupón ${cupon.codigo_cupon} está en "Mis cupones".`);
        this.cargar(this.pagina());
      },
      error: (err: unknown) => {
        this.canjeandoId.set(null);
        const codigo = codigoDeError(err);
        const mensaje = codigo
          ? MENSAJES_CODIGO[codigo] ?? `No se pudo canjear: ${codigo}`
          : 'No se pudo canjear la recompensa.';
        this.cargar(this.pagina());
        this.error.set(mensaje);
      },
    });
  }

  verMisCupones(): void {
    void this.router.navigate(['/mis-cupones']);
  }
}
