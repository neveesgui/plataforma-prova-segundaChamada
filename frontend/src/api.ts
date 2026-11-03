import {
  CalculoPrazo,
  Curso,
  Disciplina,
  ResumoGrade,
  Sessao,
  Solicitacao,
  SolicitacaoCriada,
} from './types';

function detectarBaseUrl(): string {
  const env = import.meta.env.VITE_API_URL as string | undefined;
  if (env) return env.replace(/\/$/, '');
  if (typeof window !== 'undefined' && window.location.port === '8000') return window.location.origin;
  return 'http://127.0.0.1:8000';
}

export const API_BASE = detectarBaseUrl();

const CHAVE_SESSAO = 'unimam.segunda-chamada.sessao';

export const sessaoStorage = {
  obter(): Sessao | null {
    try {
      const bruto = sessionStorage.getItem(CHAVE_SESSAO);
      return bruto ? (JSON.parse(bruto) as Sessao) : null;
    } catch {
      return null;
    }
  },
  salvar(sessao: Sessao) {
    sessionStorage.setItem(CHAVE_SESSAO, JSON.stringify(sessao));
  },
  limpar() {
    sessionStorage.removeItem(CHAVE_SESSAO);
  },
};

let aoExpirarSessao: () => void = () => {};
export function definirAoExpirarSessao(fn: () => void) {
  aoExpirarSessao = fn;
}

async function requisicao<T>(caminho: string, init: RequestInit = {}, autenticada = false): Promise<T> {
  const headers = new Headers(init.headers);
  if (autenticada) {
    const sessao = sessaoStorage.obter();
    if (sessao) headers.set('Authorization', `Bearer ${sessao.token}`);
  }

  let resposta: Response;
  try {
    resposta = await fetch(`${API_BASE}${caminho}`, { ...init, headers });
  } catch {
    throw new Error('Não foi possível conectar ao servidor. Verifique se o backend está em execução.');
  }

  if (resposta.status === 401 && autenticada) {
    sessaoStorage.limpar();
    aoExpirarSessao();
  }

  if (!resposta.ok) {
    let mensagem = 'Não foi possível concluir a operação.';
    try {
      const corpo = await resposta.json();
      if (typeof corpo?.detail === 'string') mensagem = corpo.detail;
      else if (Array.isArray(corpo?.detail)) mensagem = 'Verifique os dados informados.';
    } catch {
      /* ignore */
    }
    throw new Error(mensagem);
  }
  return resposta.json() as Promise<T>;
}

const json = (corpo: unknown): RequestInit => ({
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(corpo),
});

export const api = {
  // Autenticação
  login: (email: string, senha: string) =>
    requisicao<Sessao>('/auth/login', { method: 'POST', ...json({ email, senha }) }),
  me: () => requisicao<Sessao['usuario']>('/auth/me', {}, true),

  // Portal do Aluno (Público)
  cursos: () => requisicao<Curso[]>('/cursos'),
  disciplinas: (cursoId: number) => requisicao<Disciplina[]>(`/cursos/${cursoId}/disciplinas`),
  calcularPrazo: (dataProva: string) =>
    requisicao<CalculoPrazo>(`/solicitacoes/calcular-prazo?data_prova=${encodeURIComponent(dataProva)}`),
  criarSolicitacao: (dados: FormData) =>
    requisicao<SolicitacaoCriada>('/solicitacoes', { method: 'POST', body: dados }),
  acompanhar: (protocolo: string, termo: string) =>
    requisicao<Solicitacao>(
      `/solicitacoes/acompanhar?protocolo=${encodeURIComponent(protocolo)}&termo=${encodeURIComponent(termo)}`
    ),

  // Gestão / Detalhes para Análise
  solicitacao: (id: string) => requisicao<Solicitacao>(`/solicitacoes/${id}`, {}, true),

  // Secretaria
  filaSecretaria: (status?: string) =>
    requisicao<Solicitacao[]>(
      status ? `/secretaria/solicitacoes?status=${encodeURIComponent(status)}` : '/secretaria/solicitacoes',
      {},
      true
    ),
  analisarSecretaria: (id: string, decisao: 'deferido' | 'indeferido', motivo?: string) =>
    requisicao<Solicitacao>(
      `/secretaria/solicitacoes/${id}/analisar`,
      { method: 'PATCH', ...json({ status: decisao, motivo_rejeicao: motivo || null }) },
      true
    ),

  // Coordenação
  filaCoordenacao: (status?: string) =>
    requisicao<Solicitacao[]>(
      status ? `/coordenacao/solicitacoes?status=${encodeURIComponent(status)}` : '/coordenacao/solicitacoes',
      {},
      true
    ),
  analisarCoordenacao: (id: string, dados: FormData) =>
    requisicao<Solicitacao>(
      `/coordenacao/solicitacoes/${id}/analisar`,
      { method: 'PATCH', body: dados },
      true
    ),

  // URLs de visualização e download
  urlVerAtestado: (id: string) => {
    const tk = sessaoStorage.obter()?.token || '';
    return `${API_BASE}/solicitacoes/${id}/ver-atestado?token=${encodeURIComponent(tk)}`;
  },
  urlDownloadAtestado: (id: string) => {
    const tk = sessaoStorage.obter()?.token || '';
    return `${API_BASE}/solicitacoes/${id}/download-atestado?token=${encodeURIComponent(tk)}`;
  },
  urlVerProva: (id: string) => {
    const tk = sessaoStorage.obter()?.token || '';
    return `${API_BASE}/solicitacoes/${id}/ver-prova?token=${encodeURIComponent(tk)}`;
  },
  urlDownloadProva: (id: string) => {
    const tk = sessaoStorage.obter()?.token || '';
    return `${API_BASE}/solicitacoes/${id}/download-prova?token=${encodeURIComponent(tk)}`;
  },

  // Grade Curricular
  resumoGrade: () => requisicao<ResumoGrade>('/admin/resumo', {}, true),
  importarGrade: (arquivo: File) => {
    const dados = new FormData();
    dados.append('arquivo_csv', arquivo);
    return requisicao<{ mensagem: string; resumo: Record<string, number> }>(
      '/admin/importar-grade',
      { method: 'POST', body: dados },
      true
    );
  },
  urlModeloGrade: `${API_BASE}/admin/modelo-grade.csv`,
  urlModeloGradeExcel: `${API_BASE}/admin/modelo-grade.xlsx`,
};
