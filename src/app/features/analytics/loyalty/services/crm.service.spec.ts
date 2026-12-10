import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { CrmService, codigoDeError } from './crm.service';
import { environment } from '../../../../../environments/environment';

describe('CrmService (CU37)', () => {
  let service: CrmService;
  let httpMock: HttpTestingController;
  const base = `${environment.apiUrl}/api/v1/crm`;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(CrmService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('lista reglas con filtros y paginación', () => {
    service
      .listarReglas({ evento: 'CITA_COMPLETADA', estado: 'ACTIVA', page: 2, page_size: 5 })
      .subscribe();

    const req = httpMock.expectOne(
      (r) => r.url === `${base}/reglas-puntos` && r.params.get('evento') === 'CITA_COMPLETADA' &&
        r.params.get('estado') === 'ACTIVA' && r.params.get('page') === '2' && r.params.get('page_size') === '5',
    );
    expect(req.request.method).toBe('GET');
    req.flush({ items: [], total: 0, page: 2, page_size: 5 });
  });

  it('omite filtros vacíos', () => {
    service.listarReglas({ evento: '', page: 1 }).subscribe();
    const req = httpMock.expectOne((r) => r.url === `${base}/reglas-puntos`);
    expect(req.request.params.get('evento')).toBeNull();
    req.flush({ items: [], total: 0, page: 1, page_size: 20 });
  });

  it('crea regla sin id_clinica ni id_paciente en el cuerpo', () => {
    service
      .crearRegla({
        evento: 'PAGO_CONFIRMADO',
        puntos: 20,
        condicion: { monto_bloque: '100.00' },
        vigencia_inicio: '2026-01-01',
      })
      .subscribe();

    const req = httpMock.expectOne(`${base}/reglas-puntos`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      evento: 'PAGO_CONFIRMADO',
      puntos: 20,
      condicion: { monto_bloque: '100.00' },
      vigencia_inicio: '2026-01-01',
    });
    req.flush({ id_regla: 1, version: 1 });
  });

  it('envía Idempotency-Key en el canje y cuerpo cerrado', () => {
    service.canjear(5, 'clave-unico-123').subscribe();

    const req = httpMock.expectOne(`${base}/canjear`);
    expect(req.request.method).toBe('POST');
    expect(req.request.headers.get('Idempotency-Key')).toBe('clave-unico-123');
    expect(req.request.body).toEqual({ id_recompensa: 5 });
    req.flush({ id_canje: 9, codigo_cupon: 'CPN-ABC' });
  });

  it('descarga el QR como blob', () => {
    service.qrMiCupon(9).subscribe();
    const req = httpMock.expectOne(`${base}/mis-cupones/9/qr`);
    expect(req.request.responseType).toBe('blob');
    req.flush(new Blob(['png'], { type: 'image/png' }));
  });

  it('anula cupones y da de baja recompensas por POST', () => {
    service.anularCupon(9).subscribe();
    const req = httpMock.expectOne(`${base}/cupones/9/anular`);
    expect(req.request.method).toBe('POST');
    req.flush({ id_canje: 9, estado: 'ANULADO' });

    service.darBajaRecompensa(3).subscribe();
    const baja = httpMock.expectOne(`${base}/recompensas/3/baja`);
    expect(baja.request.method).toBe('POST');
    baja.flush({ id_recompensa: 3, estado: 'BAJA' });
  });

  it('extrae el código de dominio del error CRM', () => {
    const dominio = new HttpErrorResponse({ error: { detail: { codigo: 'SALDO_INSUFICIENTE', mensaje: 'x' } } });
    expect(codigoDeError(dominio)).toBe('SALDO_INSUFICIENTE');

    const validacion = new HttpErrorResponse({ error: { detail: [{ msg: 'required' }] } });
    expect(codigoDeError(validacion)).toBeNull();

    expect(codigoDeError(new Error('no http'))).toBeNull();
  });

  it('consulta mi cuenta y mis movimientos sin enviar id de paciente', () => {
    service.miCuenta().subscribe();
    const cuenta = httpMock.expectOne(`${base}/mi-cuenta`);
    cuenta.flush({ id_cuenta: 1, id_paciente: 2, saldo: 10, total_acumulado: 10, nivel: 'BRONCE', estado: 'ACTIVA', fecha_actualizacion: '2026-12-09T12:00:00Z' });

    service.misMovimientos({ tipo: 'CANJE', page: 1 }).subscribe();
    const movs = httpMock.expectOne(
      (r) => r.url === `${base}/mis-movimientos` && r.params.get('tipo') === 'CANJE' && r.params.get('id_paciente') === null,
    );
    movs.flush({ items: [], total: 0, page: 1, page_size: 20 });
  });
});
