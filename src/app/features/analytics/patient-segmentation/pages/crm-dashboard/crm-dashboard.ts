import { Component, OnInit, inject, signal } from '@angular/core';
import { DecimalPipe, JsonPipe } from '@angular/common';
import { codigoDeError } from '../../../loyalty/services/crm.service';
import { DashboardKpis, KpiRetencion } from '../../models/segmentacion.models';
import { SegmentacionService } from '../../services/segmentacion.service';

/** CU38 (crm:read): dashboard de KPIs de fidelización con ventana de 6 o 12 meses. */
@Component({
  selector: 'app-crm-dashboard',
  standalone: true,
  imports: [DecimalPipe, JsonPipe],
  templateUrl: './crm-dashboard.html',
})
export class CrmDashboard implements OnInit {
  private readonly servicio = inject(SegmentacionService);

  readonly meses = signal<6 | 12>(6);
  readonly kpis = signal<DashboardKpis | null>(null);
  readonly cargando = signal(false);
  readonly error = signal<string | null>(null);

  ngOnInit(): void {
    this.cargar();
  }

  cambiarVentana(meses: 6 | 12): void {
    if (this.meses() !== meses) {
      this.meses.set(meses);
      this.cargar();
    }
  }

  cargar(): void {
    this.cargando.set(true);
    this.error.set(null);
    this.servicio.dashboard(this.meses()).subscribe({
      next: (res: DashboardKpis) => {
        this.kpis.set(res);
        this.cargando.set(false);
      },
      error: (err: unknown) => {
        const codigo = codigoDeError(err);
        this.error.set(codigo ? `Error: ${codigo}` : 'No se pudieron cargar los KPIs.');
        this.cargando.set(false);
      },
    });
  }

  /** Denominador cero → SIN_BASE_DE_CALCULO; nunca se muestra 0% engañoso. */
  valorPorcentual(kpi: KpiRetencion | undefined): string {
    if (!kpi || !kpi.disponible || kpi.valor === null) {
      return kpi?.causa ?? 'SIN_BASE_DE_CALCULO';
    }
    return `${kpi.valor} %`;
  }
}
