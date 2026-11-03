export type Perfil = 'secretaria' | 'coordenador';

export type SolicitacaoStatus =
  | 'aguardando_secretaria'
  | 'aguardando_coordenacao'
  | 'deferido'
  | 'indeferido';

export type ExigenciaPagamento = 'isento' | 'taxa_a_pagar' | 'a_definir';

export interface Usuario {
  id: string;
  nome: string;
  email: string;
  role: Perfil;
}

export interface Sessao {
  token: string;
  usuario: Usuario;
}

export interface Curso {
  id: number;
  nome: string;
}

export interface Disciplina {
  id: number;
  nome: string;
  curso_id: number;
  professor_nome: string;
}

export interface CalculoPrazo {
  data_prova: string;
  data_prova_br: string;
  data_limite_prazo: string;
  data_limite_prazo_br: string;
  dias_uteis_decorridos: number;
  prazo_maximo_dias_uteis: number;
  fora_do_prazo: boolean;
  resumo_prazo: string;
}

export interface Solicitacao {
  id: string;
  protocolo: string;
  aluno_nome: string;
  aluno_email: string;
  aluno_cpf: string;
  aluno_matricula?: string | null;
  disciplina_id: number;
  disciplina_nome: string;
  curso_id: number;
  curso_nome: string;
  professor_nome?: string;
  data_prova_informada: string;
  data_prova_br: string;
  justificativa: string;
  status: SolicitacaoStatus;
  parecer_secretaria?: 'deferido' | 'indeferido' | null;
  motivo_secretaria?: string | null;
  data_analise_secretaria?: string | null;
  analista_secretaria?: string | null;
  parecer_coordenacao?: 'deferido' | 'indeferido' | null;
  justificativa_coordenacao?: string | null;
  data_analise_coordenacao?: string | null;
  analista_coordenacao?: string | null;
  exigencia_pagamento: ExigenciaPagamento;
  caminho_atestado_storage?: string | null;
  nome_arquivo_atestado?: string | null;
  caminho_prova_storage?: string | null;
  nome_arquivo_prova?: string | null;
  data_envio_prova?: string | null;
  data_criacao: string;
  possui_prova: boolean;
  possui_atestado: boolean;
  fora_do_prazo: boolean;
  dias_uteis_decorridos: number;
  prazo_maximo_dias_uteis: number;
  data_limite_prazo_br: string;
  resumo_prazo?: string;
}

export interface SolicitacaoCriada extends CalculoPrazo {
  id: string;
  protocolo: string;
  aluno_nome: string;
  aluno_email: string;
  aluno_cpf: string;
  curso_nome: string;
  disciplina_nome: string;
  professor_nome: string;
  data_criacao: string;
}

export interface ResumoGrade {
  metricas: { cursos: number; disciplinas: number; solicitacoes: number };
  grade: Array<{
    id: number;
    disciplina_nome: string;
    curso_nome: string;
    professor_nome: string;
  }>;
}
