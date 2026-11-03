-- =============================================================================
-- UNIMAM · SISTEMA DE SEGUNDA CHAMADA DE PROVAS (MVP)
-- Script SQL para Supabase (PostgreSQL Relacional + RLS + Storage LGPD)
-- =============================================================================

-- Extensão para geração de UUIDs
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. TIPOS ENUMERADOS (ENUMS)
DO $$ BEGIN
    CREATE TYPE user_role AS ENUM ('aluno', 'secretaria', 'coordenador', 'professor');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE solicitacao_status AS ENUM ('pendente', 'validado', 'rejeitado', 'prova_anexada');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- 2. TABELA 1: USUARIOS
CREATE TABLE IF NOT EXISTS public.usuarios (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    nome VARCHAR(180) NOT NULL,
    email VARCHAR(180) NOT NULL UNIQUE,
    matricula VARCHAR(40),
    role user_role NOT NULL DEFAULT 'aluno',
    senha_hash VARCHAR(255),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. TABELA 2: CURSOS
CREATE TABLE IF NOT EXISTS public.cursos (
    id SERIAL PRIMARY KEY,
    nome VARCHAR(160) NOT NULL UNIQUE
);

-- 4. TABELA 3: DISCIPLINAS
CREATE TABLE IF NOT EXISTS public.disciplinas (
    id SERIAL PRIMARY KEY,
    nome VARCHAR(180) NOT NULL,
    curso_id INTEGER NOT NULL REFERENCES public.cursos(id) ON DELETE CASCADE,
    professor_id UUID NOT NULL REFERENCES public.usuarios(id) ON DELETE RESTRICT,
    UNIQUE (nome, curso_id)
);

-- 5. TABELA 4: SOLICITACOES
CREATE TABLE IF NOT EXISTS public.solicitacoes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    protocolo VARCHAR(32) UNIQUE,
    aluno_id UUID NOT NULL REFERENCES public.usuarios(id) ON DELETE CASCADE,
    disciplina_id INTEGER NOT NULL REFERENCES public.disciplinas(id) ON DELETE RESTRICT,
    data_prova_informada DATE NOT NULL,
    justificativa TEXT NOT NULL,
    caminho_atestado_storage TEXT NOT NULL,
    status solicitacao_status NOT NULL DEFAULT 'pendente',
    motivo_rejeicao TEXT,
    caminho_prova_storage TEXT,
    data_criacao TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    data_analise TIMESTAMPTZ,
    analisado_por VARCHAR(180),
    data_envio_prova TIMESTAMPTZ
);

-- Índices para performance na fila da Secretaria e Painel do Professor
CREATE INDEX IF NOT EXISTS idx_solicitacoes_status ON public.solicitacoes(status);
CREATE INDEX IF NOT EXISTS idx_solicitacoes_disciplina ON public.solicitacoes(disciplina_id);
CREATE INDEX IF NOT EXISTS idx_disciplinas_curso ON public.disciplinas(curso_id);
CREATE INDEX IF NOT EXISTS idx_disciplinas_professor ON public.disciplinas(professor_id);

-- =============================================================================
-- 6. SEGURANÇA E ISOLAMENTO DE ACESSO (LGPD) — ROW LEVEL SECURITY & STORAGE
-- =============================================================================
ALTER TABLE public.usuarios ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cursos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.disciplinas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.solicitacoes ENABLE ROW LEVEL SECURITY;

-- Leitura pública de cursos e disciplinas para preenchimento em cascata no formulário
DROP POLICY IF EXISTS "Leitura publica de cursos" ON public.cursos;
CREATE POLICY "Leitura publica de cursos" ON public.cursos FOR SELECT USING (true);

DROP POLICY IF EXISTS "Leitura publica de disciplinas" ON public.disciplinas;
CREATE POLICY "Leitura publica de disciplinas" ON public.disciplinas FOR SELECT USING (true);

-- Buckets privados no Supabase Storage (NENHUMA URL pública para atestados médicos)
INSERT INTO storage.buckets (id, name, public)
VALUES ('segunda-chamada-privado', 'segunda-chamada-privado', false)
ON CONFLICT (id) DO NOTHING;

-- =============================================================================
-- 7. CARGA INICIAL DE HOMOLOGAÇÃO UNIMAM
-- =============================================================================
INSERT INTO public.cursos (id, nome) VALUES
    (1, 'Direito'),
    (2, 'Odontologia'),
    (3, 'Enfermagem'),
    (4, 'Psicologia'),
    (5, 'Farmácia'),
    (6, 'Biomedicina'),
    (7, 'Administração'),
    (8, 'Engenharia Agronômica')
ON CONFLICT (id) DO NOTHING;

SELECT setval('public.cursos_id_seq', (SELECT COALESCE(MAX(id), 1) FROM public.cursos));
