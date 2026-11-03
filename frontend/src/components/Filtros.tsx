import { useEffect, useMemo, useState } from 'react';
import { Solicitacao } from '../types';
import { normalizar, ROTULO_STATUS } from '../format';
import { Icon, ITENS_POR_PAGINA } from './ui';

export type FiltroStatus = '' | Solicitacao['status'] | 'fora_do_prazo';

export function useFiltros(lista: Solicitacao[]) {
  const [busca, setBusca] = useState('');
  const [curso, setCurso] = useState('');
  const [status, setStatus] = useState<FiltroStatus>('');
  const [pagina, setPagina] = useState(1);

  const cursos = useMemo(() => Array.from(new Set(lista.map((s) => s.curso_nome))).sort(), [lista]);

  const filtrada = useMemo(() => {
    const termo = normalizar(busca.trim());
    return lista.filter((s) => {
      if (curso && s.curso_nome !== curso) return false;
      if (status === 'fora_do_prazo' && !s.fora_do_prazo) return false;
      if (status && status !== 'fora_do_prazo' && s.status !== status) return false;
      if (!termo) return true;
      return normalizar(
        `${s.protocolo} ${s.aluno_nome} ${s.aluno_email} ${s.aluno_cpf} ${s.disciplina_nome}`
      ).includes(termo);
    });
  }, [lista, busca, curso, status]);

  useEffect(() => setPagina(1), [busca, curso, status]);

  const paginada = filtrada.slice((pagina - 1) * ITENS_POR_PAGINA, pagina * ITENS_POR_PAGINA);

  return { busca, setBusca, curso, setCurso, status, setStatus, pagina, setPagina, cursos, filtrada, paginada };
}

export function BarraFiltros({
  f,
  onAtualizar,
  carregando,
  statusDisponiveis = ['aguardando_secretaria', 'aguardando_coordenacao', 'deferido', 'indeferido'],
}: {
  f: ReturnType<typeof useFiltros>;
  onAtualizar: () => void;
  carregando?: boolean;
  statusDisponiveis?: Solicitacao['status'][];
}) {
  return (
    <div className="filtros">
      <div className="busca">
        <Icon name="search" size={16} />
        <input
          value={f.busca}
          onChange={(e) => f.setBusca(e.target.value)}
          placeholder="Buscar por protocolo, aluno, CPF ou disciplina"
        />
      </div>
      <select value={f.curso} onChange={(e) => f.setCurso(e.target.value)} aria-label="Curso">
        <option value="">Todos os cursos</option>
        {f.cursos.map((c) => (
          <option key={c} value={c}>
            {c}
          </option>
        ))}
      </select>
      <select value={f.status} onChange={(e) => f.setStatus(e.target.value as FiltroStatus)} aria-label="Status">
        <option value="">Todos os status</option>
        {statusDisponiveis.map((s) => (
          <option key={s} value={s}>
            {ROTULO_STATUS[s]}
          </option>
        ))}
        <option value="fora_do_prazo">Fora do prazo</option>
      </select>
      <button type="button" className="btn btn-secundario" onClick={onAtualizar} disabled={carregando}>
        <Icon name="refresh" size={15} className={carregando ? 'girando' : ''} />
        Atualizar
      </button>
    </div>
  );
}
