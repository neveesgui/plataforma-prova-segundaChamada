import { useEffect, useState } from 'react';
import { api } from '../api';
import { ExigenciaPagamento, Perfil, Solicitacao } from '../types';
import { formatarCpf, formatarDataHora, ROTULO_PAGAMENTO } from '../format';
import { Rodape } from '../components/Layout';
import {
  Aviso,
  Carregando,
  Icon,
  PagamentoBadge,
  PrazoBadge,
  StatusBadge,
  useToast,
} from '../components/ui';

export function AnalisePage({
  solicitacaoId,
  perfil,
  onVoltar,
  onAtualizado,
}: {
  solicitacaoId: string;
  perfil: Perfil;
  onVoltar: () => void;
  onAtualizado?: (atualizada: Solicitacao) => void;
}) {
  const toast = useToast();
  const [solicitacao, setSolicitacao] = useState<Solicitacao | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);

  // Formulário Secretaria
  const [motivoRejeicaoSec, setMotivoRejeicaoSec] = useState('');
  const [mostrarCampoIndeferirSec, setMostrarCampoIndeferirSec] = useState(false);

  // Formulário Coordenação
  const [pagamentoCoord, setPagamentoCoord] = useState<ExigenciaPagamento>('isento');
  const [justificativaCoord, setJustificativaCoord] = useState('');
  const [arquivoProva, setArquivoProva] = useState<File | null>(null);
  const [mostrarCampoIndeferirCoord, setMostrarCampoIndeferirCoord] = useState(false);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    carregar();
  }, [solicitacaoId]);

  useEffect(() => {
    if (!carregando) {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
      const el = document.getElementById('analise-topo-ancora');
      if (el) el.scrollIntoView({ behavior: 'instant', block: 'start' });
    }
  }, [carregando]);

  async function carregar() {
    setCarregando(true);
    try {
      const dados = await api.solicitacao(solicitacaoId);
      setSolicitacao(dados);
      if (dados.exigencia_pagamento && dados.exigencia_pagamento !== 'a_definir') {
        setPagamentoCoord(dados.exigencia_pagamento);
      }
      if (dados.justificativa_coordenacao) {
        setJustificativaCoord(dados.justificativa_coordenacao);
      }
      if (dados.motivo_secretaria) {
        setMotivoRejeicaoSec(dados.motivo_secretaria);
      }
    } catch (e) {
      toast((e as Error).message, 'erro');
    } finally {
      setCarregando(false);
    }
  }

  // Ação da Secretaria
  async function deliberarSecretaria(decisao: 'deferido' | 'indeferido') {
    if (decisao === 'indeferido' && motivoRejeicaoSec.trim().length < 5) {
      setMostrarCampoIndeferirSec(true);
      return toast('Informe a justificativa do indeferimento pela Secretaria.', 'erro');
    }

    setSalvando(true);
    try {
      const atualizada = await api.analisarSecretaria(
        solicitacaoId,
        decisao,
        decisao === 'indeferido' ? motivoRejeicaoSec : undefined
      );
      setSolicitacao(atualizada);
      onAtualizado?.(atualizada);
      toast(
        decisao === 'deferido'
          ? 'Solicitação deferida pela Secretaria! Encaminhada para a Coordenação.'
          : 'Solicitação indeferida pela Secretaria com registro de motivo.',
        'sucesso'
      );
    } catch (e) {
      toast((e as Error).message, 'erro');
    } finally {
      setSalvando(false);
    }
  }

  // Ação da Coordenação
  async function deliberarCoordenacao(decisao: 'deferido' | 'indeferido') {
    if (decisao === 'indeferido' && justificativaCoord.trim().length < 5) {
      setMostrarCampoIndeferirCoord(true);
      return toast('Informe o parecer / justificativa da Coordenação.', 'erro');
    }

    setSalvando(true);
    try {
      const fd = new FormData();
      fd.append('status', decisao);
      fd.append('exigencia_pagamento', pagamentoCoord);
      if (justificativaCoord.trim()) {
        fd.append('justificativa_coordenacao', justificativaCoord.trim());
      }
      if (arquivoProva) {
        fd.append('arquivo_prova', arquivoProva);
      }

      const atualizada = await api.analisarCoordenacao(solicitacaoId, fd);
      setSolicitacao(atualizada);
      onAtualizado?.(atualizada);
      toast(
        decisao === 'deferido'
          ? 'Avaliação deferida pela Coordenação! Informações enviadas para a Secretaria.'
          : 'Solicitação indeferida pela Coordenação.',
        'sucesso'
      );
    } catch (e) {
      toast((e as Error).message, 'erro');
    } finally {
      setSalvando(false);
    }
  }

  if (carregando || !solicitacao) {
    return (
      <div className="painel-secao" style={{ padding: 40 }}>
        <Carregando texto="Carregando detalhes da solicitação..." />
      </div>
    );
  }

  const s = solicitacao;
  const urlDownloadAtestado = api.urlDownloadAtestado(s.id);
  const urlVerAtestado = api.urlVerAtestado(s.id);
  const urlDownloadProva = api.urlDownloadProva(s.id);
  const urlVerProva = api.urlVerProva(s.id);

  return (
    <div className="pagina-analise">
      <div id="analise-topo-ancora" style={{ height: 0, overflow: 'hidden' }} />

      {/* Barra de Topo da Página de Análise */}
      <div className="analise-topo-barra">
        <button type="button" className="btn btn-secundario btn-sm" onClick={onVoltar}>
          <Icon name="chevronLeft" size={16} />
          Voltar para a Fila
        </button>

        <div className="analise-topo-meta">
          <span className="mono protocolo-chip">{s.protocolo}</span>
          <StatusBadge status={s.status} />
          <PagamentoBadge exigencia={s.exigencia_pagamento} />
        </div>
      </div>

      <div className="analise-layout-duplo">
        {/* ======================================================== */}
        {/* COLUNA ESQUERDA: DADOS DO ALUNO, JUSTIFICATIVA E ANEXOS   */}
        {/* ======================================================== */}
        <div className="analise-coluna-dados">
          {/* Card: Dados do Aluno e da Avaliação */}
          <div className="cartao analise-cartao">
            <h3 className="analise-card-titulo">
              <Icon name="users" size={18} />
              Identificação do Requerente
            </h3>

            <div className="grade-detalhes-dupla">
              <div>
                <span className="campo-subrotulo">Nome do Estudante</span>
                <strong style={{ fontSize: 16 }}>{s.aluno_nome}</strong>
              </div>
              <div>
                <span className="campo-subrotulo">CPF do Aluno</span>
                <strong className="mono" style={{ fontSize: 15, color: 'var(--primaria)' }}>
                  {formatarCpf(s.aluno_cpf)}
                </strong>
              </div>
              <div>
                <span className="campo-subrotulo">E-mail de Contato</span>
                <span>{s.aluno_email}</span>
              </div>
              <div>
                <span className="campo-subrotulo">Curso de Graduação</span>
                <strong>{s.curso_nome}</strong>
              </div>
              <div>
                <span className="campo-subrotulo">Disciplina da 2ª Chamada</span>
                <strong style={{ color: 'var(--unimam-green)' }}>{s.disciplina_nome}</strong>
              </div>
              <div>
                <span className="campo-subrotulo">Data da Prova Original</span>
                <strong>{s.data_prova_br}</strong>
              </div>
              <div>
                <span className="campo-subrotulo">Data do Protocolo</span>
                <span>{formatarDataHora(s.data_criacao)}</span>
              </div>
              <div>
                <span className="campo-subrotulo">Prazo Regimental (3 dias úteis)</span>
                <PrazoBadge fora={s.fora_do_prazo} dias={s.dias_uteis_decorridos} />
              </div>
            </div>

            {s.fora_do_prazo && (
              <div className="alerta alerta-ambar" style={{ marginTop: 14 }}>
                <Icon name="alert" size={17} />
                <span>
                  <strong>Alerta de Prazo:</strong> O pedido foi protocolado com {s.dias_uteis_decorridos} dias úteis
                  após a prova (limite máximo regimental: 3 dias úteis).
                </span>
              </div>
            )}
          </div>

          {/* Card: Justificativa */}
          <div className="cartao analise-cartao">
            <h3 className="analise-card-titulo">
              <Icon name="clipboard" size={18} />
              Justificativa Apresentada pelo Aluno
            </h3>
            <div className="caixa-texto-justificativa">
              <p>{s.justificativa || 'Sem justificativa informada.'}</p>
            </div>
          </div>

          {/* Card: Atestado Médico para a Ata */}
          <div className="cartao analise-cartao">
            <div className="atestado-card-header">
              <div>
                <h3 className="analise-card-titulo" style={{ margin: 0 }}>
                  <Icon name="fileCheck" size={18} />
                  Comprovante / Atestado Médico do Aluno
                </h3>
                <span className="texto-suave">
                  Documento necessário para anexar à ata institucional do discente pela Secretaria
                </span>
              </div>

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <a
                  href={urlVerAtestado}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-sm btn-secundario"
                >
                  <Icon name="external" size={14} />
                  Abrir em Nova Aba
                </a>
                <a
                  href={urlDownloadAtestado}
                  download
                  className="btn btn-sm btn-destaque"
                  style={{ background: 'var(--unimam-green)' }}
                  title="Baixar comprovante / atestado do discente"
                >
                  <Icon name="download" size={14} />
                  Baixar Documento
                </a>
              </div>
            </div>

            {/* Visualizador integrado direto na tela */}
            <div className="frame-documento-integrado">
              <iframe
                src={urlVerAtestado}
                title="Comprovante do Aluno"
                tabIndex={-1}
                loading="lazy"
              />
            </div>
            <p className="texto-suave" style={{ fontSize: 11.5, marginTop: 8 }}>
              💡 <strong>Dica para smartphones:</strong> Toque em "Abrir em Nova Aba" ou "Baixar Documento" para visualizar o comprovante no leitor nativo do seu celular.
            </p>
          </div>

          {/* Card: Prova de Segunda Chamada (se houver) */}
          {s.possui_prova && (
            <div className="cartao analise-cartao">
              <div className="atestado-card-header">
                <div>
                  <h3 className="analise-card-titulo" style={{ margin: 0 }}>
                    <Icon name="printer" size={18} />
                    Avaliação Oficial de 2ª Chamada (Anexada pela Coordenação)
                  </h3>
                  <span className="texto-suave">
                    Arquivo disponível para impressão pela Secretaria Acadêmica
                  </span>
                </div>

                <div style={{ display: 'flex', gap: 8 }}>
                  <a
                    href={urlVerProva}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-sm btn-secundario"
                  >
                    <Icon name="external" size={14} />
                    Visualizar
                  </a>
                  <a href={urlDownloadProva} download className="btn btn-sm btn-destaque">
                    <Icon name="printer" size={14} />
                    Baixar Prova para Impressão
                  </a>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* ======================================================== */}
        {/* COLUNA DIREITA: DELIBERAÇÃO COM BOTÕES EM EVIDÊNCIA      */}
        {/* ======================================================== */}
        <div className="analise-coluna-decisao">
          {/* Card: Histórico de Pareceres */}
          <div className="cartao analise-cartao">
            <h3 className="analise-card-titulo">
              <Icon name="layers" size={18} />
              Status e Pareceres Institucionais
            </h3>

            <div className="painel-historico-decisoes">
              {/* Parecer Secretaria */}
              <div className="item-parecer">
                <span className="item-parecer-entidade">Secretaria Acadêmica:</span>
                {s.parecer_secretaria === 'deferido' && (
                  <span className="badge badge-deferido">✓ Deferido pela Secretaria</span>
                )}
                {s.parecer_secretaria === 'indeferido' && (
                  <span className="badge badge-indeferido">✕ Indeferido pela Secretaria</span>
                )}
                {!s.parecer_secretaria && (
                  <span className="badge badge-aguardando_secretaria">Aguardando Análise</span>
                )}
                {s.data_analise_secretaria && (
                  <span className="item-parecer-data">{formatarDataHora(s.data_analise_secretaria)}</span>
                )}
                {s.motivo_secretaria && (
                  <p className="item-parecer-motivo">
                    <strong>Motivo:</strong> {s.motivo_secretaria}
                  </p>
                )}
              </div>

              {/* Parecer Coordenação */}
              <div className="item-parecer" style={{ marginTop: 14 }}>
                <span className="item-parecer-entidade">Coordenação de Graduação:</span>
                {s.parecer_coordenacao === 'deferido' && (
                  <span className="badge badge-deferido">✓ Deferido pela Coordenação</span>
                )}
                {s.parecer_coordenacao === 'indeferido' && (
                  <span className="badge badge-indeferido">✕ Indeferido pela Coordenação</span>
                )}
                {!s.parecer_coordenacao && (
                  <span className="badge badge-aguardando_coordenacao">Aguardando Coordenação</span>
                )}
                {s.data_analise_coordenacao && (
                  <span className="item-parecer-data">{formatarDataHora(s.data_analise_coordenacao)}</span>
                )}
                {s.justificativa_coordenacao && (
                  <p className="item-parecer-motivo">
                    <strong>Parecer:</strong> {s.justificativa_coordenacao}
                  </p>
                )}
                <div style={{ marginTop: 10, paddingTop: 10, borderTop: '1px solid var(--borda-suave)' }}>
                  <span className="campo-subrotulo" style={{ marginBottom: 4 }}>
                    Taxa da 2ª Chamada (Coordenação):
                  </span>
                  <PagamentoBadge exigencia={s.exigencia_pagamento} />
                </div>
              </div>
            </div>
          </div>

          {/* ======================================================== */}
          {/* SEÇÃO DA SECRETARIA: DEFERIR OU INDEFERIR                 */}
          {/* ======================================================== */}
          {perfil === 'secretaria' && (
            <div className="cartao analise-cartao cartao-acao-deliberacao">
              <h3 className="analise-card-titulo">
                <Icon name="clipboard" size={18} />
                Deliberação da Secretaria
              </h3>
              <p className="texto-suave" style={{ marginBottom: 18 }}>
                Valide a conformidade do atestado e prazo regimental. O deferimento encaminha o processo para a
                Coordenação deliberar a taxa e anexar a prova.
              </p>

              {/* Botões Deferido e Indeferido em ALTO DESTAQUE */}
              <div className="botoes-deliberacao-grandes">
                <button
                  type="button"
                  className="btn-decisao-grande btn-decisao-deferido"
                  disabled={salvando}
                  onClick={() => deliberarSecretaria('deferido')}
                >
                  <Icon name="checkCircle" size={22} />
                  <span>DEFERIR REQUERIMENTO</span>
                  <small>Encaminha à Coordenação</small>
                </button>

                <button
                  type="button"
                  className={`btn-decisao-grande btn-decisao-indeferido ${mostrarCampoIndeferirSec ? 'ativo' : ''}`}
                  disabled={salvando}
                  onClick={() => {
                    setMostrarCampoIndeferirSec(true);
                    if (motivoRejeicaoSec.trim().length >= 5) {
                      deliberarSecretaria('indeferido');
                    }
                  }}
                >
                  <Icon name="xCircle" size={22} />
                  <span>INDEFERIR REQUERIMENTO</span>
                  <small>Recusar com justificativa</small>
                </button>
              </div>

              {mostrarCampoIndeferirSec && (
                <div className="campo" style={{ marginTop: 16 }}>
                  <span className="campo-rotulo">
                    <span>Justificativa Obrigatória do Indeferimento</span>
                    <em style={{ color: 'var(--perigo)' }}>Mínimo 5 caracteres</em>
                  </span>
                  <textarea
                    rows={3}
                    value={motivoRejeicaoSec}
                    onChange={(e) => setMotivoRejeicaoSec(e.target.value)}
                    placeholder="Ex.: Solicitação enviada fora do prazo regimental de 3 dias úteis sem documentação hábil..."
                  />
                  <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 8 }}>
                    <button
                      type="button"
                      className="btn btn-sm btn-perigo"
                      disabled={salvando || motivoRejeicaoSec.trim().length < 5}
                      onClick={() => deliberarSecretaria('indeferido')}
                    >
                      Confirmar Indeferimento
                    </button>
                  </div>
                </div>
              )}

              {/* Se a coordenação já anexou prova, botão de impressão destacado */}
              {s.possui_prova && (
                <div style={{ marginTop: 20, paddingTop: 16, borderTop: '1px solid var(--borda)' }}>
                  <a
                    href={urlDownloadProva}
                    download
                    className="btn btn-bloco btn-destaque"
                    style={{ padding: '12px 20px', fontSize: 14 }}
                  >
                    <Icon name="printer" size={18} />
                    Imprimir Avaliação Oficial de 2ª Chamada
                  </a>
                </div>
              )}
            </div>
          )}

          {/* ======================================================== */}
          {/* SEÇÃO DA COORDENAÇÃO: TAXA, PROVA E DEFERIMENTO           */}
          {/* ======================================================== */}
          {perfil === 'coordenador' && (
            <div className="cartao analise-cartao cartao-acao-deliberacao">
              <h3 className="analise-card-titulo">
                <Icon name="layers" size={18} />
                Deliberação da Coordenação
              </h3>
              <p className="texto-suave" style={{ marginBottom: 18 }}>
                Verifique se a justificativa faz sentido pedagógico, defina a taxa regimental e anexe a avaliação para
                impressão pela Secretaria.
              </p>

              {/* CONTROLE SELECIONADOR DE TAXA (ISENTO VS TAXA A PAGAR) */}
              <div className="seletor-taxa-container">
                <span className="campo-rotulo" style={{ marginBottom: 8 }}>
                  Definição de Taxa da Segunda Chamada:
                </span>
                <div className="seletor-taxa-botoes">
                  <button
                    type="button"
                    className={`btn-taxa-opcao ${pagamentoCoord === 'isento' ? 'ativo isento' : ''}`}
                    onClick={() => setPagamentoCoord('isento')}
                  >
                    <Icon name="checkCircle" size={18} />
                    <div>
                      <strong>ISENTO DE TAXA</strong>
                      <small>Aluno amparado por atestado ou previsão legal</small>
                    </div>
                  </button>

                  <button
                    type="button"
                    className={`btn-taxa-opcao ${pagamentoCoord === 'taxa_a_pagar' ? 'ativo taxa' : ''}`}
                    onClick={() => setPagamentoCoord('taxa_a_pagar')}
                  >
                    <Icon name="alert" size={18} />
                    <div>
                      <strong>TAXA A PAGAR</strong>
                      <small>Exigência de recolhimento de guia na tesouraria</small>
                    </div>
                  </button>
                </div>
              </div>

              {/* CAMPO DE UPLOAD DA PROVA PELA COORDENAÇÃO */}
              <div className="campo" style={{ marginTop: 18 }}>
                <span className="campo-rotulo">
                  <span>Arquivo da Avaliação de Segunda Chamada</span>
                  {s.possui_prova && <em style={{ color: 'var(--sucesso)' }}>Arquivo já anexado anteriormente</em>}
                </span>

                <div className="upload-box-coordenacao">
                  <input
                    type="file"
                    accept=".pdf,.doc,.docx,.odt,.jpg,.jpeg,.png,.svg"
                    onChange={(e) => setArquivoProva(e.target.files?.[0] || null)}
                    id="input-prova-coordenacao"
                    hidden
                  />
                  <label htmlFor="input-prova-coordenacao" className="upload-label-coordenacao">
                    <Icon name="upload" size={20} />
                    <span>
                      {arquivoProva
                        ? `Arquivo selecionado: ${arquivoProva.name}`
                        : s.possui_prova
                          ? 'Clique para substituir a avaliação existente'
                          : 'Clique para anexar o arquivo da prova (PDF, DOCX)'}
                    </span>
                  </label>
                </div>
              </div>

              {/* CAMPO DE JUSTIFICATIVA DA COORDENAÇÃO (OPINIÃO / OBSERVAÇÕES) */}
              <div className="campo" style={{ marginTop: 18 }}>
                <span className="campo-rotulo">
                  <span>Parecer / Observações da Coordenação</span>
                  <em>Enviado à Secretaria</em>
                </span>
                <textarea
                  rows={3}
                  value={justificativaCoord}
                  onChange={(e) => setJustificativaCoord(e.target.value)}
                  placeholder="Registre a justificativa do parecer pedagógico ou observações caso divirja da Secretaria..."
                />
              </div>

              {/* Botões Deferido e Indeferido em ALTO DESTAQUE */}
              <div className="botoes-deliberacao-grandes" style={{ marginTop: 22 }}>
                <button
                  type="button"
                  className="btn-decisao-grande btn-decisao-deferido"
                  disabled={salvando}
                  onClick={() => deliberarCoordenacao('deferido')}
                >
                  <Icon name="checkCircle" size={22} />
                  <span>DEFERIR E LIBERAR PROVA</span>
                  <small>Status taxa: {ROTULO_PAGAMENTO[pagamentoCoord]}</small>
                </button>

                <button
                  type="button"
                  className={`btn-decisao-grande btn-decisao-indeferido ${mostrarCampoIndeferirCoord ? 'ativo' : ''}`}
                  disabled={salvando}
                  onClick={() => {
                    setMostrarCampoIndeferirCoord(true);
                    if (justificativaCoord.trim().length >= 5) {
                      deliberarCoordenacao('indeferido');
                    }
                  }}
                >
                  <Icon name="xCircle" size={22} />
                  <span>INDEFERIR SOLICITAÇÃO</span>
                  <small>Exige justificativa</small>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
      <Rodape largo />
    </div>
  );
}
