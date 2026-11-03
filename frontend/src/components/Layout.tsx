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

export function Rodape({ largo }: { largo?: boolean }) {
  return (
    <footer className={`rodape-wrapper ${largo ? 'largo' : ''}`}>
      <div className="rodape-conteudo">
        <div className="rodape-institucional">
          <span>© {new Date().getFullYear()} UNIMAM · Centro Universitário Maria Milza</span>
          <span className="rodape-divisor">·</span>
          <span>Dados tratados conforme a Lei nº 13.709/2018 (LGPD)</span>
        </div>

        <div className="rodape-autor-container">
          <a
            href="https://github.com/neveesgui"
            target="_blank"
            rel="noopener noreferrer"
            className="rodape-autor-link"
            title="Acessar o perfil de Guilherme Neves no GitHub"
          >
            <svg
              className="rodape-github-icon"
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="currentColor"
              aria-hidden="true"
            >
              <path
                fillRule="evenodd"
                clipRule="evenodd"
                d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0 0 22 12.017C22 6.484 17.522 2 12 2z"
              />
            </svg>
            <span className="rodape-autor-texto">
              Desenvolvido por <strong>Guilherme Neves</strong> (@neveesgui)
            </span>
          </a>
        </div>
      </div>
    </footer>
  );
}
