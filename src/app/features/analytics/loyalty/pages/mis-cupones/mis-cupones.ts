import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { DomSanitizer, SafeUrl } from '@angular/platform-browser';
import { ESTADOS_CUPON, EstadoCupon, Paginado } from '../../models/loyalty.models';
import { Cupon } from '../../models/loyalty.models';
import { CrmService } from '../../services/crm.service';

/** CU37 (PACIENTE): cupones propios con QR (solo payload, sin PII). */
@Component({
  selector: 'app-mis-cupones',
  standalone: true,
  imports: [DatePipe, DecimalPipe],
  templateUrl: './mis-cupones.html',
})
export class MisCupones implements OnInit, OnDestroy {
  private readonly crm = inject(CrmService);
  private readonly sanitizer = inject(DomSanitizer);

  readonly estados = ESTADOS_CUPON;
  readonly items = signal<Cupon[]>([]);
  readonly filtroEstado = signal<EstadoCupon | ''>('');
  readonly pagina = signal(1);
  readonly total = signal(0);
  readonly tamanoPagina = 10;
  readonly cargando = signal(false);
  readonly error = signal<string | null>(null);
  readonly cuponSeleccionado = signal<Cupon | null>(null);
  readonly qrUrl = signal<SafeUrl | null>(null);

  ngOnInit(): void {
    this.cargar(1);
  }

  ngOnDestroy(): void {
    this.cerrarDetalle();
  }

  cargar(pagina = 1): void {
    this.cargando.set(true);
    this.error.set(null);
    this.crm
      .misCupones({ estado: this.filtroEstado() || undefined, page: pagina, page_size: this.tamanoPagina })
      .subscribe({
        next: (res: Paginado<Cupon>) => {
          this.items.set(res.items);
          this.total.set(res.total);
          this.pagina.set(res.page);
          this.cargando.set(false);
        },
        error: () => {
          this.error.set('No se pudieron cargar tus cupones.');
          this.cargando.set(false);
        },
      });
  }

  verCupon(cupon: Cupon): void {
    this.cuponSeleccionado.set(cupon);
    this.crm.qrMiCupon(cupon.id_canje).subscribe({
      next: (blob: Blob) => {
        this.qrUrl.set(this.sanitizer.bypassSecurityTrustUrl(URL.createObjectURL(blob)));
      },
      error: () => this.error.set('No se pudo obtener el QR del cupón.'),
    });
  }

  cerrarDetalle(): void {
    this.cuponSeleccionado.set(null);
    this.qrUrl.set(null);
  }
}
