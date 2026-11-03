import { api } from '../api';
import { formatarCpf } from '../format';
import {
  CabecalhoPagina,
  Carregando,
  Icon,
  Kpi,
  PagamentoBadge,
  Paginacao,
  PrazoBadge,
  StatusBadge,
  useCarregar,
  Vazio,
} from '../components/ui';
import { BarraFiltros, useFiltros } from '../components/Filtros';

export function SecretariaPage({
  onAnalisar,
}: {
  onAnalisar?: (id: string) => void;
}) {
  const { dados: solicitacoes, carregando, recarregar } = useCarregar(api.filaSecretaria, []);
  const f = useFiltros(solicitacoes);

  // Métricas
  const total = solicitacoes.length;
  const aguardandoSec = solicitacoes.filter((s) => s.status === 'aguardando_secretaria').length;
  const aguardandoCoord = solicitacoes.filter((s) => s.status === 'aguardando_coordenacao').length;
  const deferidos = solicitacoes.filter((s) => s.status === 'deferido').length;
  const indeferidos = solicitacoes.filter((s) => s.status === 'indeferido').length;
  const provasProntas = solicitacoes.filter((s) => s.possui_prova).length;

  return (
    <div className="painel-secao">
      <CabecalhoPagina
        titulo="Dashboard da Secretaria Acadêmica"
        descricao="Validação de atestados médicos para ata institucional, controle de prazos regimentais e download de avaliações para impressão física."
      />

      {/* Grade de KPIs com contraste limpo e filtros rápidos */}
      <div className="kpis-grade">
        <Kpi
          rotulo="Total Geral"
          valor={total}
          icone="layers"
          tom="neutro"
          ativo={f.status === ''}
          onClick={() => f.setStatus('')}
        />
        <Kpi
          rotulo="Aguardando Secretaria"
          valor={aguardandoSec}
          icone="clock"
          tom="ambar"
          ativo={f.status === 'aguardando_secretaria'}
          onClick={() => f.setStatus(f.status === 'aguardando_secretaria' ? '' : 'aguardando_secretaria')}
        />
        <Kpi
          rotulo="Aguardando Coordenação"
          valor={aguardandoCoord}
          icone="clipboard"
          tom="azul"
          ativo={f.status === 'aguardando_coordenacao'}
          onClick={() => f.setStatus(f.status === 'aguardando_coordenacao' ? '' : 'aguardando_coordenacao')}
        />
        <Kpi
          rotulo="Deferidos / Aprovados"
          valor={deferidos}
          icone="checkCircle"
          tom="verde"
          ativo={f.status === 'deferido'}
          onClick={() => f.setStatus(f.status === 'deferido' ? '' : 'deferido')}
        />
        <Kpi
          rotulo="Provas p/ Impressão"
          valor={provasProntas}
          icone="printer"
          tom="verde"
          ativo={false}
          onClick={() => {}}
        />
        <Kpi
          rotulo="Indeferidos"
          valor={indeferidos}
          icone="xCircle"
          tom="vermelho"
          ativo={f.status === 'indeferido'}
          onClick={() => f.setStatus(f.status === 'indeferido' ? '' : 'indeferido')}
        />
      </div>

      <BarraFiltros f={f} onAtualizar={recarregar} carregando={carregando} />

      {carregando ? (
        <div className="tabela-container" style={{ padding: 32 }}>
          <Carregando texto="Carregando fila da Secretaria Acadêmica…" />
        </div>
      ) : f.filtrada.length === 0 ? (
        <div className="tabela-container">
          <Vazio titulo="Nenhuma solicitação encontrada" descricao="Tente alterar os termos de busca ou filtros." />
        </div>
      ) : (
        <>
          {/* ======================================================== */}
          {/* VISÃO DESKTOP & TABLET: TABELA COM ROLAGEM HORIZONTAL     */}
          {/* ======================================================== */}
          <div className="tabela-container tabela-desktop-view">
            <table className="tabela">
              <thead>
                <tr>
                  <th style={{ width: 45, textAlign: 'center' }}>#</th>
                  <th style={{ width: 175 }}>Protocolo / CPF</th>
                  <th style={{ minWidth: 200 }}>Aluno</th>
                  <th style={{ minWidth: 210 }}>Curso / Disciplina</th>
                  <th style={{ width: 145 }}>Data da Prova</th>
                  <th style={{ width: 165, textAlign: 'center' }}>Taxa Regimental</th>
                  <th style={{ width: 175, textAlign: 'center' }}>Documento (Aluno)</th>
                  <th style={{ width: 135, textAlign: 'center' }}>Avaliação Oficial</th>
                  <th style={{ width: 155, textAlign: 'center' }}>Status</th>
                  <th style={{ width: 130, textAlign: 'center' }} className="coluna-acao-fixa">
                    Ação
                  </th>
                </tr>
              </thead>
              <tbody>
                {f.paginada.map((s, idx) => {
                  const numero = (f.pagina - 1) * 10 + idx + 1;
                  const pendenteSec = s.status === 'aguardando_secretaria';
                  const urlDownloadAtestado = api.urlDownloadAtestado(s.id);
                  const urlDownloadProva = api.urlDownloadProva(s.id);

                  return (
                    <tr key={s.id} className={pendenteSec ? 'linha-destaque-pendente' : ''}>
                      <td className="mono texto-suave" style={{ textAlign: 'center', fontSize: 13 }}>
                        {numero}
                      </td>
                      <td>
                        <div className="tabela-celula-dupla tabela-protocolo-cpf">
                          <strong className="mono texto-protocolo">{s.protocolo}</strong>
                          <span className="mono texto-cpf">CPF: {formatarCpf(s.aluno_cpf)}</span>
                        </div>
                      </td>
                      <td>
                        <div className="tabela-celula-dupla">
                          <strong className="texto-aluno-nome">{s.aluno_nome}</strong>
                          <span className="texto-aluno-email">{s.aluno_email}</span>
                        </div>
                      </td>
                      <td>
                        <div className="tabela-celula-dupla">
                          <strong className="texto-disciplina-nome">{s.disciplina_nome}</strong>
                          <span className="texto-curso-nome">{s.curso_nome}</span>
                        </div>
                      </td>
                      <td>
                        <div className="tabela-celula-dupla">
                          <span className="texto-data-prova">{s.data_prova_br}</span>
                          <PrazoBadge fora={s.fora_do_prazo} dias={s.dias_uteis_decorridos} />
                        </div>
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <PagamentoBadge exigencia={s.exigencia_pagamento} />
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        {s.possui_atestado ? (
                          <a
                            href={urlDownloadAtestado}
                            download
                            className="btn-acao-icone"
                            title="Baixar comprovante / atestado do discente para juntar à ata"
                          >
                            <Icon name="download" size={14} />
                            <span>Baixar Documento</span>
                          </a>
                        ) : (
                          <span className="texto-suave" style={{ fontSize: 13 }}>
                            —
                          </span>
                        )}
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        {s.possui_prova ? (
                          <a
                            href={urlDownloadProva}
                            download
                            className="btn-acao-icone btn-acao-prova"
                            title="Baixar avaliação anexada pela Coordenação para impressão física"
                          >
                            <Icon name="printer" size={14} />
                            <span>Imprimir</span>
                          </a>
                        ) : (
                          <span className="texto-suave" style={{ fontSize: 12 }}>
                            Pendente
                          </span>
                        )}
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <StatusBadge status={s.status} />
                      </td>
                      <td style={{ textAlign: 'center' }} className="coluna-acao-fixa">
                        <button
                          type="button"
                          className="btn btn-sm btn-destaque btn-acao-tabela"
                          onClick={() => onAnalisar?.(s.id)}
                          title="Abrir tela de análise e deliberação da solicitação"
                        >
                          <Icon name="checkCircle" size={14} />
                          <span>Analisar</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* ======================================================== */}
          {/* VISÃO MOBILE: CARDS RESPONSIVOS PARA SMARTPHONES (HIG)   */}
          {/* ======================================================== */}
          <div className="cards-mobile-view">
            {f.paginada.map((s) => {
              const urlDownloadAtestado = api.urlDownloadAtestado(s.id);
              const urlDownloadProva = api.urlDownloadProva(s.id);

              return (
                <div key={s.id} className="card-mobile-solicitacao">
                  <div className="card-mobile-topo">
                    <div className="card-mobile-protocolo">
                      <strong className="mono">{s.protocolo}</strong>
                      <span className="mono">CPF: {formatarCpf(s.aluno_cpf)}</span>
                    </div>
                    <StatusBadge status={s.status} />
                  </div>

                  <div className="card-mobile-corpo">
                    <div>
                      <span className="campo-subrotulo">Estudante</span>
                      <strong className="texto-aluno-nome">{s.aluno_nome}</strong>
                      <span className="texto-aluno-email">{s.aluno_email}</span>
                    </div>

                    <div style={{ marginTop: 8 }}>
                      <span className="campo-subrotulo">Disciplina / Curso</span>
                      <strong className="texto-disciplina-nome">{s.disciplina_nome}</strong>
                      <span className="texto-curso-nome">{s.curso_nome}</span>
                    </div>

                    <div className="card-mobile-linha-dupla" style={{ marginTop: 8 }}>
                      <div>
                        <span className="campo-subrotulo">Data da Prova</span>
                        <strong style={{ fontSize: 13 }}>{s.data_prova_br}</strong>
                      </div>
                      <div>
                        <span className="campo-subrotulo">Prazo Regimental</span>
                        <PrazoBadge fora={s.fora_do_prazo} dias={s.dias_uteis_decorridos} />
                      </div>
                    </div>

                    <div style={{ marginTop: 10 }}>
                      <span className="campo-subrotulo">Taxa da Segunda Chamada</span>
                      <div style={{ marginTop: 3 }}>
                        <PagamentoBadge exigencia={s.exigencia_pagamento} />
                      </div>
                    </div>

                    <div className="card-mobile-botoes-anexos" style={{ marginTop: 12 }}>
                      {s.possui_atestado && (
                        <a href={urlDownloadAtestado} download className="btn-acao-icone" style={{ flex: 1 }}>
                          <Icon name="download" size={14} />
                          <span>Baixar Documento</span>
                        </a>
                      )}
                      {s.possui_prova && (
                        <a
                          href={urlDownloadProva}
                          download
                          className="btn-acao-icone btn-acao-prova"
                          style={{ flex: 1 }}
                        >
                          <Icon name="printer" size={14} />
                          <span>Imprimir Prova</span>
                        </a>
                      )}
                    </div>
                  </div>

                  <div className="card-mobile-rodape">
                    <button
                      type="button"
                      className="btn btn-bloco btn-destaque"
                      onClick={() => onAnalisar?.(s.id)}
                    >
                      <Icon name="checkCircle" size={16} />
                      <span>Analisar Requerimento</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div style={{ marginTop: 16 }}>
            <Paginacao total={f.filtrada.length} pagina={f.pagina} onChange={f.setPagina} />
          </div>
        </>
      )}
    </div>
  );
}
