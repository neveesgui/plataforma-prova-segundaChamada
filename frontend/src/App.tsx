import { useEffect, useState } from 'react';
import { definirAoExpirarSessao, sessaoStorage } from './api';
import { Usuario } from './types';
import { ToastProvider, useToast } from './components/ui';
import { LayoutPainel, LayoutPublico } from './components/Layout';
import { SolicitarPage } from './pages/SolicitarPage';
import { AcompanharPage } from './pages/AcompanharPage';
import { LoginPage } from './pages/LoginPage';
import { SecretariaPage } from './pages/SecretariaPage';
import { CoordenacaoPage } from './pages/CoordenacaoPage';
import { GradePage } from './pages/GradePage';
import { AnalisePage } from './pages/AnalisePage';

export function App() {
  return (
    <ToastProvider>
      <RoteadorPrincipal />
    </ToastProvider>
  );
}

function RoteadorPrincipal() {
  const toast = useToast();
  const [usuario, setUsuario] = useState<Usuario | null>(() => {
    const s = sessaoStorage.obter();
    return s ? s.usuario : null;
  });

  // Rotas públicas: 'solicitar' | 'acompanhar' | 'login'
  const [rotaPublica, setRotaPublica] = useState<string>(() => {
    const hash = window.location.hash.replace('#/', '');
    if (hash === 'acompanhar') return 'acompanhar';
    if (hash === 'login') return 'login';
    return 'solicitar';
  });

  // Abas internas nos painéis autenticados: 'principal' | 'grade'
  const [abaInterna, setAbaInterna] = useState<string>('principal');

  // ID da solicitação em análise (tela dedicada de deliberação, sem modal)
  const [analisandoId, setAnalisandoId] = useState<string | null>(() => {
    const hash = window.location.hash.replace('#/', '');
    if (hash.startsWith('analisar/')) {
      const id = hash.replace('analisar/', '').trim();
      return id || null;
    }
    return null;
  });

  // Monitora alterações na URL (hash)
  useEffect(() => {
    const handleHash = () => {
      const hash = window.location.hash.replace('#/', '');
      if (hash.startsWith('analisar/')) {
        const id = hash.replace('analisar/', '').trim();
        if (id) {
          setAnalisandoId(id);
          window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
        }
      } else {
        if (hash === 'acompanhar' || hash === 'login' || hash === 'solicitar') {
          setRotaPublica(hash);
        }
      }
    };
    window.addEventListener('hashchange', handleHash);
    return () => window.removeEventListener('hashchange', handleHash);
  }, []);

  // Handler de expiração de token
  useEffect(() => {
    definirAoExpirarSessao(() => {
      setUsuario(null);
      setAnalisandoId(null);
      setRotaPublica('login');
      toast('Sessão expirada. Por favor, entre novamente.', 'info');
    });
  }, [toast]);

  function navegar(rota: string) {
    window.location.hash = `#/${rota}`;
    setRotaPublica(rota);
  }

  function handleEntrar(u: Usuario) {
    setUsuario(u);
    setAbaInterna('principal');
    setAnalisandoId(null);
    window.location.hash = '';
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    toast(`Bem-vindo(a), ${u.nome}!`, 'sucesso');
  }

  function handleSair() {
    sessaoStorage.limpar();
    setUsuario(null);
    setAnalisandoId(null);
    navegar('solicitar');
    toast('Sessão encerrada com sucesso.', 'info');
  }

  function handleAbrirAnalise(id: string) {
    setAnalisandoId(id);
    window.location.hash = `#/analisar/${id}`;
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    setTimeout(() => {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    }, 10);
  }

  function handleVoltarAnalise() {
    setAnalisandoId(null);
    window.location.hash = '';
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }

  // ==========================================
  // CENÁRIO 1: USUÁRIO AUTENTICADO (SECRETARIA / COORDENAÇÃO)
  // ==========================================
  if (usuario) {
    const abas =
      usuario.role === 'secretaria'
        ? [
            { id: 'principal', rotulo: 'Fila de Solicitações' },
            { id: 'grade', rotulo: 'Grade Curricular' },
          ]
        : [
            { id: 'principal', rotulo: 'Solicitações do Curso' },
            { id: 'grade', rotulo: 'Grade Curricular' },
          ];

    // SE ESTÁ EM TELA DEDICADA DE ANÁLISE
    if (analisandoId) {
      return (
        <LayoutPainel
          usuario={usuario}
          abas={abas}
          abaAtiva="principal"
          onAba={(novaAba) => {
            setAnalisandoId(null);
            setAbaInterna(novaAba);
            window.location.hash = '';
            window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
          }}
          onSair={handleSair}
        >
          <AnalisePage
            solicitacaoId={analisandoId}
            perfil={usuario.role}
            onVoltar={handleVoltarAnalise}
          />
        </LayoutPainel>
      );
    }

    // NAVEGAÇÃO PRINCIPAL DO PAINEL
    let conteudo = null;

    if (usuario.role === 'secretaria') {
      conteudo =
        abaInterna === 'grade' ? (
          <GradePage />
        ) : (
          <SecretariaPage onAnalisar={handleAbrirAnalise} />
        );
    } else {
      conteudo =
        abaInterna === 'grade' ? (
          <GradePage />
        ) : (
          <CoordenacaoPage onAnalisar={handleAbrirAnalise} />
        );
    }

    return (
      <LayoutPainel
        usuario={usuario}
        abas={abas}
        abaAtiva={abaInterna}
        onAba={(novaAba) => {
          setAnalisandoId(null);
          setAbaInterna(novaAba);
          window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
        }}
        onSair={handleSair}
      >
        {conteudo}
      </LayoutPainel>
    );
  }

  // ==========================================
  // CENÁRIO 2: TELA DE LOGIN RESTRITO
  // ==========================================
  if (rotaPublica === 'login') {
    return <LoginPage onEntrar={handleEntrar} navegar={navegar} />;
  }

  // ==========================================
  // CENÁRIO 3: ÁREA PÚBLICA DO ALUNO (SEM LOGIN)
  // ==========================================
  const ehAcompanhar = rotaPublica === 'acompanhar';

  return (
    <LayoutPublico
      rota={ehAcompanhar ? 'acompanhar' : 'solicitar'}
      navegar={navegar}
      titulo={
        ehAcompanhar
          ? 'Acompanhamento de Solicitação'
          : 'Requerimento de Segunda Chamada'
      }
      descricao={
        ehAcompanhar
          ? 'Consulte o andamento da sua solicitação informando o protocolo e seu CPF ou e-mail cadastrado.'
          : 'Envie seu requerimento com CPF, anexo comprobatório e validação de prazos regimentais.'
      }
    >
      {ehAcompanhar ? (
        <AcompanharPage />
      ) : (
        <SolicitarPage navegar={navegar} />
      )}
    </LayoutPublico>
  );
}
