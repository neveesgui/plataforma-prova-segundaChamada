import { ReactNode } from 'react';
import { Usuario } from '../types';
import { ROTULO_PERFIL } from '../format';
import { Icon, Marca } from './ui';

export type RotaPublica = 'solicitar' | 'acompanhar';

export function LayoutPublico({
  rota,
  navegar,
  titulo,
  descricao,
  children,
}: {
  rota: RotaPublica;
  navegar: (r: string) => void;
  titulo: string;
  descricao: string;
  children: ReactNode;
}) {
  return (
    <div className="app-publico">
      <header className="topo">
        <div className="topo-interno">
          <a href="#/" className="topo-marca" aria-label="Início">
            <Marca />
          </a>
          <nav className="topo-nav">
            <a href="#/" className={rota === 'solicitar' ? 'ativo' : ''}>
              Solicitar
            </a>
            <a href="#/acompanhar" className={rota === 'acompanhar' ? 'ativo' : ''}>
              Acompanhar
            </a>
            <button type="button" className="btn btn-secundario btn-sm" onClick={() => navegar('login')}>
              <Icon name="lock" size={15} />
              Acesso restrito
            </button>
          </nav>
        </div>
      </header>

      <section className="faixa">
        <div className="faixa-interna">
          <span className="sobretitulo">Graduação · Avaliações</span>
          <h1>{titulo}</h1>
          <p>{descricao}</p>
        </div>
      </section>

      <main className="conteudo-publico">{children}</main>

      <Rodape />
    </div>
  );
}

export function LayoutPainel({
  usuario,
  abas,
  abaAtiva,
  onAba,
  onSair,
  children,
}: {
  usuario: Usuario;
  abas?: Array<{ id: string; rotulo: string }>;
  abaAtiva?: string;
  onAba?: (id: string) => void;
  onSair: () => void;
  children: ReactNode;
}) {
  const iniciais = usuario.nome
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();

  return (
    <div className="app-painel">
      <header className="topo">
        <div className="topo-interno largo">
          <div className="topo-esquerda">
            <Marca />
            {abas && abas.length > 1 && (
              <nav className="abas" role="tablist">
                {abas.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    role="tab"
                    aria-selected={abaAtiva === a.id}
                    className={abaAtiva === a.id ? 'ativo' : ''}
                    onClick={() => onAba?.(a.id)}
                  >
                    {a.rotulo}
                  </button>
                ))}
              </nav>
            )}
          </div>
          <div className="topo-usuario">
            <div className="usuario-info">
              <strong>{usuario.nome}</strong>
              <span>{ROTULO_PERFIL[usuario.role]}</span>
            </div>
            <span className="avatar">{iniciais}</span>
            <button type="button" className="icone-btn" onClick={onSair} title="Sair" aria-label="Sair">
              <Icon name="logout" size={18} />
            </button>
          </div>
        </div>
      </header>
      <main className="conteudo-painel">{children}</main>
      <Rodape largo />
    </div>
  );
}

function Rodape({ largo }: { largo?: boolean }) {
  return (
    <footer className={`rodape ${largo ? 'largo' : ''}`}>
      <span>© {new Date().getFullYear()} UNIMAM · Centro Universitário Maria Milza</span>
      <span>Dados tratados conforme a Lei nº 13.709/2018 (LGPD)</span>
    </footer>
  );
}
