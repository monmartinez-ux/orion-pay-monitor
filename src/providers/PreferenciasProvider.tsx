import { App, ConfigProvider } from 'antd';
import esES from 'antd/locale/es_ES';
import {
  createContext,
  useContext,
  useLayoutEffect,
  useMemo,
  useState,
  type PropsWithChildren,
} from 'react';
import { crearTemaAntd } from '@/theme/antdTheme';
import { aplicarTokens, type Tema } from '@/theme/tokens';

interface Preferencias {
  tema: Tema;
  animaciones: boolean;
  cambiarTema: (oscuro: boolean) => void;
  cambiarAnimaciones: (activas: boolean) => void;
}
const Contexto = createContext<Preferencias | null>(null);

/** El almacenamiento puede estar bloqueado: en ese caso dura lo que dure la página. */
export const almacen = {
  leer: (clave: string) => {
    try {
      return localStorage.getItem(clave);
    } catch {
      return null;
    }
  },
  guardar: (clave: string, valor: string) => {
    try {
      localStorage.setItem(clave, valor);
    } catch {
      /* sin almacenamiento */
    }
  },
};

/** Tema claro u oscuro y animaciones. También configura Ant Design. */
export function PreferenciasProvider({ children }: PropsWithChildren) {
  const [tema, setTema] = useState<Tema>(() =>
    almacen.leer('orion-tema') === 'oscuro' ? 'oscuro' : 'claro',
  );
  const [animaciones, setAnimaciones] = useState(() => almacen.leer('orion-animaciones') !== 'no');

  useLayoutEffect(() => aplicarTokens(tema), [tema]);
  useLayoutEffect(() => {
    document.body.classList.toggle('sin-animaciones', !animaciones);
  }, [animaciones]);

  const valor = useMemo<Preferencias>(
    () => ({
      tema,
      animaciones,
      cambiarTema: (oscuro) => {
        setTema(oscuro ? 'oscuro' : 'claro');
        almacen.guardar('orion-tema', oscuro ? 'oscuro' : 'claro');
      },
      cambiarAnimaciones: (activas) => {
        setAnimaciones(activas);
        almacen.guardar('orion-animaciones', activas ? 'si' : 'no');
      },
    }),
    [tema, animaciones],
  );

  return (
    <Contexto.Provider value={valor}>
      <ConfigProvider locale={esES} virtual={false} theme={crearTemaAntd(tema, animaciones)}>
        <App notification={{ placement: 'bottomLeft', maxCount: 3 }}>{children}</App>
      </ConfigProvider>
    </Contexto.Provider>
  );
}

export function usePreferencias() {
  const c = useContext(Contexto);
  if (!c) throw new Error('usePreferencias se usa dentro de PreferenciasProvider.');
  return c;
}
