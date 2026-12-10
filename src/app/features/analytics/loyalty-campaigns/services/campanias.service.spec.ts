import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { CampaniasService, codigoDeErrorCampanias } from './campanias.service';
import { environment } from '../../../../../environments/environment';

describe('CampaniasService (CU38)', () => {
  let service: CampaniasService;
  let httpMock: HttpTestingController;
  const base = `${environment.apiUrl}/api/v1/crm`;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(CampaniasService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('consulta consentimientos de un paciente (proyecciones + eventos)', () => {
    service.consentimientosDePaciente(4).subscribe();
    const req = httpMock.expectOne(`${base}/consentimientos/4`);
    expect(req.request.method).toBe('GET');
    req.flush({ id_paciente: 4, proyecciones: [], eventos: [] });
  });

  it('registra consentimiento con Idempotency-Key y cuerpo cerrado', () => {
    service
      .registrarConsentimiento(
        4,
        'EMAIL',
        { otorgado: true, origen: 'WEB', version_texto: 'v1', evidencia: 'casilla marcada' },
        'clave-12345678',
      )
      .subscribe();

    const req = httpMock.expectOne(`${base}/consentimientos/4/EMAIL`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.headers.get('Idempotency-Key')).toBe('clave-12345678');
    expect(req.request.body).toEqual({
      otorgado: true,
      origen: 'WEB',
      version_texto: 'v1',
      evidencia: 'casilla marcada',
    });
    req.flush({ id_paciente: 4, canal: 'EMAIL', otorgado: true });
  });

  it('lista consentimientos con filtros booleanos', () => {
    service.listarConsentimientos({ canal: 'SMS', otorgado: false, page: 1 }).subscribe();
    const req = httpMock.expectOne(
      (r) => r.url === `${base}/consentimientos` && r.params.get('canal') === 'SMS' && r.params.get('otorgado') === 'false',
    );
    req.flush({ items: [], total: 0, page: 1, page_size: 20 });
  });

  it('crea plantilla con cuerpo cerrado y actualiza con version', () => {
    service.crearPlantilla({ nombre: 'Bienvenida', asunto: 'Hola {{ nombre }}', cuerpo: 'Saldo {{ saldo }}' }).subscribe();

    const creacion = httpMock.expectOne(`${base}/plantillas`);
    expect(creacion.request.method).toBe('POST');
    expect(creacion.request.body).toEqual({ nombre: 'Bienvenida', asunto: 'Hola {{ nombre }}', cuerpo: 'Saldo {{ saldo }}' });
    creacion.flush({ id_plantilla: 1, variables: ['nombre', 'saldo'], version: 1, estado: 'ACTIVA' });

    service.actualizarPlantilla(1, { version: 1, cuerpo: 'Nivel {{ nivel }}' }).subscribe();
    const parche = httpMock.expectOne(`${base}/plantillas/1`);
    expect(parche.request.method).toBe('PATCH');
    expect(parche.request.body).toEqual({ version: 1, cuerpo: 'Nivel {{ nivel }}' });
    parche.flush({ id_plantilla: 1, variables: ['nivel'], version: 2, estado: 'ACTIVA' });
  });

  it('crea campaña con canales y consulta sus entregas', () => {
    service.crearCampania({ nombre: 'Navidad', id_segmento: 2, id_plantilla: 1, canales: ['PUSH', 'SMS'] }).subscribe();

    const creacion = httpMock.expectOne(`${base}/campanias`);
    expect(creacion.request.method).toBe('POST');
    expect(creacion.request.body).toEqual({ nombre: 'Navidad', id_segmento: 2, id_plantilla: 1, canales: ['PUSH', 'SMS'] });
    creacion.flush({ id_campania: 3, estado: 'BORRADOR', version: 1 });

    service.enviarCampania(3).subscribe();
    const envio = httpMock.expectOne(`${base}/campanias/3/enviar`);
    expect(envio.request.method).toBe('POST');
    expect(envio.request.body).toEqual({});
    envio.flush({ estado: 'EN_ENVIO', destinatarios: 2, creados: 2, existentes: 0, omitidos_sin_consentimiento: 0 });
  });

  it('programa con fechas y cancela por POST', () => {
    service.programarCampania(3, { fecha_inicio: '2026-12-20T09:00:00Z', fecha_fin: null }).subscribe();
    const req = httpMock.expectOne(`${base}/campanias/3/programar`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ fecha_inicio: '2026-12-20T09:00:00Z', fecha_fin: null });
    req.flush({ id_campania: 3, estado: 'PROGRAMADA' });

    service.cancelarCampania(3).subscribe();
    const cancela = httpMock.expectOne(`${base}/campanias/3/cancelar`);
    expect(cancela.request.method).toBe('POST');
    cancela.flush({ id_campania: 3, estado: 'CANCELADA' });
  });

  it('lista envios con filtros y concilia con evidencia', () => {
    service.listarEnvios({ id_campania: 3, canal: 'SMS', estado: 'CONFIRMACION_PENDIENTE', modo_entrega: 'REAL', page: 2 }).subscribe();
    const lista = httpMock.expectOne(
      (r) => r.url === `${base}/envios` && r.params.get('id_campania') === '3' && r.params.get('canal') === 'SMS' &&
        r.params.get('estado') === 'CONFIRMACION_PENDIENTE' && r.params.get('modo_entrega') === 'REAL' && r.params.get('page') === '2',
    );
    lista.flush({ items: [], total: 0, page: 2, page_size: 20 });

    service.reconciliarEnvio(8, { resultado: 'ACEPTADO', evidencia: 'dashboard proveedor' }).subscribe();
    const reconcilia = httpMock.expectOne(`${base}/envios/8/reconciliar`);
    expect(reconcilia.request.method).toBe('POST');
    expect(reconcilia.request.body).toEqual({ resultado: 'ACEPTADO', evidencia: 'dashboard proveedor' });
    reconcilia.flush({ id_envio: 8, estado: 'ENVIADO' });
  });

  it('obtiene el detalle de un envio con intentos', () => {
    service.obtenerEnvio(8).subscribe();
    const req = httpMock.expectOne(`${base}/envios/8`);
    expect(req.request.method).toBe('GET');
    req.flush({ id_envio: 8, estado: 'FALLIDO', intentos: 2, intentos_detalle: [] });
  });

  it('extrae el código de dominio del error CRM', () => {
    const dominio = new HttpErrorResponse({ error: { detail: { codigo: 'PLANTILLA_CONTENIDO_SENSIBLE', mensaje: 'x' } } });
    expect(codigoDeErrorCampanias(dominio)).toBe('PLANTILLA_CONTENIDO_SENSIBLE');
    expect(codigoDeErrorCampanias(new Error('no http'))).toBeNull();
  });
});
