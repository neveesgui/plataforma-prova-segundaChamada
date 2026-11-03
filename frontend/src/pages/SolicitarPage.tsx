import { FormEvent, ReactNode, useEffect, useRef, useState } from 'react';
import { api } from '../api';
import { CalculoPrazo, Curso, Disciplina, SolicitacaoCriada } from '../types';
import { formatarCpf, formatarDataHora, hojeIso, mascararCpfInput, tamanhoArquivo } from '../format';
import { Icon, useToast } from '../components/ui';

const TIPOS_ACEITOS = '.pdf,.jpg,.jpeg,.png,.webp,.svg';

export function SolicitarPage({ navegar }: { navegar: (r: string) => void }) {
  const toast = useToast();
  const [cursos, setCursos] = useState<Curso[]>([]);
  const [disciplinas, setDisciplinas] = useState<Disciplina[]>([]);
  const [cursoId, setCursoId] = useState('');
  const [disciplinaId, setDisciplinaId] = useState('');
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [cpf, setCpf] = useState('');
  const [dataProva, setDataProva] = useState(hojeIso(-1));
  const [justificativa, setJustificativa] = useState('');
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [consentimento, setConsentimento] = useState(false);
  const [prazo, setPrazo] = useState<CalculoPrazo | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [arrastando, setArrastando] = useState(false);
  const [recibo, setRecibo] = useState<SolicitacaoCriada | null>(null);
  const inputArquivo = useRef<HTMLInputElement>(null);

  useEffect(() => {
    api.cursos().then(setCursos).catch((e) => toast(e.message, 'erro'));
  }, [toast]);

  useEffect(() => {
    setDisciplinaId('');
    setDisciplinas([]);
    if (!cursoId) return;
    api.disciplinas(Number(cursoId)).then(setDisciplinas).catch((e) => toast(e.message, 'erro'));
  }, [cursoId, toast]);

  useEffect(() => {
    if (!dataProva) return setPrazo(null);
    api.calcularPrazo(dataProva).then(setPrazo).catch(() => setPrazo(null));
  }, [dataProva]);

  const disciplina = disciplinas.find((d) => String(d.id) === disciplinaId);

  function selecionarArquivo(f?: File | null) {
    if (!f) return;
    if (!/\.(pdf|jpe?g|png|webp|svg)$/i.test(f.name)) {
      return toast('Envie o atestado em PDF, JPG, PNG, WEBP ou SVG.', 'erro');
    }
    if (f.size > 15 * 1024 * 1024) return toast('O arquivo excede o limite de 15 MB.', 'erro');
    setArquivo(f);
  }

  async function enviar(e: FormEvent) {
    e.preventDefault();
    const cpfLimpo = cpf.replace(/\D/g, '');
    if (cpfLimpo.length !== 11) {
      return toast('Informe um CPF válido com 11 dígitos.', 'erro');
    }
    if (!disciplinaId) return toast('Selecione o curso e a disciplina.', 'erro');
    if (!arquivo) return toast('Anexe o atestado ou documento comprobatório para envio.', 'erro');
    if (!consentimento) return toast('Confirme a ciência sobre o tratamento dos dados e envio para a ata.', 'erro');

    const dados = new FormData();
    dados.append('aluno_nome', nome);
    dados.append('aluno_email', email);
    dados.append('aluno_cpf', cpf);
    dados.append('disciplina_id', disciplinaId);
    dados.append('data_prova_informada', dataProva);
    dados.append('justificativa', justificativa);
    dados.append('atestado', arquivo);

    setEnviando(true);
    try {
      setRecibo(await api.criarSolicitacao(dados));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      toast((err as Error).message, 'erro');
    } finally {
      setEnviando(false);
    }
  }

  function novaSolicitacao() {
    setRecibo(null);
    setJustificativa('');
    setArquivo(null);
    setConsentimento(false);
  }

  if (recibo) {
    return (
      <div className="cartao recibo">
        <span className="recibo-icone">
          <Icon name="check" size={26} />
        </span>
        <h2>Solicitação Registrada com Sucesso!</h2>
        <p>Seu pedido foi protocolado na Secretaria Acadêmica e será analisado juntamente com a Coordenação.</p>

        <button
          type="button"
          className="protocolo"
          onClick={() => {
            navigator.clipboard?.writeText(recibo.protocolo);
            toast('Protocolo copiado!', 'sucesso');
          }}
          title="Clique para copiar o protocolo"
        >
          {recibo.protocolo}
          <Icon name="copy" size={16} />
        </button>

        <dl className="lista-dados">
          <div>
            <dt>Estudante</dt>
            <dd>{recibo.aluno_nome}</dd>
          </div>
          <div>
            <dt>CPF</dt>
            <dd className="mono">{formatarCpf(recibo.aluno_cpf)}</dd>
          </div>
          <div>
            <dt>Curso / Disciplina</dt>
            <dd>
              {recibo.disciplina_nome} · {recibo.curso_nome}
            </dd>
          </div>
          <div>
            <dt>Data da Prova</dt>
            <dd>{recibo.data_prova_br}</dd>
          </div>
          <div>
            <dt>Enviado em</dt>
            <dd>{formatarDataHora(recibo.data_criacao)}</dd>
          </div>
          <div>
            <dt>Prazo Regimental</dt>
            <dd className={recibo.fora_do_prazo ? 'texto-vermelho' : 'texto-verde'}>
              {recibo.fora_do_prazo
                ? `Fora do prazo (${recibo.dias_uteis_decorridos} dias úteis)`
                : `Dentro do prazo (${recibo.dias_uteis_decorridos} de 3 dias úteis)`}
            </dd>
          </div>
        </dl>

        <div className="recibo-acoes">
          <button type="button" className="btn btn-secundario" onClick={novaSolicitacao}>
            Nova Solicitação
          </button>
          <button type="button" className="btn" onClick={() => navegar('acompanhar')}>
            Acompanhar Pedido
            <Icon name="arrowRight" size={16} />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="grade-formulario">
      <form className="cartao formulario" onSubmit={enviar}>
        <fieldset>
          <legend>
            <span className="passo">1</span>Identificação do Estudante
          </legend>
          <div className="campos c2">
            <Campo rotulo="Nome Completo" className="span-2">
              <input
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                placeholder="Informe seu nome completo"
                required
                autoComplete="name"
              />
            </Campo>
            <Campo rotulo="CPF do Aluno">
              <input
                value={cpf}
                onChange={(e) => setCpf(mascararCpfInput(e.target.value))}
                placeholder="000.000.000-00"
                maxLength={14}
                required
                className="mono"
              />
            </Campo>
            <Campo rotulo="E-mail de Contato">
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="seu.email@exemplo.com"
                required
                autoComplete="email"
              />
            </Campo>
          </div>
        </fieldset>

        <fieldset>
          <legend>
            <span className="passo">2</span>Dados da Avaliação Original
          </legend>
          <div className="campos c2">
            <Campo rotulo="Curso de Graduação">
              <select value={cursoId} onChange={(e) => setCursoId(e.target.value)} required>
                <option value="">Selecione o seu curso</option>
                {cursos.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nome}
                  </option>
                ))}
              </select>
            </Campo>
            <Campo rotulo="Disciplina">
              <select
                value={disciplinaId}
                onChange={(e) => setDisciplinaId(e.target.value)}
                disabled={!cursoId}
                required
              >
                <option value="">{cursoId ? 'Selecione a disciplina' : 'Selecione o curso primeiro'}</option>
                {disciplinas.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.nome}
                  </option>
                ))}
              </select>
            </Campo>
            <Campo rotulo="Data em que a prova foi aplicada">
              <input
                type="date"
                value={dataProva}
                max={hojeIso()}
                onChange={(e) => setDataProva(e.target.value)}
                required
              />
            </Campo>
            <Campo rotulo="Docente Responsável">
              <input
                value={disciplina?.professor_nome ?? ''}
                placeholder="Identificado pela disciplina"
                readOnly
                tabIndex={-1}
              />
            </Campo>
          </div>
        </fieldset>

        <fieldset>
          <legend>
            <span className="passo">3</span>Justificativa e Anexo do Atestado
          </legend>
          <div className="campos">
            <Campo rotulo="Justificativa da Ausência">
              <textarea
                value={justificativa}
                onChange={(e) => setJustificativa(e.target.value)}
                rows={3}
                required
                minLength={10}
                placeholder="Descreva o motivo que impediu seu comparecimento à avaliação..."
              />
            </Campo>

            {/* ABA DE ANEXAR CHAMATIVA */}
            <div className="campo">
              <span className="campo-rotulo">
                <span>Comprovante Médico ou Documental</span>
                <span className="badge-obrigatorio">* OBRIGATÓRIO PARA AVALIAÇÃO</span>
              </span>

              <div
                className={`upload-chamativo ${arrastando ? 'arrastando' : ''} ${arquivo ? 'preenchido' : ''}`}
                onClick={() => inputArquivo.current?.click()}
                onDragOver={(e) => {
                  e.preventDefault();
                  setArrastando(true);
                }}
                onDragLeave={() => setArrastando(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setArrastando(false);
                  selecionarArquivo(e.dataTransfer.files[0]);
                }}
                role="button"
                tabIndex={0}
              >
                <div className="upload-chamativo-icone">
                  <Icon name={arquivo ? 'fileCheck' : 'upload'} size={28} />
                </div>
                <div className="upload-chamativo-conteudo">
                  {arquivo ? (
                    <>
                      <div className="upload-chamativo-sucesso">
                        <Icon name="checkCircle" size={16} />
                        <strong>Arquivo selecionado: {arquivo.name}</strong>
                      </div>
                      <span className="upload-chamativo-sub">
                        {tamanhoArquivo(arquivo.size)} · Clique para escolher outro arquivo
                      </span>
                    </>
                  ) : (
                    <>
                      <strong className="upload-chamativo-titulo">
                        CLIQUE AQUI PARA ANEXAR SEU ATESTADO MÉDICO
                      </strong>
                      <span className="upload-chamativo-sub">
                        ou arraste e solte o arquivo aqui (PDF, JPG, PNG, WEBP até 15 MB)
                      </span>
                      <span className="upload-chamativo-dica">
                        Este documento será anexado à sua ata institucional pela Secretaria
                      </span>
                    </>
                  )}
                </div>
                <input
                  ref={inputArquivo}
                  type="file"
                  accept={TIPOS_ACEITOS}
                  hidden
                  onChange={(e) => selecionarArquivo(e.target.files?.[0])}
                />
              </div>
            </div>
          </div>
        </fieldset>

        {prazo?.fora_do_prazo && (
          <div className="alerta alerta-ambar">
            <Icon name="alert" size={17} />
            <span>
              <strong>Atenção:</strong> A data declarada da prova ultrapassa o prazo regimental de 3 dias úteis. Sua
              solicitação será enviada normalmente para análise da Secretaria e Coordenação.
            </span>
          </div>
        )}

        <label className="consentimento">
          <input type="checkbox" checked={consentimento} onChange={(e) => setConsentimento(e.target.checked)} />
          <span>
            Declaro a veracidade dos dados e autorizo a anexação deste comprovante à ata oficial da UNIMAM para fins
            acadêmicos e deliberação da Coordenação.
          </span>
        </label>

        <div className="formulario-rodape">
          <button type="submit" className="btn btn-lg btn-destaque" disabled={enviando}>
            {enviando && <span className="spinner" />}
            {enviando ? 'Enviando Requerimento...' : 'Enviar Solicitação de 2ª Chamada'}
          </button>
        </div>
      </form>

      <aside className="lateral">
        <div className="cartao lateral-cartao">
          <div className="lateral-titulo">
            <Icon name="calendar" size={17} />
            Prazo Regimental (3 Dias Úteis)
          </div>
          {prazo ? (
            <>
              <div className="prazo-medidor">
                <div className="prazo-numero">
                  <strong className={prazo.fora_do_prazo ? 'texto-vermelho' : ''}>
                    {prazo.dias_uteis_decorridos}
                  </strong>
                  <span>de 3 dias úteis</span>
                </div>
                <div className="barra">
                  <span
                    className={prazo.fora_do_prazo ? 'excedido' : ''}
                    style={{ width: `${Math.min(100, (prazo.dias_uteis_decorridos / 3) * 100)}%` }}
                  />
                </div>
              </div>
              <dl className="lista-compacta">
                <div>
                  <dt>Data da Prova</dt>
                  <dd>{prazo.data_prova_br}</dd>
                </div>
                <div>
                  <dt>Limite Regimental</dt>
                  <dd>{prazo.data_limite_prazo_br}</dd>
                </div>
              </dl>
            </>
          ) : (
            <p className="texto-suave">Selecione a data da prova para calcular o prazo.</p>
          )}
          <p className="nota">A contagem oficial considera apenas dias úteis (sábados, domingos e feriados não contam).</p>
        </div>

        <div className="cartao lateral-cartao">
          <div className="lateral-titulo">
            <Icon name="shield" size={17} />
            Ata e Homologação
          </div>
          <p className="texto-suave">
            O documento anexado é conferido pela Secretaria para juntada à ata do discente. A Coordenação avalia a
            isenção ou aplicação de taxa regimental e anexa a prova oficial.
          </p>
        </div>
      </aside>
    </div>
  );
}

export function Campo({
  rotulo,
  opcional,
  className,
  children,
}: {
  rotulo: string;
  opcional?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <label className={`campo ${className ?? ''}`}>
      <span className="campo-rotulo">
        {rotulo}
        {opcional && <em>opcional</em>}
      </span>
      {children}
    </label>
  );
}
