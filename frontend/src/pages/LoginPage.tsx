import { FormEvent, useState } from 'react';
import { api, sessaoStorage } from '../api';
import { Usuario } from '../types';
import { Icon, useToast } from '../components/ui';
import { Campo } from './SolicitarPage';

export function LoginPage({ onEntrar, navegar }: { onEntrar: (u: Usuario) => void; navegar: (r: string) => void }) {
  const toast = useToast();
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [entrando, setEntrando] = useState(false);
  const [erro, setErro] = useState('');

  async function entrar(e: FormEvent) {
    e.preventDefault();
    setErro('');
    setEntrando(true);
    try {
      const sessao = await api.login(email, senha);
      sessaoStorage.salvar(sessao);
      onEntrar(sessao.usuario);
    } catch (err) {
      const msg = (err as Error).message;
      setErro(msg);
      if (!msg.includes('incorretos')) toast(msg, 'erro');
    } finally {
      setEntrando(false);
    }
  }

  function preencherDemo(tipo: 'secretaria' | 'coordenador') {
    if (tipo === 'secretaria') {
      setEmail('secretaria@unimam.edu.br');
      setSenha('secretaria123');
    } else {
      setEmail('coordenacao@unimam.edu.br');
      setSenha('coordenacao123');
    }
    setErro('');
  }

  return (
    <div className="login">
      <section className="login-lateral">
        <div className="login-lateral-conteudo">
          <span className="sobretitulo">UNIMAM · Centro Universitário Maria Milza</span>
          <h2>Segunda Chamada de Avaliações</h2>
          <p>
            Ambiente institucional integrado para Secretaria Acadêmica e Coordenações de Curso com controle de ata,
            taxas e impressão.
          </p>
          <ul style={{ marginTop: 24 }}>
            <li>
              <Icon name="clipboard" size={18} />
              <span>
                <strong>Secretaria Acadêmica:</strong> Validação documental, download de atestados para a ata do aluno,
                conferência de taxa e impressão das provas.
              </span>
            </li>
            <li style={{ marginTop: 12 }}>
              <Icon name="layers" size={18} />
              <span>
                <strong>Coordenação de Graduação:</strong> Avaliação pedagógica da justificativa, definição de isenção
                ou taxa e anexo da avaliação oficial.
              </span>
            </li>
          </ul>
        </div>
      </section>

      <section className="login-principal">
        <form className="login-form" onSubmit={entrar}>
          <img src="/logo_unimam.png" alt="UNIMAM" className="login-logo" />
          <h1>Acesso Institucional</h1>
          <p className="texto-suave">Entre com a conta autorizada da sua unidade.</p>

          <div className="campos" style={{ marginTop: 20 }}>
            <Campo rotulo="E-mail Institucional">
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nome@unimam.edu.br"
                autoComplete="username"
                autoFocus
                required
              />
            </Campo>
            <Campo rotulo="Senha de Acesso">
              <div className="campo-senha">
                <input
                  type={mostrarSenha ? 'text' : 'password'}
                  value={senha}
                  onChange={(e) => setSenha(e.target.value)}
                  placeholder="••••••••"
                  autoComplete="current-password"
                  required
                />
                <button
                  type="button"
                  className="icone-btn"
                  onClick={() => setMostrarSenha((v) => !v)}
                  aria-label={mostrarSenha ? 'Ocultar senha' : 'Mostrar senha'}
                >
                  <Icon name="eye" size={17} />
                </button>
              </div>
            </Campo>
          </div>

          {erro && (
            <div className="alerta alerta-vermelho" style={{ marginTop: 14 }}>
              <Icon name="alert" size={16} />
              <span>{erro}</span>
            </div>
          )}

          <button type="submit" className="btn btn-lg btn-destaque btn-bloco" style={{ marginTop: 20 }} disabled={entrando}>
            {entrando && <span className="spinner" />}
            {entrando ? 'Autenticando...' : 'Entrar no Sistema'}
          </button>

          {/* Atalhos para homologação */}
          <div style={{ marginTop: 20, paddingTop: 16, borderTop: '1px solid var(--borda)', textAlign: 'center' }}>
            <span style={{ fontSize: 12, color: 'var(--texto-suave)', display: 'block', marginBottom: 8 }}>
              Atalhos de acesso para homologação:
            </span>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'center' }}>
              <button
                type="button"
                className="btn btn-sm btn-secundario"
                onClick={() => preencherDemo('secretaria')}
              >
                Secretaria
              </button>
              <button
                type="button"
                className="btn btn-sm btn-secundario"
                onClick={() => preencherDemo('coordenador')}
              >
                Coordenação
              </button>
            </div>
          </div>

          <button type="button" className="link-voltar" onClick={() => navegar('solicitar')}>
            <Icon name="chevronLeft" size={15} />
            Voltar para o portal do estudante
          </button>
        </form>
      </section>
    </div>
  );
}
