import React, { createContext, ReactNode, useCallback, useContext, useEffect, useState } from 'react';
import { ExigenciaPagamento, SolicitacaoStatus } from '../types';
import { ROTULO_PAGAMENTO, ROTULO_STATUS } from '../format';

/* ------------------------------------------------------------------ */
/* Ícones (traço fino, 24px)                                           */
/* ------------------------------------------------------------------ */
const PATHS: Record<string, ReactNode> = {
  check: <path d="M20 6 9 17l-5-5" />,
  checkCircle: (
    <>
      <circle cx="12" cy="12" r="10" />
      <path d="m9 12 2 2 4-4" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="10" />
      <path d="M12 6v6l4 2" />
    </>
  ),
  xCircle: (
    <>
      <circle cx="12" cy="12" r="10" />
      <path d="m15 9-6 6M9 9l6 6" />
    </>
  ),
  alert: (
    <>
      <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
      <path d="M12 9v4M12 17h.01" />
    </>
  ),
  refresh: (
    <>
      <path d="M21 12a9 9 0 1 1-3-6.7L21 8" />
      <path d="M21 3v5h-5" />
    </>
  ),
  eye: (
    <>
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  upload: (
    <>
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <path d="m17 8-5-5-5 5M12 3v12" />
    </>
  ),
  download: (
    <>
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <path d="m7 10 5 5 5-5M12 15V3" />
    </>
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="8" />
      <path d="m21 21-4.3-4.3" />
    </>
  ),
  logout: (
    <>
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <path d="m16 17 5-5-5-5M21 12H9" />
    </>
  ),
  lock: (
    <>
      <rect x="3" y="11" width="18" height="11" rx="2" />
      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </>
  ),
  shield: <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />,
  file: (
    <>
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" />
      <path d="M14 2v6h6" />
    </>
  ),
  fileCheck: (
    <>
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" />
      <path d="M14 2v6h6M9 15l2 2 4-4" />
    </>
  ),
  clipboard: (
    <>
      <rect x="8" y="2" width="8" height="4" rx="1" />
      <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
    </>
  ),
  list: <path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" />,
  x: <path d="M18 6 6 18M6 6l12 12" />,
  chevronLeft: <path d="m15 18-6-6 6-6" />,
  chevronRight: <path d="m9 18 6-6-6-6" />,
  arrowRight: <path d="M5 12h14M12 5l7 7-7 7" />,
  info: (
    <>
      <circle cx="12" cy="12" r="10" />
      <path d="M12 16v-4M12 8h.01" />
    </>
  ),
  calendar: (
    <>
      <rect x="3" y="4" width="18" height="18" rx="2" />
      <path d="M16 2v4M8 2v4M3 10h18" />
    </>
  ),
  users: (
    <>
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
    </>
  ),
  book: (
    <>
      <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V2H6.5A2.5 2.5 0 0 0 4 4.5v15Z" />
      <path d="M20 17v5H6.5A2.5 2.5 0 0 1 4 19.5" />
    </>
  ),
  layers: (
    <>
      <path d="m12 2 10 5-10 5L2 7l10-5Z" />
      <path d="m2 17 10 5 10-5M2 12l10 5 10-5" />
    </>
  ),
  external: <path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />,
  copy: (
    <>
      <rect x="9" y="9" width="13" height="13" rx="2" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </>
  ),
  inbox: (
    <>
      <path d="M22 12h-6l-2 3h-4l-2-3H2" />
      <path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11Z" />
    </>
  ),
  printer: (
    <>
      <polyline points="6 9 6 2 18 2 18 9" />
      <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
      <rect x="6" y="14" width="12" height="8" />
    </>
  ),
};

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 18, className }: { name: IconName; size?: number; className?: string }) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {PATHS[name]}
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Marca                                                               */
/* ------------------------------------------------------------------ */
export function Marca({ subtitulo = 'Segunda Chamada' }: { subtitulo?: string }) {
  return (
    <div className="marca">
      <img src="/logo_unimam.png" alt="UNIMAM — Centro Universitário Maria Milza" />
      <span className="marca-divisor" />
      <span className="marca-produto">{subtitulo}</span>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Badges                                                              */
/* ------------------------------------------------------------------ */
export function StatusBadge({ status }: { status: SolicitacaoStatus }) {
  return (
    <span className={`badge badge-${status}`}>
      <span className="badge-dot" />
      {ROTULO_STATUS[status] || status}
    </span>
  );
}

export function PagamentoBadge({ exigencia }: { exigencia: ExigenciaPagamento }) {
  if (exigencia === 'isento') {
    return (
      <span className="badge-taxa-evidente badge-taxa-isento" title="Discente ISENTO de taxa regimental de 2ª chamada">
        <Icon name="checkCircle" size={13} />
        <span>ISENTO</span>
      </span>
    );
  }
  if (exigencia === 'taxa_a_pagar') {
    return (
      <span className="badge-taxa-evidente badge-taxa-pagar" title="Segunda chamada com exigência de pagamento de taxa na tesouraria">
        <Icon name="alert" size={13} />
        <span>TAXA A PAGAR</span>
      </span>
    );
  }
  return (
    <span className="badge-taxa-evidente badge-taxa-definir" title="Taxa a ser definida pela Coordenação">
      <Icon name="clock" size={12} />
      <span>A DEFINIR</span>
    </span>
  );
}

export function PrazoBadge({ fora, dias }: { fora: boolean; dias: number }) {
  return fora ? (
    <span className="prazo prazo-fora" title="Enviado após o prazo regimental de 3 dias úteis">
      <Icon name="alert" size={13} />
      {dias} dias úteis
    </span>
  ) : (
    <span className="prazo" title="Dentro do prazo regimental de 3 dias úteis">
      {dias} / 3 dias úteis
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Estrutura de página                                                 */
/* ------------------------------------------------------------------ */
export function CabecalhoPagina({
  titulo,
  descricao,
  acoes,
}: {
  titulo: string;
  descricao?: string;
  acoes?: ReactNode;
}) {
  return (
    <div className="cabecalho-pagina">
      <div>
        <h1>{titulo}</h1>
        {descricao && <p>{descricao}</p>}
      </div>
      {acoes && <div className="cabecalho-acoes">{acoes}</div>}
    </div>
  );
}

export function Aviso({ icone = 'shield', children }: { icone?: IconName; children: ReactNode }) {
  return (
    <div className="aviso">
      <Icon name={icone} size={18} />
      <div>{children}</div>
    </div>
  );
}

export function Kpi({
  rotulo,
  valor,
  icone,
  tom = 'neutro',
  ativo,
  onClick,
}: {
  rotulo: string;
  valor: number;
  icone: IconName;
  tom?: 'neutro' | 'verde' | 'ambar' | 'vermelho' | 'azul';
  ativo?: boolean;
  onClick?: () => void;
}) {
  const conteudo = (
    <>
      <span className={`kpi-icone tom-${tom}`}>
        <Icon name={icone} size={18} />
      </span>
      <span className="kpi-texto">
        <strong>{valor}</strong>
        <span>{rotulo}</span>
      </span>
    </>
  );
  return onClick ? (
    <button type="button" className={`kpi clicavel ${ativo ? 'ativo' : ''}`} onClick={onClick}>
      {conteudo}
    </button>
  ) : (
    <div className="kpi">{conteudo}</div>
  );
}

export function Vazio({ titulo, descricao }: { titulo: string; descricao?: string }) {
  return (
    <div className="vazio">
      <Icon name="inbox" size={28} />
      <strong>{titulo}</strong>
      {descricao && <span>{descricao}</span>}
    </div>
  );
}

export function Carregando({ texto = 'Carregando…' }: { texto?: string }) {
  return (
    <div className="vazio">
      <span className="spinner escuro" />
      <span>{texto}</span>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Paginação                                                           */
/* ------------------------------------------------------------------ */
export const ITENS_POR_PAGINA = 10;

export function Paginacao({
  total,
  pagina,
  onChange,
}: {
  total: number;
  pagina: number;
  onChange: (p: number) => void;
}) {
  const paginas = Math.max(1, Math.ceil(total / ITENS_POR_PAGINA));
  const inicio = total === 0 ? 0 : (pagina - 1) * ITENS_POR_PAGINA + 1;
  const fim = Math.min(total, pagina * ITENS_POR_PAGINA);
  return (
    <div className="paginacao">
      <span>
        {inicio}–{fim} de {total}
      </span>
      <div>
        <button type="button" className="icone-btn" disabled={pagina <= 1} onClick={() => onChange(pagina - 1)} aria-label="Página anterior">
          <Icon name="chevronLeft" size={16} />
        </button>
        <button type="button" className="icone-btn" disabled={pagina >= paginas} onClick={() => onChange(pagina + 1)} aria-label="Próxima página">
          <Icon name="chevronRight" size={16} />
        </button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Notificações                                                        */
/* ------------------------------------------------------------------ */
type TipoToast = 'sucesso' | 'erro' | 'info';
const ToastContext = createContext<(mensagem: string, tipo?: TipoToast) => void>(() => {});

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<{ mensagem: string; tipo: TipoToast; id: number } | null>(null);

  const mostrar = useCallback((mensagem: string, tipo: TipoToast = 'info') => {
    setToast({ mensagem, tipo, id: Date.now() });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3800);
    return () => clearTimeout(t);
  }, [toast]);

  return (
    <ToastContext.Provider value={mostrar}>
      {children}
      {toast && (
        <div key={toast.id} className={`toast toast-${toast.tipo}`} role="status">
          <Icon name={toast.tipo === 'erro' ? 'alert' : toast.tipo === 'sucesso' ? 'checkCircle' : 'info'} size={17} />
          {toast.mensagem}
        </div>
      )}
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);

/* Hook utilitário para carregar dados assíncronos */
export function useCarregar<T>(carregar: () => Promise<T>, inicial: T) {
  const [dados, setDados] = useState<T>(inicial);
  const [carregando, setCarregando] = useState(true);
  const toast = useToast();

  const recarregar = useCallback(async () => {
    setCarregando(true);
    try {
      setDados(await carregar());
    } catch (e) {
      toast((e as Error).message, 'erro');
    } finally {
      setCarregando(false);
    }
  }, [carregar, toast]);

  useEffect(() => {
    recarregar();
  }, [recarregar]);

  return { dados, setDados, carregando, recarregar };
}

export type { ReactNode };
export default React;
