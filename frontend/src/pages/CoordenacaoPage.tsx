import { api } from '../api';
import { formatarCpf } from '../format';
import {
  CabecalhoPagina,
  Carregando,
  Icon,
  Kpi,
  PagamentoBadge,
  Paginacao,
  StatusBadge,
  useCarregar,
  Vazio,
} from '../components/ui';
import { BarraFiltros, useFiltros } from '../components/Filtros';

export function CoordenacaoPage({
  onAnalisar,
}: {
  onAnalisar?: (id: string) => void;
}) {
  const { dados: solicitacoes, carregando, recarregar } = useCarregar(api.filaCoordenacao, []);
  const f = useFiltros(solicitacoes);

  // Métricas da Coordenação
  const total = solicitacoes.length;
  const aguardandoCoord = solicitacoes.filter((s) => s.status === 'aguardando_coordenacao').length;
  const deferidos = solicitacoes.filter((s) => s.status === 'deferido').length;
  const indeferidos = solicitacoes.filter((s) => s.status === 'indeferido').length;
  const provasAnexadas = solicitacoes.filter((s) => s.possui_prova).length;
  const isentos = solicitacoes.filter((s) => s.exigencia_pagamento === 'isento').length;

  return (
    <div className="painel-secao">
      <CabecalhoPagina
        titulo="Painel da Coordenação de Curso"
        descricao="Avaliação pedagógica das justificativas, definição regimental de isenção ou pagamento de taxa e upload das avaliações oficiais."
      />

      <div className="kpis-grade">
        <Kpi
          rotulo="Total no Curso"
          valor={total}
          icone="layers"
          tom="neutro"
          ativo={f.status === ''}
          onClick={() => f.setStatus('')}
        />
        <Kpi
          rotulo="Aguardando Coordenação"
          valor={aguardandoCoord}
          icone="clock"
          tom="ambar"
          ativo={f.status === 'aguardando_coordenacao'}
          onClick={() => f.setStatus(f.status === 'aguardando_coordenacao' ? '' : 'aguardando_coordenacao')}
        />
        <Kpi
          rotulo="Deferidos"
          valor={deferidos}
          icone="checkCircle"
          tom="verde"
          ativo={f.status === 'deferido'}
          onClick={() => f.setStatus(f.status === 'deferido' ? '' : 'deferido')}
        />
        <Kpi
          rotulo="Provas Anexadas"
          valor={provasAnexadas}
          icone="fileCheck"
          tom="verde"
          ativo={false}
          onClick={() => {}}
        />
        <Kpi
          rotulo="Isenções de Taxa"
          valor={isentos}
          icone="checkCircle"
          tom="azul"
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
          <Carregando texto="Carregando solicitações sob responsabilidade da Coordenação…" />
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
                  <th style={{ width: 160, textAlign: 'center' }}>Parecer Secretaria</th>
                  <th style={{ width: 165, textAlign: 'center' }}>Taxa Definida</th>
                  <th style={{ width: 140, textAlign: 'center' }}>Avaliação Anexada</th>
                  <th style={{ width: 155, textAlign: 'center' }}>Status</th>
                  <th style={{ width: 140, textAlign: 'center' }} className="coluna-acao-fixa">
                    Ação
                  </th>
                </tr>
              </thead>
              <tbody>
                {f.paginada.map((s, idx) => {
                  const numero = (f.pagina - 1) * 10 + idx + 1;
                  const pendenteCoord = s.status === 'aguardando_coordenacao';

                  return (
                    <tr key={s.id} className={pendenteCoord ? 'linha-destaque-pendente' : ''}>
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
                        <span className="texto-data-prova">{s.data_prova_br}</span>
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        {s.parecer_secretaria === 'deferido' && (
                          <span className="badge badge-deferido" title="Validado pela Secretaria">
                            ✓ Validado
                          </span>
                        )}
                        {s.parecer_secretaria === 'indeferido' && (
                          <span className="badge badge-indeferido" title={s.motivo_secretaria || ''}>
                            ✕ Indeferido
                          </span>
                        )}
                        {!s.parecer_secretaria && (
                          <span className="badge badge-aguardando_secretaria">Aguardando Sec.</span>
                        )}
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <PagamentoBadge exigencia={s.exigencia_pagamento} />
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        {s.possui_prova ? (
                          <span
                            className="texto-verde"
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 5,
                              fontSize: 13,
                              fontWeight: 700,
                            }}
                          >
                            <Icon name="checkCircle" size={14} />
                            Anexada
                          </span>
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
                          title="Abrir tela de análise, deliberação da taxa e anexo da prova"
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
            {f.paginada.map((s) => (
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
                      <span className="campo-subrotulo">Parecer Secretaria</span>
                      {s.parecer_secretaria === 'deferido' ? (
                        <span className="badge badge-deferido">✓ Validado</span>
                      ) : s.parecer_secretaria === 'indeferido' ? (
                        <span className="badge badge-indeferido">✕ Indeferido</span>
                      ) : (
                        <span className="badge badge-aguardando_secretaria">Aguardando</span>
                      )}
                    </div>
                  </div>

                  <div style={{ marginTop: 10 }}>
                    <span className="campo-subrotulo">Taxa da Segunda Chamada</span>
                    <div style={{ marginTop: 3 }}>
                      <PagamentoBadge exigencia={s.exigencia_pagamento} />
                    </div>
                  </div>

                  <div style={{ marginTop: 8 }}>
                    <span className="campo-subrotulo">Avaliação Oficial</span>
                    <span
                      style={{
                        fontSize: 12,
                        fontWeight: 600,
                        color: s.possui_prova ? 'var(--sucesso)' : 'var(--texto-suave)',
                      }}
                    >
                      {s.possui_prova ? '✓ Prova Anexada pela Coordenação' : 'Pendente de anexo da avaliação'}
                    </span>
                  </div>
                </div>

                <div className="card-mobile-rodape">
                  <button
                    type="button"
                    className="btn btn-bloco btn-destaque"
                    onClick={() => onAnalisar?.(s.id)}
                  >
                    <Icon name="checkCircle" size={16} />
                    <span>Analisar / Deliberar</span>
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div style={{ marginTop: 16 }}>
            <Paginacao total={f.filtrada.length} pagina={f.pagina} onChange={f.setPagina} />
          </div>
        </>
      )}
    </div>
  );
}
