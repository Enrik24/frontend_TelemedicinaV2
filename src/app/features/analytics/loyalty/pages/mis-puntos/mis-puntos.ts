import { Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Paginado } from '../../models/loyalty.models';
import { CuentaPuntos, MovimientoPuntos, TipoMovimiento, TIPOS_MOVIMIENTO } from '../../models/loyalty.models';
import { CrmService } from '../../services/crm.service';

/** CU37 (PACIENTE): cuenta propia (saldo, total, nivel) y movimientos. */
@Component({
  selector: 'app-mis-puntos',
  standalone: true,
  imports: [DatePipe, DecimalPipe, RouterLink],
  templateUrl: './mis-puntos.html',
})
export class MisPuntos implements OnInit {
  private readonly crm = inject(CrmService);

  readonly tipos = TIPOS_MOVIMIENTO;
  readonly cuenta = signal<CuentaPuntos | null>(null);
  readonly movimientos = signal<MovimientoPuntos[]>([]);
  readonly filtroTipo = signal<TipoMovimiento | ''>('');
  readonly pagina = signal(1);
  readonly total = signal(0);
  readonly tamanoPagina = 10;
  readonly cargando = signal(false);
  readonly cargandoMovimientos = signal(false);
  readonly error = signal<string | null>(null);

  ngOnInit(): void {
    this.cargarCuenta();
    this.cargarMovimientos(1);
  }

  cargarCuenta(): void {
    this.cargando.set(true);
    this.error.set(null);
    this.crm.miCuenta().subscribe({
      next: (cuenta: CuentaPuntos) => {
        this.cuenta.set(cuenta);
        this.cargando.set(false);
      },
      error: () => {
        this.error.set('No se pudo cargar tu cuenta de puntos.');
        this.cargando.set(false);
      },
    });
  }

  cargarMovimientos(pagina = 1): void {
    this.cargandoMovimientos.set(true);
    this.crm
      .misMovimientos({ tipo: this.filtroTipo() || undefined, page: pagina, page_size: this.tamanoPagina })
      .subscribe({
        next: (res: Paginado<MovimientoPuntos>) => {
          this.movimientos.set(res.items);
          this.total.set(res.total);
          this.pagina.set(res.page);
          this.cargandoMovimientos.set(false);
        },
        error: () => {
          this.error.set('No se pudieron cargar tus movimientos.');
          this.cargandoMovimientos.set(false);
        },
      });
  }
}
