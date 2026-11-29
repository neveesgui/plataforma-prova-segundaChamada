# 🎓 Plataforma de Segunda Chamada · UNIMAM

<div align="center">

![UNIMAM](frontend/public/logo_unimam.png)

### Centro Universitário Maria Milza · Conceito 5 no MEC
**Sistema Corporativo Integrado para Solicitação, Validação Regimental e Deferimento de Avaliações de 2ª Chamada**

[![React](https://img.shields.io/badge/Frontend-React%2018%20%7C%20TypeScript%20%7C%20Vite-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![FastAPI](https://img.shields.io/badge/Backend-Python%20FastAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![Apple HIG](https://img.shields.io/badge/UI%2FUX-Apple%20HIG%20%7C%20Clean%20Design-000000?style=for-the-badge&logo=apple&logoColor=white)](https://developer.apple.com/design/human-interface-guidelines/)
[![LGPD](https://img.shields.io/badge/Segurança-LGPD%20Compliance-0D6938?style=for-the-badge)](https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm)

</div>

---

## 📌 Visão Geral do Projeto

A **Plataforma de Segunda Chamada da UNIMAM** substitui integralmente os fluxos legados e manuais baseados em e-mails e formulários físicos por uma solução web centralizada, ágil e auditável.

Desenvolvida com foco em **altíssima usabilidade (UI/UX no padrão Apple Human Interface Guidelines)**, **segurança documental e conformidade estrita com a LGPD**, a plataforma interliga de forma fluida as três pontas do processo acadêmico: **Aluno**, **Secretaria Acadêmica** e **Coordenação de Curso**.

---

## 🚀 Principais Diferenciais e Funcionalidades

### 🎓 1. Portal do Aluno (Público & Descomplicado)
- **Zero burocracia de cadastro prévio:** O aluno solicita sua prova apenas informando seu **CPF**, dados acadêmicos e justificativa.
- **Área de Anexo em Destaque:** Dropzone visualmente evidente com suporte a atestados médicos e declarações legais (`.pdf`, `.png`, `.jpg`).
- **Acompanhamento em Tempo Real:** Consulta transparente por protocolo e CPF com linha do tempo de status (Protocolada ➔ Secretaria ➔ Coordenação).
- **Alerta de Taxa Inteligente:** Se o pedido for deferido com taxa pela Coordenação, o discente recebe uma notificação visual em tom âmbar com orientações para pagamento tempestivo na Secretaria/Tesouraria.

### 🏛️ 2. Secretaria Acadêmica (Gestão Operacional & Atas)
- **Cálculo Automatizado de Prazo:** Algoritmo de 3 dias úteis regimentais descontando finais de semana e feriados nacionais brasileiros, sinalizando pedidos fora do prazo.
- **Download para Ata Institucional:** Botão direto **"Baixar Documento"** para anexar imediatamente a comprovação médica à ata oficial da turma.
- **Ambiente de Análise Dedicado:** Visualização da solicitação em aba limpa e independente (sem popups ou modais intrusivos), com botões contrastantes de **Deferir** e **Indeferir**.
- **Central de Impressão:** Download imediato da prova anexada pela Coordenação pronta para impressão física e aplicação em sala.

### 👨‍🏫 3. Coordenação de Graduação (Análise Pedagógica)
- **Validação de Mérito:** Avaliação do teor da justificativa acadêmica após o deferimento documental inicial da Secretaria.
- **Seletor de Isenção / Taxa a Pagar:** Chaveamento claro e auditável se o discente se enquadra em gratuidade regimental ou se deve recolher a taxa acadêmica.
- **Upload Seguro da Avaliação:** Anexo da prova oficial de 2ª chamada (`.pdf`, `.docx`) que é sincronizada instantaneamente para a Secretaria.
- **Comunicação de Divergência:** Campo de parecer/justificativa caso a Coordenação tenha posicionamento contrário ao da Secretaria.

### 📊 4. Importador de Matriz Curricular (PDF, Excel & CSV)
- Pipeline automatizado (`matriz_parser.py`) capaz de extrair e estruturar matrizes curriculares diretamente de **PDFs institucionais** (via `pdfplumber`, com análise de coordenadas e preview em staging), além de planilhas **Microsoft Excel (`.xlsx`)** e arquivos **CSV**, populando cursos, semestres e disciplinas com agilidade.

---

## 🔄 Fluxo Operacional da Plataforma

```mermaid
flowchart TD
    A([Discente]) -->|1. Preenche CPF, Curso e anexa atestado| B(Solicitação Protocolada)
    B -->|2. Notifica fila operacional| C{Secretaria Acadêmica}
    
    C -->|Confere Prazo 3 dias úteis & Atestado| D[Baixa Atestado p/ Ata Institucional]
    C -->|Indeferido| E([Processo Concluído - Indeferido])
    C -->|Deferido| F{Coordenação de Curso}
    
    F -->|Avalia Justificativa Pedagógica| G[Define: Isento ou Taxa a Pagar]
    G -->|Faz Upload do Arquivo da Prova| H[Prova Anexada no Sistema]
    
    H -->|Sincroniza Prova| I[Secretaria: Imprime Prova Oficial]
    H -->|Sincroniza Status| J[Aluno: Alerta no Portal de Acompanhamento]
    
    style A fill:#0D6938,stroke:#0D6938,color:#fff
    style C fill:#1e293b,stroke:#0f172a,color:#fff
    style F fill:#0284c7,stroke:#0369a1,color:#fff
    style J fill:#f59e0b,stroke:#d97706,color:#fff
```

---

## 🛠️ Arquitetura e Tecnologias

### Frontend
- **Framework:** [React 18](https://react.dev/) com [TypeScript](https://www.typescriptlang.org/)
- **Bundler & Build Tool:** [Vite](https://vitejs.dev/)
- **Design System:** Custom Apple Human Interface Guidelines (CSS nativo, responsividade mobile-first, grid adaptativo, paleta institucional UNIMAM `#0D6938`, sombras suaves e contraste refinado)
- **Deploy Ready:** Otimizado para Vercel, Netlify ou hospedagem unificada via FastAPI

### Backend
- **Framework:** [FastAPI](https://fastapi.tiangolo.com/) (Python 3.10+)
- **Concorrência & ASGI:** Uvicorn
- **Regras de Negócio de Prazo:** Motor em Python calculando 72 horas úteis (expurgo de sábados, domingos e feriados nacionais)
- **Parser de Matrizes e Planilhas:** Pipeline em Python com `pdfplumber` para extração estruturada de matrizes curriculares em PDF, além de extrator nativo OpenXML/ZIP para `.xlsx` e leitor de `.csv` com encoding resiliente UTF-8/Latin-1
- **Armazenamento Seguro:** Segregação de arquivos locais sob controle estrito de papéis e compatibilidade total com Supabase Storage / S3

---

## 📸 Screenshots / Demo

> *Espaço reservado para capturas de tela do Portal do Aluno, Painel da Secretaria, Coordenação e Importador de Matriz.*

---

## 💻 Como Clonar e Executar Localmente

### 1. Clonar o Repositório
```bash
git clone https://github.com/neveesgui/plataforma-prova-segundaChamada.git
cd plataforma-prova-segundaChamada
```

### 2. Iniciar o Ambiente de Homologação (Automático)
O projeto conta com um script shell pronto que prepara o ambiente virtual, instala as dependências e sobe a aplicação:

```bash
chmod +x iniciar_homologacao.sh
./iniciar_homologacao.sh
```

---

### 3. Execução Manual (Passo a Passo)

#### Backend (FastAPI)
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```
> O backend estará acessível em: `http://127.0.0.1:8000` (com documentação interativa Swagger em `/docs`).

#### Frontend (React + Vite)
Em um novo terminal:
```bash
cd frontend
npm install
npm run dev
```
> O frontend de desenvolvimento estará acessível em: `http://localhost:5173`.

---

## 🔑 Credenciais Padrão de Homologação

Para testes locais e demonstração das telas administrativas:

| Módulo | Perfil | E-mail / Usuário | Senha |
| :--- | :--- | :--- | :--- |
| **Portal do Aluno** | Discente | *Público (Sem autenticação prévia)* | *N/A* |
| **Secretaria Acadêmica** | Gestão Geral | `secretaria@unimam.edu.br` | `secretaria123` |
| **Coordenação de Curso** | Validação Pedagógica | `coordenacao@unimam.edu.br` | `coordenacao123` |

---

## 🌿 Fluxo de Branching e Boas Práticas

Para manter a integridade e estabilidade do projeto, adota-se o modelo de trabalho em branches isoladas:

1. **`main`**: Branch de produção e homologação estável. Código testado e validado.
2. **`feature/<nome-da-funcionalidade>`**: Branch para implementação de novas funcionalidades.
3. **`fix/<nome-do-ajuste>`**: Branch para correção de bugs ou ajustes visuais.

### Ciclo de Desenvolvimento Sugerido:
```bash
# 1. Atualizar a main
git checkout main
git pull origin main

# 2. Criar uma nova branch de funcionalidade
git checkout -b feature/minha-nova-melhoria

# 3. Realizar as modificações e validar localmente
# ...

# 4. Commit e merge seguro na main
git checkout main
git merge feature/minha-nova-melhoria
git push origin main
```

---

## 🔒 Segurança e Privacidade

- **Proteção de Dados Médicos:** Documentos sensíveis de atestados não possuem URLs públicas nem ficam expostos em índices de busca.
- **Exclusão de Arquivos Sensíveis:** Chaves de API, arquivos `.env`, bancos de dados de homologação (`*.db`) e atestados do storage privado permanecem isolados localmente e nunca são versionados.

---

## 👨‍💻 Autor

Desenvolvido por **Guilherme Neves**  
- **GitHub:** [@neveesgui](https://github.com/neveesgui)  
- **Instituição:** UNIMAM — Centro Universitário Maria Milza  
- **Localização:** Cruz das Almas / Governador Mangabeira — Bahia, Brasil
