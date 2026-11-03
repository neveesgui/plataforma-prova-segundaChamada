import { useState } from 'react';
import { api } from '../api';
import {
  CabecalhoPagina,
  Carregando,
  Icon,
  Kpi,
  useCarregar,
  useToast,
  Vazio,
} from '../components/ui';

export function GradePage() {
  const toast = useToast();
  const { dados: resumo, carregando, recarregar } = useCarregar(api.resumoGrade, {
    metricas: { cursos: 0, disciplinas: 0, solicitacoes: 0 },
    grade: [],
  });

  const [busca, setBusca] = useState('');
  const [cursoFiltro, setCursoFiltro] = useState('');
  const [arquivoGrade, setArquivoGrade] = useState<File | null>(null);
  const [importando, setImportando] = useState(false);

  const cursos = Array.from(new Set(resumo.grade.map((g) => g.curso_nome))).sort();

  const gradeFiltrada = resumo.grade.filter((item) => {
    if (cursoFiltro && item.curso_nome !== cursoFiltro) return false;
    if (!busca) return true;
    const termo = busca.toLowerCase();
    return (
      item.disciplina_nome.toLowerCase().includes(termo) ||
      item.curso_nome.toLowerCase().includes(termo) ||
      item.professor_nome.toLowerCase().includes(termo)
    );
  });

  async function handleImportar(e: React.FormEvent) {
    e.preventDefault();
    if (!arquivoGrade) {
      toast('Selecione uma planilha Excel (.xlsx) ou arquivo CSV.', 'erro');
      return;
    }

    setImportando(true);
    try {
      const resp = await api.importarGrade(arquivoGrade);
      toast(
        `${resp.mensagem} (${resp.resumo.disciplinas_sincronizadas ?? 0} disciplinas sincronizadas)`,
        'sucesso'
      );
      setArquivoGrade(null);
      await recarregar();
    } catch (err) {
      toast((err as Error).message, 'erro');
    } finally {
      setImportando(false);
    }
  }

  return (
    <div className="painel-secao">
      <CabecalhoPagina
        titulo="Grade Curricular e Matriz"
        descricao="Cursos, disciplinas ativas e professores vinculados da UNIMAM."
        acoes={
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <a
              href={api.urlModeloGradeExcel}
              download="modelo_grade_unimam.xlsx"
              className="btn btn-destaque btn-sm"
              title="Baixar planilha modelo no formato Microsoft Excel (.xlsx)"
            >
              <Icon name="download" size={14} />
              Baixar Modelo Excel (.xlsx)
            </a>
            <a
              href={api.urlModeloGrade}
              download="modelo_grade_unimam.csv"
              className="btn btn-secundario btn-sm"
              title="Baixar modelo em texto delimitado (.csv)"
            >
              <Icon name="download" size={14} />
              Baixar Modelo CSV
            </a>
          </div>
        }
      />

      <div className="kpis-grade">
        <Kpi
          rotulo="Cursos de Graduação"
          valor={resumo.metricas.cursos}
          icone="book"
          tom="azul"
        />
        <Kpi
          rotulo="Disciplinas Ativas"
          valor={resumo.metricas.disciplinas}
          icone="layers"
          tom="verde"
        />
        <Kpi
          rotulo="Total de Solicitações"
          valor={resumo.metricas.solicitacoes}
          icone="clipboard"
          tom="neutro"
        />
      </div>

      {/* Caixa de Importação de Grade (Excel + CSV) */}
      <div className="cartao" style={{ marginBottom: 24, padding: 22 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
          <div>
            <h3 style={{ fontSize: 16, fontWeight: 700, margin: 0 }}>
              Importar Matriz Curricular (Excel ou CSV)
            </h3>
            <span className="texto-suave" style={{ fontSize: 13, display: 'block', marginTop: 3 }}>
              Aceita planilhas <strong>Excel (.xlsx, .xls)</strong> ou <strong>CSV</strong>. Colunas esperadas: <code>curso, disciplina, professor_nome</code>
            </span>
          </div>
        </div>

        <form onSubmit={handleImportar} style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
          <input
            type="file"
            accept=".xlsx,.xls,.csv,.txt"
            onChange={(e) => setArquivoGrade(e.target.files?.[0] || null)}
            style={{ flex: 1, minWidth: 260 }}
          />
          <button type="submit" className="btn btn-sm btn-destaque" disabled={importando || !arquivoGrade}>
            {importando ? <span className="spinner" /> : <Icon name="upload" size={14} />}
            {importando ? 'Importando Matriz...' : 'Carregar Planilha'}
          </button>
        </form>
      </div>

      {/* Filtros da Grade */}
      <div className="filtros" style={{ marginBottom: 16 }}>
        <div className="busca">
          <Icon name="search" size={16} />
          <input
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar por disciplina, curso ou professor..."
          />
        </div>
        <select value={cursoFiltro} onChange={(e) => setCursoFiltro(e.target.value)}>
          <option value="">Todos os cursos</option>
          {cursos.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <button type="button" className="btn btn-secundario" onClick={recarregar} disabled={carregando}>
          <Icon name="refresh" size={15} className={carregando ? 'girando' : ''} />
          Atualizar
        </button>
      </div>

      {/* Tabela de Disciplinas */}
      <div className="tabela-container">
        {carregando ? (
          <Carregando texto="Carregando matriz curricular..." />
        ) : gradeFiltrada.length === 0 ? (
          <Vazio titulo="Nenhuma disciplina encontrada" descricao="Tente ajustar a busca ou os filtros." />
        ) : (
          <table className="tabela">
            <thead>
              <tr>
                <th style={{ width: 60, textAlign: 'center' }}>#</th>
                <th>Disciplina</th>
                <th>Curso</th>
                <th>Professor Responsável</th>
              </tr>
            </thead>
            <tbody>
              {gradeFiltrada.map((item, idx) => (
                <tr key={item.id}>
                  <td className="mono texto-suave" style={{ textAlign: 'center' }}>{idx + 1}</td>
                  <td>
                    <strong style={{ fontSize: 14.5 }}>{item.disciplina_nome}</strong>
                  </td>
                  <td>
                    <span className="texto-suave" style={{ fontSize: 13 }}>{item.curso_nome}</span>
                  </td>
                  <td style={{ fontSize: 13.5 }}>{item.professor_nome}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
