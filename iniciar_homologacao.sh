#!/usr/bin/env bash
set -e

# Carrega Node/NPM do NVM se presente no sistema
if [ -d "$HOME/.nvm/versions/node" ]; then
  LATEST_NODE_BIN="$HOME/.nvm/versions/node/$(ls "$HOME/.nvm/versions/node" | tail -n 1)/bin"
  export PATH="$LATEST_NODE_BIN:/opt/homebrew/bin:/usr/local/bin:$PATH"
fi

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

echo "======================================================================"
echo "  UNIMAM · Plataforma de Segunda Chamada (Clean, Premium & Funcional)"
echo "======================================================================"
echo ""
echo "Perfis de Acesso para Homologação:"
echo "  • Secretaria:   secretaria@unimam.edu.br   | Senha: secretaria123"
echo "  • Coordenação:  coordenacao@unimam.edu.br  | Senha: coordenacao123"
echo "  • Aluno:        Acesso direto sem login (solicitação com CPF e anexo p/ ata)"
echo ""
echo "======================================================================"

cd "$DIR/backend"
if [ ! -d ".venv" ]; then
  python3 -m venv .venv
  ./.venv/bin/pip install -q -r requirements.txt
fi

echo "-> Iniciando Backend FastAPI em http://127.0.0.1:8000 ..."
./.venv/bin/uvicorn main:app --host 127.0.0.1 --port 8000 &
BACKEND_PID=$!

trap "kill $BACKEND_PID 2>/dev/null || true" EXIT

cd "$DIR/frontend"
if [ ! -d "node_modules" ]; then
  npm install
fi

echo "-> Iniciando Frontend Vite em http://localhost:5173 ..."
npm run dev
