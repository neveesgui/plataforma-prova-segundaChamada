import { ExigenciaPagamento, Perfil, SolicitacaoStatus } from './types';

export function formatarData(iso?: string | null): string {
  if (!iso) return '—';
  const [a, m, d] = iso.slice(0, 10).split('-');
  return `${d}/${m}/${a}`;
}

export function formatarDataHora(iso?: string | null): string {
  if (!iso) return '—';
  const data = new Date(iso);
  if (Number.isNaN(data.getTime())) return formatarData(iso);
  return data.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function hojeIso(deslocamentoDias = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + deslocamentoDias);
  const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

export function formatarCpf(cpf?: string | null): string {
  if (!cpf) return '—';
  const limpo = cpf.replace(/\D/g, '');
  if (limpo.length !== 11) return cpf;
  return `${limpo.slice(0, 3)}.${limpo.slice(3, 6)}.${limpo.slice(6, 9)}-${limpo.slice(9)}`;
}

export function mascararCpfInput(valor: string): string {
  const limpo = valor.replace(/\D/g, '').slice(0, 11);
  if (limpo.length <= 3) return limpo;
  if (limpo.length <= 6) return `${limpo.slice(0, 3)}.${limpo.slice(3)}`;
  if (limpo.length <= 9) return `${limpo.slice(0, 3)}.${limpo.slice(3, 6)}.${limpo.slice(6)}`;
  return `${limpo.slice(0, 3)}.${limpo.slice(3, 6)}.${limpo.slice(6, 9)}-${limpo.slice(9)}`;
}

export const ROTULO_STATUS: Record<SolicitacaoStatus, string> = {
  aguardando_secretaria: 'Aguardando Secretaria',
  aguardando_coordenacao: 'Aguardando Coordenação',
  deferido: 'Deferido',
  indeferido: 'Indeferido',
};

export const ROTULO_PAGAMENTO: Record<ExigenciaPagamento, string> = {
  isento: 'Isento de Taxa',
  taxa_a_pagar: 'Taxa a Pagar',
  a_definir: 'A definir',
};

export const ROTULO_PERFIL: Record<Perfil, string> = {
  secretaria: 'Secretaria Acadêmica',
  coordenador: 'Coordenação de Graduação',
};

export function tamanhoArquivo(bytes: number): string {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}
