import io
import sys
from fastapi.testclient import TestClient

# Adiciona o caminho do backend
sys.path.insert(0, '/Users/guilhermeneves/.gemini/antigravity/scratch/segunda-chamada-unimam/backend')

from database import init_db
from main import app

def run_e2e_tests():
    print("-> Inicializando banco de dados...")
    init_db()

    client = TestClient(app)

    # 1. Aluno submete requerimento com CPF e atestado
    print("-> [1] Aluno submetendo requerimento de 2ª chamada...")
    dados_form = {
        'aluno_nome': 'Mariana Rocha Alencar',
        'aluno_email': 'mariana.alencar@aluno.unimam.edu.br',
        'aluno_cpf': '123.456.789-00',
        'curso_id': '1',
        'disciplina_id': '1',
        'data_prova_informada': '2026-10-28',
        'justificativa': 'Estive hospitalizada devido a uma crise respiratória aguda comprovada por atestado.',
        'consentimento': 'true'
    }
    arquivo_atestado = ('atestado_mariana.pdf', io.BytesIO(b'%PDF-1.4 Mock Atestado Medico Hospitalar'), 'application/pdf')

    resp = client.post('/solicitacoes', data=dados_form, files={'atestado': arquivo_atestado})
    assert resp.status_code == 201, f"Falha na submissão: {resp.text}"
    criada = resp.json()
    solicitacao_id = criada['id']
    protocolo = criada['protocolo']
    print(f"   ✓ Requerimento criado! ID: {solicitacao_id} | Protocolo: {protocolo}")

    # 2. Aluno consulta acompanhamento por Protocolo + CPF
    print("-> [2] Aluno consultando acompanhamento via Protocolo + CPF...")
    resp_acomp = client.get(f'/solicitacoes/acompanhar?protocolo={protocolo}&termo=123.456.789-00')
    assert resp_acomp.status_code == 200, f"Falha no acompanhamento: {resp_acomp.text}"
    acomp_data = resp_acomp.json()
    assert acomp_data['status'] == 'aguardando_secretaria'
    print("   ✓ Acompanhamento consultado com sucesso!")

    # 3. Secretaria faz login
    print("-> [3] Secretaria fazendo login...")
    resp_login_sec = client.post('/auth/login', json={'email': 'secretaria@unimam.edu.br', 'senha': 'secretaria123'})
    assert resp_login_sec.status_code == 200, f"Falha login sec: {resp_login_sec.text}"
    token_sec = resp_login_sec.json()['token']
    headers_sec = {'Authorization': f'Bearer {token_sec}'}
    print("   ✓ Login da Secretaria OK!")

    # 4. Secretaria visualiza fila e detalhes
    print("-> [4] Secretaria verificando fila e baixando atestado para Ata...")
    resp_fila_sec = client.get('/secretaria/solicitacoes', headers=headers_sec)
    assert resp_fila_sec.status_code == 200
    itens_sec = resp_fila_sec.json()
    item_mariana = next(i for i in itens_sec if i['id'] == solicitacao_id)
    assert item_mariana['aluno_cpf'] in ('123.456.789-00', '12345678900')

    # Download do atestado pela Secretaria (para juntar à ata)
    resp_dl_atestado = client.get(f'/solicitacoes/{solicitacao_id}/download-atestado?token={token_sec}')
    assert resp_dl_atestado.status_code == 200
    assert resp_dl_atestado.content.startswith(b'%PDF-1.4')
    print("   ✓ Download do atestado médico para a ata do aluno validado!")

    # 5. Secretaria defere requerimento
    print("-> [5] Secretaria deferindo o requerimento...")
    resp_analise_sec = client.patch(
        f'/secretaria/solicitacoes/{solicitacao_id}/analisar',
        headers=headers_sec,
        json={'status': 'deferido', 'motivo_rejeicao': None}
    )
    assert resp_analise_sec.status_code == 200
    dados_apos_sec = resp_analise_sec.json()
    assert dados_apos_sec['status'] == 'aguardando_coordenacao'
    assert dados_apos_sec['parecer_secretaria'] == 'deferido'
    print("   ✓ Requerimento deferido pela Secretaria e encaminhado à Coordenação!")

    # 6. Coordenação faz login
    print("-> [6] Coordenação fazendo login...")
    resp_login_coord = client.post('/auth/login', json={'email': 'coordenacao@unimam.edu.br', 'senha': 'coordenacao123'})
    assert resp_login_coord.status_code == 200
    token_coord = resp_login_coord.json()['token']
    headers_coord = {'Authorization': f'Bearer {token_coord}'}
    print("   ✓ Login da Coordenação OK!")

    # 7. Coordenação visualiza a fila de seu curso
    print("-> [7] Coordenação verificando fila de solicitações...")
    resp_fila_coord = client.get('/coordenacao/solicitacoes', headers=headers_coord)
    assert resp_fila_coord.status_code == 200
    itens_coord = resp_fila_coord.json()
    assert any(i['id'] == solicitacao_id for i in itens_coord)
    print("   ✓ Solicitação recebida no painel da Coordenação!")

    # 8. Coordenação delibera: define ISENÇÃO DE TAXA, anexa arquivo da prova e registra justificativa
    print("-> [8] Coordenação deliberando: define isenção de taxa e anexa prova oficial...")
    arquivo_prova = ('avaliacao_2chamada_algoritmos.pdf', io.BytesIO(b'%PDF-1.4 Prova Oficial UNIMAM Segunda Chamada'), 'application/pdf')
    dados_coord = {
        'status': 'deferido',
        'exigencia_pagamento': 'isento',
        'justificativa_coordenacao': 'Justificativa acolhida. Discente comprovou internamento. Isenção concedida conforme regimento.'
    }
    resp_analise_coord = client.patch(
        f'/coordenacao/solicitacoes/{solicitacao_id}/analisar',
        headers=headers_coord,
        data=dados_coord,
        files={'arquivo_prova': arquivo_prova}
    )
    assert resp_analise_coord.status_code == 200, f"Falha análise coord: {resp_analise_coord.text}"
    dados_finais = resp_analise_coord.json()
    assert dados_finais['status'] == 'deferido'
    assert dados_finais['exigencia_pagamento'] == 'isento'
    assert dados_finais['possui_prova'] is True
    print("   ✓ Coordenação deliberou: Taxa = ISENTO, Prova anexada!")

    # 9. Secretaria verifica que as informações e a prova chegaram para impressão
    print("-> [9] Secretaria conferindo retorno da Coordenação e baixando prova...")
    resp_detalhes_sec = client.get(f'/solicitacoes/{solicitacao_id}', headers=headers_sec)
    assert resp_detalhes_sec.status_code == 200
    detalhes = resp_detalhes_sec.json()
    assert detalhes['exigencia_pagamento'] == 'isento'
    assert detalhes['possui_prova'] is True
    assert 'Justificativa acolhida' in detalhes['justificativa_coordenacao']

    # Download da prova pela Secretaria para impressão
    resp_dl_prova = client.get(f'/solicitacoes/{solicitacao_id}/download-prova?token={token_sec}')
    assert resp_dl_prova.status_code == 200
    assert resp_dl_prova.content.startswith(b'%PDF-1.4')
    print("   ✓ Download da prova oficial para impressão pela Secretaria validado com sucesso!")

    print("\n======================================================================")
    print("  TODOS OS TESTES E2E DO FLUXO SECRETARIA + COORDENAÇÃO PASSARAM 100%!")
    print("======================================================================")

if __name__ == '__main__':
    run_e2e_tests()
