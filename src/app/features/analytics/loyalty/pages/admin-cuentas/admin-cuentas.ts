import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { DomSanitizer, SafeUrl } from '@angular/platform-browser';
import { codigoDeError } from '../../services/crm.service';
import {
  CuentaPuntos,
  Cupon,
  EstadoCupon,
  MovimientoPuntos,
  NivelPuntos,
  Paginado,
} from '../../models/loyalty.models';
import { CrmService } from '../../services/crm.service';

/** CU37 (ADMIN): cuentas, movimientos, canjes, anulación de cupones y QR. */
@Component({
  selector: 'app-admin-cuentas',
  standalone: true,
  imports: [DatePipe, DecimalPipe],
  templateUrl: './admin-cuentas.html',
})
export class AdminCuentas implements OnInit, OnDestroy {
  private readonly crm = inject(CrmService);
  private readonly sanitizer = inject(DomSanitizer);

  readonly niveles: NivelPuntos[] = ['BRONCE', 'PLATA', 'ORO'];
  readonly estadosCupon: EstadoCupon[] = ['ACTIVO', 'USADO', 'ANULADO', 'EXPIRADO'];

  readonly cuentas = signal<CuentaPuntos[]>([]);
  readonly cuentaSeleccionada = signal<CuentaPuntos | null>(null);
  readonly movimientos = signal<MovimientoPuntos[]>([]);
  readonly canjes = signal<Cupon[]>([]);

  readonly filtroNivelControl = signal<NivelPuntos | ''>('');
  readonly filtroPaciente = signal<string>('');

  readonly cargando = signal(false);
  readonly cargandoDetalle = signal(false);
  readonly error = signal<string | null>(null);
  readonly aviso = signal<string | null>(null);
  readonly pagina = signal(1);
  readonly total = signal(0);
  readonly tamanoPagina = 10;
  readonly qrUrl = signal<SafeUrl | null>(null);

  ngOnInit(): void {
    this.cargarCuentas(1);
  }

  ngOnDestroy(): void {
    this.liberarQr();
  }

  private liberarQr(): void {
    this.qrUrl.set(null);
  }

  cargarCuentas(pagina = 1): void {
    this.cargando.set(true);
    this.error.set(null);
    this.crm
      .listarCuentas({
        nivel: this.filtroNivelControl() || undefined,
        id_paciente: this.filtroPaciente() ? Number(this.filtroPaciente()) : undefined,
        page: pagina,
        page_size: this.tamanoPagina,
      })
      .subscribe({
        next: (res: Paginado<CuentaPuntos>) => {
          this.cuentas.set(res.items);
          this.total.set(res.total);
          this.pagina.set(res.page);
          this.cargando.set(false);
        },
        error: () => {
          this.error.set('No se pudieron cargar las cuentas.');
          this.cargando.set(false);
        },
      });
  }

  seleccionar(cuenta: CuentaPuntos): void {
    this.cuentaSeleccionada.set(cuenta);
    this.cargandoDetalle.set(true);
    this.liberarQr();
    this.crm.listarMovimientos({ id_paciente: cuenta.id_paciente, page_size: 50 }).subscribe({
      next: (res: Paginado<MovimientoPuntos>) => {
        this.movimientos.set(res.items);
        this.cargandoDetalle.set(false);
      },
      error: () => {
        this.error.set('No se pudieron cargar los movimientos.');
        this.cargandoDetalle.set(false);
      },
    });
    this.crm.listarCanjes({ id_paciente: cuenta.id_paciente, page_size: 50 }).subscribe({
      next: (res: Paginado<Cupon>) => this.canjes.set(res.items),
      error: () => this.error.set('No se pudieron cargar los canjes.'),
    });
  }

  verQr(cupon: Cupon): void {
    this.crm.qrCuponDeClinica(cupon.id_canje).subscribe({
      next: (blob: Blob) => {
        this.qrUrl.set(this.sanitizer.bypassSecurityTrustUrl(URL.createObjectURL(blob)));
      },
      error: () => this.error.set('No se pudo obtener el QR del cupón.'),
    });
  }

  cerrarQr(): void {
    this.liberarQr();
  }

  anular(cupon: Cupon): void {
    if (!confirm(`¿Anular el cupón ${cupon.codigo_cupon}? Se compensará el saldo y se repone el stock.`)) {
      return;
    }
    this.crm.anularCupon(cupon.id_canje).subscribe({
      next: () => {
        this.aviso.set('Cupón anulado con compensación.');
        const cuenta = this.cuentaSeleccionada();
        if (cuenta) {
          this.seleccionar(cuenta);
        }
        this.cargarCuentas(this.pagina());
      },
      error: (err: unknown) => {
        const codigo = codigoDeError(err);
        this.error.set(
          codigo === 'CUPON_NO_COMPENSABLE'
            ? 'El cupón ya fue usado o compensado; no se puede anular.'
            : 'No se pudo anular el cupón.',
        );
      },
    });
  }
}
