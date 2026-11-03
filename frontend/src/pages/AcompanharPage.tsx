import { FormEvent, useState } from 'react';
import { api } from '../api';
import { Solicitacao } from '../types';
import { formatarCpf, formatarDataHora, ROTULO_PAGAMENTO } from '../format';
import { Icon, PagamentoBadge, StatusBadge, useToast } from '../components/ui';
import { Campo } from './SolicitarPage';

type EstadoEtapa = 'concluida' | 'atual' | 'pendente' | 'recusada';

export function AcompanharPage() {
  const toast = useToast();
  const [protocolo, setProtocolo] = useState('');
  const [termo, setTermo] = useState('');
  const [buscando, setBuscando] = useState(false);
  const [resultado, setResultado] = useState<Solicitacao | null>(null);

  async function consultar(e: FormEvent) {
    e.preventDefault();
    setBuscando(true);
    setResultado(null);
    try {
      setResultado(await api.acompanhar(protocolo, termo));
    } catch (err) {
      toast((err as Error).message, 'erro');
    } finally {
      setBuscando(false);
    }
  }

  return (
    <div className="coluna-estreita">
      <form className="cartao formulario" onSubmit={consultar}>
        <div className="campos c2">
          <Campo rotulo="Número do Protocolo">
            <input
              value={protocolo}
              onChange={(e) => setProtocolo(e.target.value.toUpperCase())}
              placeholder="UNIMAM-2026-00000"
              required
              className="mono"
            />
          </Campo>
          <Campo rotulo="CPF ou E-mail informado">
            <input
              value={termo}
              onChange={(e) => setTermo(e.target.value)}
              placeholder="000.000.000-00 ou seu e-mail"
              required
            />
          </Campo>
        </div>
        <div className="formulario-rodape">
          <button type="submit" className="btn btn-destaque" disabled={buscando}>
            {buscando ? <span className="spinner" /> : <Icon name="search" size={16} />}
            Consultar Andamento
          </button>
        </div>
      </form>

      {resultado && <ResultadoAcompanhamento r={resultado} />}
    </div>
  );
}

function ResultadoAcompanhamento({ r }: { r: Solicitacao }) {
  const recusado = r.status === 'indeferido';
  const concluido = r.status === 'deferido';

  const etapas: Array<{ titulo: string; descricao: string; estado: EstadoEtapa; data?: string | null }> = [
    {
      titulo: '1. Solicitação Protocolada',
      descricao: 'Requerimento e atestado recebidos no sistema.',
      estado: 'concluida',
      data: r.data_criacao,
    },
    {
      titulo: '2. Validação pela Secretaria Acadêmica',
      descricao: r.parecer_secretaria === 'indeferido'
        ? 'Indeferido pela Secretaria.'
        : r.parecer_secretaria === 'deferido'
          ? 'Documento conferido e deferido para juntada à ata.'
          : 'Em análise documental na Secretaria.',
      estado: r.parecer_secretaria === 'indeferido'
        ? 'recusada'
        : r.parecer_secretaria === 'deferido'
          ? 'concluida'
          : 'atual',
      data: r.data_analise_secretaria,
    },
    {
      titulo: '3. Análise da Coordenação & Avaliação',
      descricao: r.parecer_coordenacao === 'indeferido'
        ? 'Indeferido pela Coordenação.'
        : r.parecer_coordenacao === 'deferido'
          ? `Deferido (${ROTULO_PAGAMENTO[r.exigencia_pagamento]}). Prova anexada.`
          : r.parecer_secretaria === 'deferido'
            ? 'Em análise de justificativa e anexo da prova pela Coordenação.'
            : 'Aguardando validação prévia da Secretaria.',
      estado: r.parecer_coordenacao === 'indeferido'
        ? 'recusada'
        : r.parecer_coordenacao === 'deferido'
          ? 'concluida'
          : r.parecer_secretaria === 'deferido'
            ? 'atual'
            : 'pendente',
      data: r.data_analise_coordenacao || r.data_envio_prova,
    },
  ];

  return (
    <div className="cartao acompanhamento">
      <div className="acompanhamento-topo">
        <div>
          <span className="mono texto-suave">{r.protocolo}</span>
          <h2>{r.disciplina_nome}</h2>
          <span className="texto-suave">
            {r.curso_nome} · Estudante: <strong>{r.aluno_nome}</strong> (CPF: {formatarCpf(r.aluno_cpf)})
          </span>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6 }}>
          <StatusBadge status={r.status} />
          {r.exigencia_pagamento !== 'a_definir' && <PagamentoBadge exigencia={r.exigencia_pagamento} />}
        </div>
      </div>

      <ol className="linha-tempo">
        {etapas.map((e) => (
          <li key={e.titulo} className={`etapa etapa-${e.estado}`}>
            <span className="etapa-marcador">
              {e.estado === 'concluida' && <Icon name="check" size={13} />}
              {e.estado === 'recusada' && <Icon name="x" size={13} />}
            </span>
            <div>
              <strong>{e.titulo}</strong>
              <span>{e.descricao}</span>
              {e.data && e.estado !== 'pendente' && <time>{formatarDataHora(e.data)}</time>}
            </div>
          </li>
        ))}
      </ol>

      {recusado && (r.motivo_secretaria || r.justificativa_coordenacao) && (
        <div className="alerta alerta-vermelho" style={{ marginTop: 18 }}>
          <Icon name="alert" size={17} />
          <div>
            <strong>Motivo do Indeferimento:</strong>
            <p style={{ marginTop: 4 }}>{r.motivo_secretaria || r.justificativa_coordenacao}</p>
          </div>
        </div>
      )}

      {concluido && r.exigencia_pagamento === 'taxa_a_pagar' && (
        <div className="alerta alerta-ambar" style={{ marginTop: 18 }}>
          <Icon name="alert" size={20} />
          <div>
            <strong style={{ fontSize: 14 }}>Atenção: Segunda Chamada Deferida com Taxa a Pagar!</strong>
            <p style={{ marginTop: 4, lineHeight: 1.5 }}>
              Sua solicitação foi autorizada pela Coordenação, porém com <strong>exigência de pagamento de taxa regimental</strong>.
              É necessário comparecer à <strong>Secretaria Acadêmica / Tesouraria da UNIMAM</strong> para efetuar o pagamento dentro do prazo para que sua avaliação seja impressa e aplicada no calendário institucional.
            </p>
          </div>
        </div>
      )}

      {concluido && r.exigencia_pagamento === 'isento' && (
        <div className="alerta alerta-verde" style={{ marginTop: 18 }}>
          <Icon name="checkCircle" size={20} />
          <div>
            <strong style={{ fontSize: 14 }}>Segunda Chamada Deferida com Isenção de Taxa!</strong>
            <p style={{ marginTop: 4, lineHeight: 1.5 }}>
              Você está <strong>isento(a) de taxa regimental</strong>. A avaliação de segunda chamada já está autorizada e a Secretaria realizará a impressão física para aplicação conforme o calendário acadêmico.
            </p>
          </div>
        </div>
      )}

      {concluido && r.exigencia_pagamento === 'a_definir' && (
        <div className="alerta alerta-azul" style={{ marginTop: 18 }}>
          <Icon name="info" size={20} />
          <div>
            <strong style={{ fontSize: 14 }}>Segunda Chamada Deferida!</strong>
            <p style={{ marginTop: 4, lineHeight: 1.5 }}>
              Sua avaliação está autorizada. A definição sobre eventual taxa ou isenção está sendo finalizada pela Coordenação.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
