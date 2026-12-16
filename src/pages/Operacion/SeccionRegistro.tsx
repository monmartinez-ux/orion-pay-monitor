import { CloseOutlined, FileTextOutlined, PlusOutlined } from '@ant-design/icons';
import { App, Button, Card, Col, Form, Input, InputNumber, Row, Select } from 'antd';
import { CONCEPTOS, HOY, TIPOS_DOC } from '@/domain/parametros';
import { useCatalogos, useLeerFactura } from '@/hooks/usePagos';
import type { Borrador, Proveedor } from '@/types/pagos';
import { CampoFecha, CampoSoporte } from './campos';

const opciones = (o: Record<string, { nombre: string } | string>) =>
  Object.entries(o).map(([value, v]) => ({ value, label: typeof v === 'string' ? v : v.nombre }));
/** El Select de Ant Design muestra el texto de ayuda solo si el valor es undefined. */
const vacioComoNada = (value: string) => ({ value: value || undefined });

const regimen = (p: Proveedor) =>
  `${p.documento}. ${p.responsableIva ? 'Responsable de IVA' : 'No responsable de IVA'}${p.autorretenedor ? ', autorretenedor' : ''}${p.granContribuyente ? ', gran contribuyente' : ''}.`;

export function SeccionRegistro({
  borrador: d,
  alLeerXml,
}: {
  borrador: Borrador;
  alLeerXml: () => void;
}) {
  const { negocios, proveedores } = useCatalogos();
  const { notification } = App.useApp();
  const form = Form.useFormInstance<Borrador>();
  const leer = useLeerFactura();
  const negocio = negocios[d.negocio];
  const proveedor = proveedores[d.proveedor];

  const leerXml = () => {
    if (!proveedor) {
      form.setFields([
        { name: 'proveedor', errors: ['Seleccione el proveedor antes de leer el XML.'] },
      ]);
      form.scrollToField('proveedor', { block: 'center', focus: true });
      return;
    }
    leer.mutate(d.proveedor, {
      onSuccess: ({ factura, linea }) => {
        const [primera, ...resto] = form.getFieldValue('lineas') as Borrador['lineas'];
        form.setFieldsValue({
          ...factura,
          lineas: [
            {
              ...primera,
              concepto: primera.concepto || linea.concepto,
              base: primera.base || linea.base,
              desc: primera.desc || linea.desc,
              ivaT: linea.ivaT,
            },
            ...resto,
          ],
        });
        form.setFields(
          form.getFieldsError().map(({ name }) => ({ name, errors: undefined })) as never,
        );
        alLeerXml();
        notification.success({
          message: 'XML leído (simulado)',
          description: 'Revise el centro de costo y el contrato.',
        });
      },
    });
  };

  return (
    <>
      <Card title={<h2>Quién paga y a quién</h2>}>
        <Row gutter={16}>
          <Col xs={24} md={12}>
            <Form.Item name="negocio" label="Fideicomiso" required getValueProps={vacioComoNada}>
              <Select
                placeholder="Seleccione"
                options={Object.entries(negocios).map(([value, n]) => ({
                  value,
                  label: `${n.nombre} (${value})`,
                }))}
              />
            </Form.Item>
          </Col>
          <Col xs={24} md={12}>
            <Form.Item
              name="proveedor"
              label="Proveedor"
              required
              extra={proveedor && regimen(proveedor)}
              getValueProps={vacioComoNada}
            >
              <Select
                showSearch
                optionFilterProp="label"
                placeholder="Seleccione"
                options={opciones(proveedores)}
              />
            </Form.Item>
          </Col>
          <Col xs={24} md={12}>
            <Form.Item
              name="contrato"
              label="Contrato u orden de pago"
              required={!!negocio?.exigeContrato}
              extra={negocio?.exigeContrato && 'Este fideicomiso lo exige.'}
            >
              <Input maxLength={30} />
            </Form.Item>
          </Col>
          <Col xs={24} md={12}>
            <Form.Item name="moneda" label="Moneda" required>
              <Select options={[{ value: 'COP', label: 'Peso colombiano (COP)' }]} />
            </Form.Item>
          </Col>
        </Row>
      </Card>

      <Card title={<h2>Factura</h2>}>
        <div className="formulario-operacion__xml">
          <p>Cargue el XML y completamos número, CUFE, fechas y valor.</p>
          <Button icon={<FileTextOutlined />} loading={leer.isPending} onClick={leerXml}>
            Leer XML de ejemplo
          </Button>
        </div>
        <Row gutter={16}>
          <Col xs={24} md={12}>
            <Form.Item name="tipoDoc" label="Tipo de documento" required>
              <Select options={opciones(TIPOS_DOC)} />
            </Form.Item>
          </Col>
          <Col xs={12} md={6}>
            <Form.Item name="prefijo" label="Prefijo">
              <Input maxLength={10} />
            </Form.Item>
          </Col>
          <Col xs={12} md={6}>
            <Form.Item name="numero" label="Número" required>
              <Input maxLength={20} />
            </Form.Item>
          </Col>
          {d.tipoDoc !== 'CC' && (
            <Col span={24}>
              <Form.Item
                name="cufe"
                label={d.tipoDoc === 'DS' ? 'CUDE' : 'CUFE'}
                required
                extra="Son 96 caracteres; normalmente viene en el XML."
              >
                <Input maxLength={96} spellCheck={false} />
              </Form.Item>
            </Col>
          )}
          <Col xs={24} md={8}>
            <Form.Item name="fEmision" label="Emisión" required>
              <CampoFecha max={HOY} />
            </Form.Item>
          </Col>
          <Col xs={24} md={8}>
            <Form.Item name="fRecepcion" label="Recepción" required>
              <CampoFecha max={HOY} />
            </Form.Item>
          </Col>
          <Col xs={24} md={8}>
            <Form.Item name="fVenc" label="Vencimiento" required>
              <CampoFecha />
            </Form.Item>
          </Col>
          <Col span={24}>
            <Form.Item
              name="soporte"
              label="Soporte (PDF y XML)"
              required
              extra={d.soporte ? `Adjunto: ${d.soporte}` : 'Sin archivos adjuntos.'}
            >
              <CampoSoporte />
            </Form.Item>
          </Col>
        </Row>
      </Card>

      <Card title={<h2>Conceptos</h2>}>
        <Form.List name="lineas">
          {(lineas, { add, remove }) => (
            <>
              {lineas.map(({ key, name }, i) => (
                <div
                  key={key}
                  className="formulario-operacion__linea"
                  role="group"
                  aria-label={`Concepto ${i + 1}`}
                >
                  <Row gutter={16}>
                    <Col xs={24} md={12}>
                      <Form.Item
                        name={[name, 'concepto']}
                        label="Concepto"
                        required
                        getValueProps={vacioComoNada}
                      >
                        <Select placeholder="Seleccione" options={opciones(CONCEPTOS)} />
                      </Form.Item>
                    </Col>
                    <Col xs={24} md={12}>
                      <Form.Item
                        name={[name, 'cc']}
                        label="Centro de costo"
                        required
                        extra={!negocio && 'Elija antes el fideicomiso.'}
                        getValueProps={vacioComoNada}
                      >
                        <Select
                          placeholder="Seleccione"
                          options={(negocio?.centrosCosto ?? []).map((value) => ({
                            value,
                            label: value,
                          }))}
                        />
                      </Form.Item>
                    </Col>
                    <Col xs={24} md={12}>
                      <Form.Item name={[name, 'desc']} label="Descripción">
                        <Input maxLength={200} />
                      </Form.Item>
                    </Col>
                    <Col xs={12} md={6}>
                      <Form.Item name={[name, 'base']} label="Valor base" required>
                        <InputNumber<number>
                          min={0}
                          precision={0}
                          controls={false}
                          formatter={(v) => (v || v === 0 ? Number(v).toLocaleString('es-CO') : '')}
                          parser={(t) => Number((t ?? '').replace(/\D/g, ''))}
                        />
                      </Form.Item>
                    </Col>
                    <Col xs={12} md={6}>
                      <Form.Item name={[name, 'ivaT']} label="IVA" required>
                        <Select
                          disabled={proveedor && !proveedor.responsableIva}
                          options={[0, 5, 19].map((value) => ({ value, label: `${value} %` }))}
                        />
                      </Form.Item>
                    </Col>
                  </Row>
                  {lineas.length > 1 && (
                    <Button
                      type="text"
                      icon={<CloseOutlined />}
                      aria-label={`Quitar concepto ${i + 1}`}
                      onClick={() => remove(name)}
                    >
                      Quitar concepto
                    </Button>
                  )}
                </div>
              ))}
              <Button
                icon={<PlusOutlined />}
                onClick={() =>
                  add({
                    concepto: '',
                    desc: '',
                    cc: '',
                    base: null,
                    ivaT: proveedor && !proveedor.responsableIva ? 0 : 19,
                  })
                }
              >
                Agregar concepto
              </Button>
            </>
          )}
        </Form.List>
      </Card>

      <Card title={<h2>Observaciones</h2>}>
        <Form.Item name="obs" label="Nota para el equipo">
          <Input.TextArea rows={3} maxLength={500} />
        </Form.Item>
      </Card>
    </>
  );
}
