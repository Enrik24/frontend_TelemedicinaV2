import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { MisRecompensas } from './mis-recompensas';
import { Recompensa } from '../../models/loyalty.models';

function recompensa(id: number, puede: boolean): Recompensa {
  return {
    id_recompensa: id,
    codigo: `R-${id}`,
    nombre: `Recompensa ${id}`,
    descripcion: null,
    costo_puntos: 100,
    tipo: 'DESCUENTO',
    valor: '10.00',
    stock: puede ? 2 : 0,
    vigencia_inicio: '2026-01-01',
    vigencia_fin: null,
    estado: 'ACTIVA',
    version: 1,
    disponible: puede,
    motivo_no_disponible: puede ? null : 'Sin stock',
    puede_canjear: puede,
  };
}

function cuponDe(id: number): object {
  return {
    id_canje: id,
    codigo_cupon: 'CPN-7K4Q9M2X8T6R5N1P0V3W',
    qr_payload: 'CPN-7K4Q9M2X8T6R5N1P0V3W',
    puntos: 100,
    recompensa_snapshot: { codigo: 'R-1', nombre: 'Recompensa 1', costo_puntos: 100 },
    estado: 'ACTIVO',
    fecha: '2026-12-09T12:00:00Z',
    vence_en: null,
    usado_en: null,
    anulado_en: null,
  };
}

describe('MisRecompensas (CU37 canje)', () => {
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  function montar() {
    const fixture = TestBed.createComponent(MisRecompensas);
    fixture.detectChanges();
    const inicial = httpMock.expectOne((r) => r.url.includes('/api/v1/crm/recompensas'));
    inicial.flush({ items: [recompensa(1, true), recompensa(2, false)], total: 2, page: 1, page_size: 12 });
    fixture.detectChanges();
    return fixture;
  }

  function catalogo() {
    const recarga = httpMock.expectOne((r) => r.url.includes('/api/v1/crm/recompensas'));
    recarga.flush({ items: [recompensa(1, true), recompensa(2, false)], total: 2, page: 1, page_size: 12 });
  }

  it('muestra el catálogo con puede_canjear y motivo de bloqueo', () => {
    const fixture = montar();
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelectorAll('article').length).toBe(2);
    expect(el.textContent).toContain('Recompensa 1');
    expect(el.textContent).toContain('Sin stock');
    expect(el.textContent).toContain('Canjear');
  });

  it('canjea con Idempotency-Key y confirma con el código del cupón', () => {
    const fixture = montar();
    const el: HTMLElement = fixture.nativeElement;
    (el.querySelector('article button') as HTMLButtonElement).click();
    fixture.detectChanges();

    const req = httpMock.expectOne((r) => r.url.includes('/api/v1/crm/canjear'));
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ id_recompensa: 1 });
    const clave = req.request.headers.get('Idempotency-Key');
    expect(clave).toBeTruthy();
    expect(clave!.length).toBeGreaterThan(8);

    req.flush(cuponDe(7));
    catalogo();
    fixture.detectChanges();
    expect(el.textContent).toContain('CPN-7K4Q9M2X8T6R5N1P0V3W');
  });

  it('traduce SALDO_INSUFICIENTE a un mensaje claro', () => {
    const fixture = montar();
    const el: HTMLElement = fixture.nativeElement;
    (el.querySelector('article button') as HTMLButtonElement).click();
    fixture.detectChanges();

    const req = httpMock.expectOne((r) => r.url.includes('/api/v1/crm/canjear'));
    req.flush(
      { detail: { codigo: 'SALDO_INSUFICIENTE', mensaje: 'saldo' } },
      { status: 409, statusText: 'Conflict' },
    );
    catalogo();
    fixture.detectChanges();
    expect(el.textContent).toContain('No tienes saldo suficiente');
  });
});
