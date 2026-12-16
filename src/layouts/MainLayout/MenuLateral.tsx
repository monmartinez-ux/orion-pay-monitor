import { LogoutOutlined } from '@ant-design/icons';
import { Layout, Menu } from 'antd';
import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useSesion } from '@/providers/SesionProvider';
import { seccionActiva, useSecciones } from './navegacion';
import './MenuLateral.css';

interface Props {
  fijo: boolean;
  alFijar: (fijo: boolean) => void;
}

/** Menú angosto. El logo lo despliega al pasar el cursor y, con un clic, lo deja fijo. */
export function MenuLateral({ fijo, alFijar }: Props) {
  const [asomado, setAsomado] = useState(false);
  const secciones = useSecciones();
  const { pathname } = useLocation();
  const navegar = useNavigate();
  const { salir } = useSesion();
  const abierto = fijo || asomado;

  return (
    <Layout.Sider
      className={`menu-lateral ${asomado && !fijo ? 'menu-lateral--asomado' : ''}`}
      width="14rem"
      collapsedWidth="4.5rem"
      collapsed={!abierto}
      trigger={null}
      onMouseLeave={() => setAsomado(false)}
    >
      <button
        type="button"
        className="menu-lateral__marca"
        aria-expanded={abierto}
        aria-label={fijo ? 'Contraer menú' : 'Dejar el menú desplegado'}
        onPointerEnter={(e) => e.pointerType === 'mouse' && setAsomado(true)}
        onClick={() => {
          alFijar(!fijo);
          setAsomado(false);
        }}
      >
        <img className="menu-lateral__simbolo" src="./img/ORION_simbolo_negativo.svg" alt="" />
        <img className="menu-lateral__logo" src="./img/ORION_logo_negativo.svg" alt="" />
      </button>
      <nav className="menu-lateral__nav" aria-label="Principal">
        <Menu
          theme="dark"
          mode="inline"
          selectedKeys={[seccionActiva(pathname)]}
          onClick={({ key }) => navegar(key)}
          items={secciones.map((s) => ({
            key: s.ruta,
            icon: s.icono,
            label: s.nombre,
            title: s.nombre,
          }))}
        />
        <Menu
          className="menu-lateral__salir"
          theme="dark"
          mode="inline"
          selectable={false}
          onClick={salir}
          items={[{ key: 'salir', icon: <LogoutOutlined />, label: 'Salir', title: 'Salir' }]}
        />
      </nav>
    </Layout.Sider>
  );
}
