from fastapi import (
    FastAPI,
    HTTPException,
    UploadFile,
    File,
    WebSocket,
    WebSocketDisconnect,
)
from fastapi.staticfiles import StaticFiles
from pathlib import Path
from uuid import uuid4
import asyncio
import json
import os
import shutil
from fastapi.middleware.cors import CORSMiddleware
from database import conectar_banco
from pydantic import BaseModel, Field
from typing import Literal
from dotenv import load_dotenv
from pywebpush import webpush, WebPushException
import re
import hashlib
import hmac
import secrets

BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env")

origens_cors = [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
]

origens_extras = [
    origem.strip()
    for origem in os.getenv("CORS_ORIGINS", "").split(",")
    if origem.strip()
]

origens_cors.extend(origens_extras)

VAPID_PUBLIC_KEY = os.getenv("VAPID_PUBLIC_KEY", "").strip()
VAPID_PRIVATE_KEY_PATH = Path(
    os.getenv(
        "VAPID_PRIVATE_KEY_PATH",
        str(BASE_DIR / "private_key.pem"),
    )
)
VAPID_SUBJECT = os.getenv(
    "VAPID_SUBJECT",
    "mailto:izidelivery@example.com",
).strip()

app = FastAPI(title="iziDelivery API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

UPLOAD_DIR = BASE_DIR / "uploads" / "produtos"

UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

app.mount(
    "/uploads",
    StaticFiles(directory=BASE_DIR / "uploads"),
    name="uploads",
)


class GerenciadorPedidos:
    def __init__(self):
        self.conexoes: list[WebSocket] = []

    async def conectar(self, websocket: WebSocket):
        await websocket.accept()
        self.conexoes.append(websocket)

    def desconectar(self, websocket: WebSocket):
        if websocket in self.conexoes:
            self.conexoes.remove(websocket)

    async def transmitir(self, mensagem: dict):
        desconectadas = []

        for conexao in self.conexoes:
            try:
                await conexao.send_json(mensagem)
            except Exception:
                desconectadas.append(conexao)

        for conexao in desconectadas:
            self.desconectar(conexao)


gerenciador_pedidos = GerenciadorPedidos()


def conteudo_notificacao_pedido(
    pedido_id: int,
    status: str,
    tipo_entrega: str,
    motivo: str | None = None,
):
    if status == "Confirmado":
        titulo = f"Pedido #{pedido_id} confirmado"
        corpo = "O estabelecimento aceitou seu pedido."
    elif status == "Em Preparação":
        titulo = f"Pedido #{pedido_id} em preparação"
        corpo = "Seu pedido já está sendo preparado."
    elif status == "Pronto":
        titulo = f"Pedido #{pedido_id} pronto"
        corpo = (
            "Seu pedido já pode ser retirado no estabelecimento."
            if tipo_entrega == "Retirada"
            else "Seu pedido está pronto e seguirá para entrega."
        )
    elif status == "Saiu para Entrega":
        titulo = f"Pedido #{pedido_id} saiu para entrega"
        corpo = "Seu pedido está a caminho do endereço informado."
    elif status == "Concluído":
        titulo = f"Pedido #{pedido_id} concluído"
        corpo = (
            "A retirada do pedido foi concluída."
            if tipo_entrega == "Retirada"
            else "A entrega do pedido foi concluída."
        )
    elif status == "Recusado":
        titulo = f"Pedido #{pedido_id} recusado"
        corpo = motivo or "O estabelecimento não pôde aceitar este pedido."
    elif status == "Cancelado":
        titulo = f"Pedido #{pedido_id} cancelado"
        corpo = motivo or "O pedido foi cancelado pelo estabelecimento."
    else:
        titulo = f"Pedido #{pedido_id} atualizado"
        corpo = f"Novo status: {status}."

    return {
        "title": titulo,
        "body": corpo,
        "status": status,
        "pedido_id": pedido_id,
        "url": f"/?acompanharPedido={pedido_id}",
        "tag": f"izidelivery-pedido-{pedido_id}",
    }


def enviar_push_cliente(
    cliente_id: int,
    pedido_id: int,
    status: str,
    tipo_entrega: str,
    motivo: str | None = None,
):
    if not VAPID_PUBLIC_KEY or not VAPID_PRIVATE_KEY_PATH.exists():
        print(
            "Web Push não enviado: configure VAPID_PUBLIC_KEY "
            "e VAPID_PRIVATE_KEY_PATH."
        )
        return

    conexao = conectar_banco()
    cursor = conexao.cursor(dictionary=True)

    try:
        cursor.execute(
            """
            SELECT
                id,
                endpoint,
                p256dh,
                auth
            FROM push_subscription
            WHERE cliente_id = %s
              AND ativo = TRUE
            """,
            (cliente_id,),
        )

        inscricoes = cursor.fetchall()

        if not inscricoes:
            return

        payload = json.dumps(
            conteudo_notificacao_pedido(
                pedido_id,
                status,
                tipo_entrega,
                motivo,
            ),
            ensure_ascii=False,
        )

        inscricoes_invalidas = []

        for inscricao in inscricoes:
            try:
                webpush(
                    subscription_info={
                        "endpoint": inscricao["endpoint"],
                        "keys": {
                            "p256dh": inscricao["p256dh"],
                            "auth": inscricao["auth"],
                        },
                    },
                    data=payload,
                    vapid_private_key=str(VAPID_PRIVATE_KEY_PATH),
                    vapid_claims={
                        "sub": VAPID_SUBJECT,
                    },
                )
            except WebPushException as erro:
                status_code = (
                    erro.response.status_code if erro.response is not None else None
                )

                if status_code in (404, 410):
                    inscricoes_invalidas.append(inscricao["id"])
                else:
                    print(
                        f"Falha ao enviar Web Push para inscrição "
                        f"{inscricao['id']}: {erro}"
                    )

        if inscricoes_invalidas:
            marcadores = ", ".join(["%s"] * len(inscricoes_invalidas))

            cursor.execute(
                f"""
                UPDATE push_subscription
                SET ativo = FALSE
                WHERE id IN ({marcadores})
                """,
                tuple(inscricoes_invalidas),
            )

            conexao.commit()

    finally:
        cursor.close()
        conexao.close()


class ProdutoNovo(BaseModel):
    grupo_id: int | None = None
    nome: str = Field(min_length=1, max_length=150)
    descricao: str | None = None
    preco: float = Field(gt=0)
    imagem_url: str | None = None


class ProdutoEdicao(BaseModel):
    grupo_id: int | None = None
    nome: str = Field(min_length=1, max_length=150)
    descricao: str | None = None
    preco: float = Field(gt=0)
    imagem_url: str | None = None


class ProdutoStatus(BaseModel):
    ativo: bool


class ItemPedidoNovo(BaseModel):
    produto_id: int
    quantidade: int = Field(gt=0)
    observacao: str | None = Field(default=None, max_length=500)


def normalizar_telefone(telefone: str) -> str:
    telefone_normalizado = re.sub(r"\D", "", telefone)

    if telefone_normalizado.startswith("55") and len(telefone_normalizado) in (12, 13):
        telefone_normalizado = telefone_normalizado[2:]

    if len(telefone_normalizado) not in (10, 11):
        raise HTTPException(
            status_code=400,
            detail="Telefone inválido",
        )

    return telefone_normalizado


def normalizar_email(email: str) -> str:
    email_normalizado = email.strip().lower()

    if "@" not in email_normalizado or "." not in email_normalizado.split("@")[-1]:
        raise HTTPException(
            status_code=400,
            detail="E-mail inválido",
        )

    return email_normalizado


def gerar_hash_senha(senha: str, salt: str | None = None):
    if salt is None:
        salt = secrets.token_hex(16)

    senha_hash = hashlib.pbkdf2_hmac(
        "sha256",
        senha.encode(),
        bytes.fromhex(salt),
        120000,
    ).hex()

    return salt, senha_hash


class ClienteNovo(BaseModel):
    telefone: str = Field(min_length=10, max_length=20)
    nome: str = Field(min_length=2, max_length=150)


class ClienteEdicao(BaseModel):
    nome: str = Field(min_length=2, max_length=150)


class EnderecoNovo(BaseModel):
    cliente_id: int
    logradouro: str = Field(min_length=2, max_length=150)
    numero: str = Field(min_length=1, max_length=20)
    complemento: str | None = None
    bairro: str = Field(min_length=2, max_length=100)
    cidade: str = Field(min_length=2, max_length=100)
    referencia: str | None = None


class PedidoNovo(BaseModel):
    cliente_id: int
    tipo_entrega: Literal["Entrega", "Retirada"]
    forma_pagamento: Literal["Pix", "Dinheiro"]
    endereco_id: int | None = None
    itens: list[ItemPedidoNovo]


class CarrinhoColaborativoCriar(BaseModel):
    cliente_id: int
    itens: list[ItemPedidoNovo] = Field(default_factory=list)


class CarrinhoColaborativoEntrar(BaseModel):
    apelido: str = Field(min_length=2, max_length=80)


class CarrinhoColaborativoAcao(BaseModel):
    participante_token: str = Field(min_length=20, max_length=200)


class ItemCarrinhoColaborativoNovo(BaseModel):
    participante_token: str = Field(min_length=20, max_length=200)
    produto_id: int
    quantidade: int = Field(gt=0, le=99)
    observacao: str | None = Field(default=None, max_length=500)


class ItemCarrinhoColaborativoQuantidade(BaseModel):
    participante_token: str = Field(min_length=20, max_length=200)
    quantidade: int = Field(gt=0, le=99)


class FinalizacaoCarrinhoColaborativo(BaseModel):
    participante_token: str = Field(min_length=20, max_length=200)
    cliente_id: int
    tipo_entrega: Literal["Entrega", "Retirada"]
    forma_pagamento: Literal["Pix", "Dinheiro"]
    endereco_id: int | None = None


class AtualizacaoStatusPedido(BaseModel):
    status: Literal[
        "Aguardando Confirmação",
        "Confirmado",
        "Em Preparação",
        "Pronto",
        "Saiu para Entrega",
        "Concluído",
        "Recusado",
        "Cancelado",
    ]

    motivo: str | None = Field(
        default=None,
        max_length=500,
    )


class CancelamentoPedidoCliente(BaseModel):
    cliente_id: int
    motivo: str = Field(
        min_length=5,
        max_length=500,
    )


class ChavesPush(BaseModel):
    p256dh: str = Field(min_length=10)
    auth: str = Field(min_length=5)


class InscricaoPushNova(BaseModel):
    cliente_id: int
    endpoint: str = Field(min_length=20)
    keys: ChavesPush


class InscricaoPushRemocao(BaseModel):
    cliente_id: int
    endpoint: str = Field(min_length=20)


class UsuarioEstabelecimentoCadastro(BaseModel):
    nome: str = Field(min_length=2, max_length=150)
    email: str = Field(min_length=5, max_length=190)
    senha: str = Field(min_length=6, max_length=100)


class UsuarioEstabelecimentoLogin(BaseModel):
    email: str
    senha: str


def hash_token_carrinho(token: str):
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def gerar_token_carrinho():
    return secrets.token_urlsafe(32)


def validar_cliente_existente(cursor, cliente_id: int):
    cursor.execute(
        """
        SELECT id, nome
        FROM cliente
        WHERE id = %s
        """,
        (cliente_id,),
    )

    cliente = cursor.fetchone()

    if cliente is None:
        raise HTTPException(
            status_code=404,
            detail="Cliente não encontrado.",
        )

    return cliente


def buscar_carrinho_por_token(
    cursor,
    sessao_token: str,
    bloquear: bool = False,
):
    token_hash = hash_token_carrinho(sessao_token)
    sufixo = " FOR UPDATE" if bloquear else ""

    cursor.execute(
        f"""
        SELECT
            carrinho.id,
            carrinho.status,
            carrinho.criador_cliente_id,
            criador.nome AS criador_nome,
            carrinho.pedido_id,
            carrinho.criado_em,
            carrinho.atualizado_em
        FROM carrinho_colaborativo AS carrinho
        INNER JOIN cliente AS criador
            ON criador.id = carrinho.criador_cliente_id
        WHERE (
                carrinho.sessao_token_hash = %s
                OR carrinho.sessao_token_publico = %s
              )
          AND carrinho.estabelecimento_id = 1
        {sufixo}
        """,
        (token_hash, sessao_token),
    )

    carrinho = cursor.fetchone()

    if carrinho is None:
        raise HTTPException(
            status_code=404,
            detail="Sessão colaborativa não encontrada.",
        )

    return carrinho


def buscar_participante_por_token(
    cursor,
    carrinho_id: int,
    participante_token: str,
):
    token_hash = hash_token_carrinho(participante_token)

    cursor.execute(
        """
        SELECT
            participante.id,
            participante.cliente_id,
            participante.apelido,
            participante.eh_criador,
            participante.status,
            participante.entrou_em,
            participante.concluido_em
        FROM carrinho_colaborativo_participante AS participante
        WHERE participante.carrinho_id = %s
          AND (
                participante.participante_token_hash = %s
                OR EXISTS (
                    SELECT 1
                    FROM carrinho_colaborativo_participante_acesso AS acesso
                    WHERE acesso.participante_id = participante.id
                      AND acesso.participante_token_hash = %s
                )
              )
        """,
        (
            carrinho_id,
            token_hash,
            token_hash,
        ),
    )

    participante = cursor.fetchone()

    if participante is None:
        raise HTTPException(
            status_code=403,
            detail="Sua participação nesta sessão não é mais válida.",
        )

    return participante


def obter_estado_carrinho_colaborativo(
    cursor,
    sessao_token: str,
    participante_token: str,
):
    carrinho = buscar_carrinho_por_token(cursor, sessao_token)
    participante_atual = buscar_participante_por_token(
        cursor,
        carrinho["id"],
        participante_token,
    )

    cursor.execute(
        """
        SELECT
            id,
            apelido,
            eh_criador,
            status,
            entrou_em,
            concluido_em
        FROM carrinho_colaborativo_participante
        WHERE carrinho_id = %s
        ORDER BY eh_criador DESC, entrou_em ASC, id ASC
        """,
        (carrinho["id"],),
    )

    participantes = cursor.fetchall()

    cursor.execute(
        """
        SELECT
            item.id,
            item.participante_id,
            participante.apelido AS participante_apelido,
            participante.eh_criador AS participante_eh_criador,
            item.produto_id,
            produto.nome AS produto_nome,
            produto.descricao AS produto_descricao,
            produto.imagem_url,
            item.quantidade,
            item.observacao,
            CAST(item.preco_unitario AS DOUBLE) AS preco_unitario,
            CAST(item.quantidade * item.preco_unitario AS DOUBLE) AS subtotal
        FROM carrinho_colaborativo_item AS item
        INNER JOIN carrinho_colaborativo_participante AS participante
            ON participante.id = item.participante_id
        INNER JOIN produto
            ON produto.id = item.produto_id
        WHERE item.carrinho_id = %s
        ORDER BY participante.entrou_em ASC, item.id ASC
        """,
        (carrinho["id"],),
    )

    itens = cursor.fetchall()

    participante_atual["eh_criador"] = bool(participante_atual["eh_criador"])

    for participante in participantes:
        participante["eh_criador"] = bool(participante["eh_criador"])

    for item in itens:
        item["participante_eh_criador"] = bool(item["participante_eh_criador"])

    total = sum(float(item["subtotal"]) for item in itens)
    total_participantes = len(participantes)
    concluidos = sum(
        1 for participante in participantes if participante["status"] == "Concluido"
    )

    return {
        "id": carrinho["id"],
        "status": carrinho["status"],
        "criador_nome": carrinho["criador_nome"],
        "pedido_id": carrinho["pedido_id"],
        "criado_em": carrinho["criado_em"],
        "atualizado_em": carrinho["atualizado_em"],
        "eh_criador": bool(participante_atual["eh_criador"]),
        "participante_atual": participante_atual,
        "participantes": participantes,
        "itens": itens,
        "total": total,
        "concluidos": concluidos,
        "total_participantes": total_participantes,
        "todos_concluidos": (
            total_participantes > 0 and concluidos == total_participantes
        ),
    }


def validar_participante_pode_editar(carrinho, participante):
    if carrinho["status"] != "Aberto":
        raise HTTPException(
            status_code=400,
            detail="A sessão não aceita mais alterações.",
        )

    if participante["status"] != "Escolhendo":
        raise HTTPException(
            status_code=400,
            detail=(
                "Você já concluiu sua participação e seus itens " "estão bloqueados."
            ),
        )


def inserir_item_colaborativo(
    cursor,
    carrinho_id: int,
    participante_id: int,
    produto_id: int,
    quantidade: int,
    observacao: str | None,
):
    cursor.execute(
        """
        SELECT id, preco
        FROM produto
        WHERE id = %s
          AND ativo = TRUE
        """,
        (produto_id,),
    )

    produto = cursor.fetchone()

    if produto is None:
        raise HTTPException(
            status_code=404,
            detail="Produto não encontrado ou indisponível.",
        )

    observacao_normalizada = (
        observacao.strip() if observacao and observacao.strip() else None
    )

    cursor.execute(
        """
        SELECT id
        FROM carrinho_colaborativo_item
        WHERE carrinho_id = %s
          AND participante_id = %s
          AND produto_id = %s
          AND (
                (observacao IS NULL AND %s IS NULL)
                OR observacao = %s
              )
        """,
        (
            carrinho_id,
            participante_id,
            produto_id,
            observacao_normalizada,
            observacao_normalizada,
        ),
    )

    existente = cursor.fetchone()

    if existente:
        cursor.execute(
            """
            UPDATE carrinho_colaborativo_item
            SET
                quantidade = quantidade + %s,
                preco_unitario = %s
            WHERE id = %s
            """,
            (
                quantidade,
                produto["preco"],
                existente["id"],
            ),
        )
    else:
        cursor.execute(
            """
            INSERT INTO carrinho_colaborativo_item (
                carrinho_id,
                participante_id,
                produto_id,
                quantidade,
                observacao,
                preco_unitario
            )
            VALUES (%s, %s, %s, %s, %s, %s)
            """,
            (
                carrinho_id,
                participante_id,
                produto_id,
                quantidade,
                observacao_normalizada,
                produto["preco"],
            ),
        )


def tocar_carrinho_colaborativo(cursor, carrinho_id: int):
    cursor.execute(
        """
        UPDATE carrinho_colaborativo
        SET atualizado_em = CURRENT_TIMESTAMP
        WHERE id = %s
        """,
        (carrinho_id,),
    )


@app.get("/api/health")
def verificar_api():
    return {"status": "ok"}


@app.get("/api/notificacoes/chave-publica")
def obter_chave_publica_push():
    if not VAPID_PUBLIC_KEY:
        raise HTTPException(
            status_code=503,
            detail="Web Push ainda não foi configurado no servidor.",
        )

    return {"public_key": VAPID_PUBLIC_KEY}


@app.post("/api/notificacoes/inscricoes", status_code=201)
def salvar_inscricao_push(dados: InscricaoPushNova):
    endpoint_hash = hashlib.sha256(dados.endpoint.encode("utf-8")).hexdigest()

    conexao = conectar_banco()
    cursor = conexao.cursor(dictionary=True)

    try:
        cursor.execute(
            """
            SELECT id
            FROM cliente
            WHERE id = %s
            """,
            (dados.cliente_id,),
        )

        if cursor.fetchone() is None:
            raise HTTPException(
                status_code=404,
                detail="Cliente não encontrado",
            )

        cursor.execute(
            """
            INSERT INTO push_subscription (
                cliente_id,
                endpoint_hash,
                endpoint,
                p256dh,
                auth,
                ativo
            )
            VALUES (%s, %s, %s, %s, %s, TRUE)
            ON DUPLICATE KEY UPDATE
                cliente_id = VALUES(cliente_id),
                endpoint = VALUES(endpoint),
                p256dh = VALUES(p256dh),
                auth = VALUES(auth),
                ativo = TRUE,
                atualizado_em = CURRENT_TIMESTAMP
            """,
            (
                dados.cliente_id,
                endpoint_hash,
                dados.endpoint,
                dados.keys.p256dh,
                dados.keys.auth,
            ),
        )

        conexao.commit()
        return {"ok": True}

    except Exception:
        conexao.rollback()
        raise

    finally:
        cursor.close()
        conexao.close()


@app.post("/api/notificacoes/inscricoes/remover")
def remover_inscricao_push(dados: InscricaoPushRemocao):
    endpoint_hash = hashlib.sha256(dados.endpoint.encode("utf-8")).hexdigest()

    conexao = conectar_banco()
    cursor = conexao.cursor()

    try:
        cursor.execute(
            """
            UPDATE push_subscription
            SET ativo = FALSE
            WHERE cliente_id = %s
              AND endpoint_hash = %s
            """,
            (
                dados.cliente_id,
                endpoint_hash,
            ),
        )

        conexao.commit()
        return {"ok": True}

    except Exception:
        conexao.rollback()
        raise

    finally:
        cursor.close()
        conexao.close()


@app.websocket("/ws/pedidos")
async def websocket_pedidos(websocket: WebSocket):
    await gerenciador_pedidos.conectar(websocket)

    try:
        while True:
            await websocket.receive_text()

    except WebSocketDisconnect:
        gerenciador_pedidos.desconectar(websocket)


@app.post("/api/carrinhos-colaborativos", status_code=201)
async def criar_carrinho_colaborativo(
    dados: CarrinhoColaborativoCriar,
):
    conexao = conectar_banco()
    cursor = conexao.cursor(dictionary=True)

    try:
        cliente = validar_cliente_existente(cursor, dados.cliente_id)
        sessao_token = gerar_token_carrinho()
        participante_token = gerar_token_carrinho()

        cursor.execute(
            """
            INSERT INTO carrinho_colaborativo (
                estabelecimento_id,
                sessao_token_hash,
                sessao_token_publico,
                criador_cliente_id,
                status
            )
            VALUES (1, %s, %s, %s, 'Aberto')
            """,
            (
                hash_token_carrinho(sessao_token),
                sessao_token,
                dados.cliente_id,
            ),
        )

        carrinho_id = cursor.lastrowid

        cursor.execute(
            """
            INSERT INTO carrinho_colaborativo_participante (
                carrinho_id,
                cliente_id,
                apelido,
                participante_token_hash,
                eh_criador,
                status
            )
            VALUES (%s, %s, %s, %s, TRUE, 'Escolhendo')
            """,
            (
                carrinho_id,
                dados.cliente_id,
                cliente["nome"],
                hash_token_carrinho(participante_token),
            ),
        )

        participante_id = cursor.lastrowid

        for item in dados.itens:
            inserir_item_colaborativo(
                cursor,
                carrinho_id,
                participante_id,
                item.produto_id,
                item.quantidade,
                item.observacao,
            )

        conexao.commit()

        estado = obter_estado_carrinho_colaborativo(
            cursor,
            sessao_token,
            participante_token,
        )

        await gerenciador_pedidos.transmitir(
            {
                "tipo": "carrinho_colaborativo_atualizado",
                "carrinho_id": carrinho_id,
                "acao": "criado",
            }
        )

        return {
            **estado,
            "sessao_token": sessao_token,
            "participante_token": participante_token,
        }

    except Exception:
        conexao.rollback()
        raise

    finally:
        cursor.close()
        conexao.close()


@app.get("/api/clientes/{cliente_id}/carrinho-colaborativo-ativo")
def recuperar_carrinho_colaborativo_criador(cliente_id: int):
    conexao = conectar_banco()
    cursor = conexao.cursor(dictionary=True)

    try:
        validar_cliente_existente(cursor, cliente_id)

        cursor.execute(
            """
            SELECT
                id,
                sessao_token_publico
            FROM carrinho_colaborativo
            WHERE criador_cliente_id = %s
              AND estabelecimento_id = 1
              AND status IN ('Aberto', 'Finalizando')
            ORDER BY id DESC
            LIMIT 1
            """,
            (cliente_id,),
        )
        carrinho = cursor.fetchone()

        if carrinho is None:
            raise HTTPException(
                status_code=404,
                detail="Nenhuma sessão colaborativa ativa foi encontrada.",
            )

        sessao_token = carrinho["sessao_token_publico"]

        if not sessao_token:
            sessao_token = gerar_token_carrinho()
            cursor.execute(
                """
                UPDATE carrinho_colaborativo
                SET sessao_token_publico = %s
                WHERE id = %s
                """,
                (sessao_token, carrinho["id"]),
            )

        cursor.execute(
            """
            SELECT id
            FROM carrinho_colaborativo_participante
            WHERE carrinho_id = %s
              AND cliente_id = %s
              AND eh_criador = TRUE
            LIMIT 1
            """,
            (carrinho["id"], cliente_id),
        )
        participante = cursor.fetchone()

        if participante is None:
            raise HTTPException(
                status_code=404,
                detail="O criador desta sessão não foi encontrado.",
            )

        participante_token = gerar_token_carrinho()

        cursor.execute(
            """
            INSERT INTO carrinho_colaborativo_participante_acesso (
                participante_id,
                participante_token_hash
            )
            VALUES (%s, %s)
            """,
            (
                participante["id"],
                hash_token_carrinho(participante_token),
            ),
        )

        conexao.commit()

        estado = obter_estado_carrinho_colaborativo(
            cursor,
            sessao_token,
            participante_token,
        )

        return {
            **estado,
            "sessao_token": sessao_token,
            "participante_token": participante_token,
        }

    except Exception:
        conexao.rollback()
        raise

    finally:
        cursor.close()
        conexao.close()


@app.get("/api/carrinhos-colaborativos/sessoes/{sessao_token}")
def consultar_convite_carrinho_colaborativo(sessao_token: str):
    conexao = conectar_banco()
    cursor = conexao.cursor(dictionary=True)

    try:
        carrinho = buscar_carrinho_por_token(cursor, sessao_token)

        cursor.execute(
            """
            SELECT COUNT(*) AS total
            FROM carrinho_colaborativo_participante
            WHERE carrinho_id = %s
            """,
            (carrinho["id"],),
        )

        total = cursor.fetchone()["total"]

        return {
            "id": carrinho["id"],
            "status": carrinho["status"],
            "criador_nome": carrinho["criador_nome"],
            "total_participantes": total,
            "disponivel_para_entrada": carrinho["status"] == "Aberto",
        }

    finally:
        cursor.close()
        conexao.close()


@app.post("/api/carrinhos-colaborativos/sessoes/{sessao_token}/entrar", status_code=201)
async def entrar_carrinho_colaborativo(
    sessao_token: str,
    dados: CarrinhoColaborativoEntrar,
):
    conexao = conectar_banco()
    cursor = conexao.cursor(dictionary=True)

    try:
        carrinho = buscar_carrinho_por_token(
            cursor,
            sessao_token,
            bloquear=True,
        )

        if carrinho["status"] != "Aberto":
            raise HTTPException(
                status_code=400,
                detail="Esta sessão não aceita mais participantes.",
            )

        apelido = dados.apelido.strip()
        participante_token = gerar_token_carrinho()

        cursor.execute(
            """
            SELECT id
            FROM carrinho_colaborativo_participante
            WHERE carrinho_id = %s
              AND LOWER(apelido) = LOWER(%s)
            """,
            (
                carrinho["id"],
                apelido,
            ),
        )

        if cursor.fetchone() is not None:
            raise HTTPException(
                status_code=409,
                detail="Esse apelido já está sendo usado nesta sessão.",
            )

        cursor.execute(
            """
            INSERT INTO carrinho_colaborativo_participante (
                carrinho_id,
                cliente_id,
                apelido,
                participante_token_hash,
                eh_criador,
                status
            )
            VALUES (%s, NULL, %s, %s, FALSE, 'Escolhendo')
            """,
            (
                carrinho["id"],
                apelido,
                hash_token_carrinho(participante_token),
            ),
        )

        tocar_carrinho_colaborativo(cursor, carrinho["id"])
        conexao.commit()

        estado = obter_estado_carrinho_colaborativo(
            cursor,
            sessao_token,
            participante_token,
        )

        await gerenciador_pedidos.transmitir(
            {
                "tipo": "carrinho_colaborativo_atualizado",
                "carrinho_id": carrinho["id"],
                "acao": "participante_entrou",
            }
        )

        return {
            **estado,
            "sessao_token": sessao_token,
            "participante_token": participante_token,
        }

    except Exception:
        conexao.rollback()
        raise

    finally:
        cursor.close()
        conexao.close()


@app.get("/api/carrinhos-colaborativos/sessoes/{sessao_token}/estado")
def consultar_estado_carrinho_colaborativo(
    sessao_token: str,
    participante_token: str,
):
    conexao = conectar_banco()
    cursor = conexao.cursor(dictionary=True)

    try:
        return obter_estado_carrinho_colaborativo(
            cursor,
            sessao_token,
            participante_token,
        )

    finally:
        cursor.close()
        conexao.close()


@app.post("/api/carrinhos-colaborativos/sessoes/{sessao_token}/itens", status_code=201)
async def adicionar_item_carrinho_colaborativo(
    sessao_token: str,
    dados: ItemCarrinhoColaborativoNovo,
):
    conexao = conectar_banco()
    cursor = conexao.cursor(dictionary=True)

    try:
        carrinho = buscar_carrinho_por_token(cursor, sessao_token)
        participante = buscar_participante_por_token(
            cursor,
            carrinho["id"],
            dados.participante_token,
        )
        validar_participante_pode_editar(carrinho, participante)

        inserir_item_colaborativo(
            cursor,
            carrinho["id"],
            participante["id"],
            dados.produto_id,
            dados.quantidade,
            dados.observacao,
        )

        tocar_carrinho_colaborativo(cursor, carrinho["id"])
        conexao.commit()

        estado = obter_estado_carrinho_colaborativo(
            cursor,
            sessao_token,
            dados.participante_token,
        )

        await gerenciador_pedidos.transmitir(
            {
                "tipo": "carrinho_colaborativo_atualizado",
                "carrinho_id": carrinho["id"],
                "acao": "item_adicionado",
                "participante_id": participante["id"],
            }
        )

        return estado

    except Exception:
        conexao.rollback()
        raise

    finally:
        cursor.close()
        conexao.close()


@app.patch("/api/carrinhos-colaborativos/sessoes/{sessao_token}/itens/{item_id}")
async def alterar_item_carrinho_colaborativo(
    sessao_token: str,
    item_id: int,
    dados: ItemCarrinhoColaborativoQuantidade,
):
    conexao = conectar_banco()
    cursor = conexao.cursor(dictionary=True)

    try:
        carrinho = buscar_carrinho_por_token(cursor, sessao_token)
        participante = buscar_participante_por_token(
            cursor,
            carrinho["id"],
            dados.participante_token,
        )
        validar_participante_pode_editar(carrinho, participante)

        cursor.execute(
            """
            SELECT id, participante_id
            FROM carrinho_colaborativo_item
            WHERE id = %s
              AND carrinho_id = %s
            """,
            (
                item_id,
                carrinho["id"],
            ),
        )

        item = cursor.fetchone()

        if item is None:
            raise HTTPException(
                status_code=404,
                detail="Item não encontrado.",
            )

        if item["participante_id"] != participante["id"]:
            raise HTTPException(
                status_code=403,
                detail="Você só pode alterar os seus próprios itens.",
            )

        cursor.execute(
            """
            UPDATE carrinho_colaborativo_item
            SET quantidade = %s
            WHERE id = %s
            """,
            (
                dados.quantidade,
                item_id,
            ),
        )

        tocar_carrinho_colaborativo(cursor, carrinho["id"])
        conexao.commit()

        estado = obter_estado_carrinho_colaborativo(
            cursor,
            sessao_token,
            dados.participante_token,
        )

        await gerenciador_pedidos.transmitir(
            {
                "tipo": "carrinho_colaborativo_atualizado",
                "carrinho_id": carrinho["id"],
                "acao": "item_alterado",
                "participante_id": participante["id"],
            }
        )

        return estado

    except Exception:
        conexao.rollback()
        raise

    finally:
        cursor.close()
        conexao.close()


@app.delete("/api/carrinhos-colaborativos/sessoes/{sessao_token}/itens/{item_id}")
async def remover_item_carrinho_colaborativo(
    sessao_token: str,
    item_id: int,
    participante_token: str,
):
    conexao = conectar_banco()
    cursor = conexao.cursor(dictionary=True)

    try:
        carrinho = buscar_carrinho_por_token(cursor, sessao_token)
        participante = buscar_participante_por_token(
            cursor,
            carrinho["id"],
            participante_token,
        )
        validar_participante_pode_editar(carrinho, participante)

        cursor.execute(
            """
            SELECT id, participante_id
            FROM carrinho_colaborativo_item
            WHERE id = %s
              AND carrinho_id = %s
            """,
            (
                item_id,
                carrinho["id"],
            ),
        )

        item = cursor.fetchone()

        if item is None:
            raise HTTPException(
                status_code=404,
                detail="Item não encontrado.",
            )

        if item["participante_id"] != participante["id"]:
            raise HTTPException(
                status_code=403,
                detail="Você só pode remover os seus próprios itens.",
            )

        cursor.execute(
            """
            DELETE FROM carrinho_colaborativo_item
            WHERE id = %s
            """,
            (item_id,),
        )

        tocar_carrinho_colaborativo(cursor, carrinho["id"])
        conexao.commit()

        estado = obter_estado_carrinho_colaborativo(
            cursor,
            sessao_token,
            participante_token,
        )

        await gerenciador_pedidos.transmitir(
            {
                "tipo": "carrinho_colaborativo_atualizado",
                "carrinho_id": carrinho["id"],
                "acao": "item_removido",
                "participante_id": participante["id"],
            }
        )

        return estado

    except Exception:
        conexao.rollback()
        raise

    finally:
        cursor.close()
        conexao.close()


@app.post("/api/carrinhos-colaborativos/sessoes/{sessao_token}/concluir")
async def concluir_participacao_carrinho_colaborativo(
    sessao_token: str,
    dados: CarrinhoColaborativoAcao,
):
    conexao = conectar_banco()
    cursor = conexao.cursor(dictionary=True)

    try:
        carrinho = buscar_carrinho_por_token(
            cursor,
            sessao_token,
            bloquear=True,
        )
        participante = buscar_participante_por_token(
            cursor,
            carrinho["id"],
            dados.participante_token,
        )

        if carrinho["status"] != "Aberto":
            raise HTTPException(
                status_code=400,
                detail="A sessão não aceita mais conclusões.",
            )

        cursor.execute(
            """
            SELECT COUNT(*) AS total_itens
            FROM carrinho_colaborativo_item
            WHERE carrinho_id = %s
              AND participante_id = %s
            """,
            (
                carrinho["id"],
                participante["id"],
            ),
        )

        if int(cursor.fetchone()["total_itens"] or 0) == 0:
            raise HTTPException(
                status_code=400,
                detail=(
                    "Adicione pelo menos um produto antes de concluir "
                    "sua participação."
                ),
            )

        if participante["status"] == "Escolhendo":
            cursor.execute(
                """
                UPDATE carrinho_colaborativo_participante
                SET
                    status = 'Concluido',
                    concluido_em = CURRENT_TIMESTAMP
                WHERE id = %s
                """,
                (participante["id"],),
            )
            tocar_carrinho_colaborativo(cursor, carrinho["id"])
            conexao.commit()

        estado = obter_estado_carrinho_colaborativo(
            cursor,
            sessao_token,
            dados.participante_token,
        )

        await gerenciador_pedidos.transmitir(
            {
                "tipo": "carrinho_colaborativo_atualizado",
                "carrinho_id": carrinho["id"],
                "acao": "participante_concluiu",
                "participante_id": participante["id"],
            }
        )

        return estado

    except Exception:
        conexao.rollback()
        raise

    finally:
        cursor.close()
        conexao.close()


@app.post("/api/carrinhos-colaborativos/sessoes/{sessao_token}/sair")
async def sair_carrinho_colaborativo(
    sessao_token: str,
    dados: CarrinhoColaborativoAcao,
):
    conexao = conectar_banco()
    cursor = conexao.cursor(dictionary=True)

    try:
        carrinho = buscar_carrinho_por_token(
            cursor,
            sessao_token,
            bloquear=True,
        )
        participante = buscar_participante_por_token(
            cursor,
            carrinho["id"],
            dados.participante_token,
        )

        if participante["eh_criador"]:
            raise HTTPException(
                status_code=400,
                detail="O criador deve encerrar a sessão, não sair dela.",
            )

        if carrinho["status"] != "Aberto":
            raise HTTPException(
                status_code=400,
                detail="Não é possível sair depois que a finalização começou.",
            )

        if participante["status"] == "Concluido":
            raise HTTPException(
                status_code=400,
                detail="Sua participação já foi concluída e está bloqueada.",
            )

        cursor.execute(
            """
            DELETE FROM carrinho_colaborativo_participante
            WHERE id = %s
            """,
            (participante["id"],),
        )
        tocar_carrinho_colaborativo(cursor, carrinho["id"])
        conexao.commit()

        await gerenciador_pedidos.transmitir(
            {
                "tipo": "carrinho_colaborativo_atualizado",
                "carrinho_id": carrinho["id"],
                "acao": "participante_saiu",
            }
        )

        return {"ok": True}

    except Exception:
        conexao.rollback()
        raise

    finally:
        cursor.close()
        conexao.close()


@app.delete(
    "/api/carrinhos-colaborativos/sessoes/{sessao_token}/participantes/{participante_id}"
)
async def remover_participante_carrinho_colaborativo(
    sessao_token: str,
    participante_id: int,
    participante_token: str,
):
    conexao = conectar_banco()
    cursor = conexao.cursor(dictionary=True)

    try:
        carrinho = buscar_carrinho_por_token(
            cursor,
            sessao_token,
            bloquear=True,
        )
        criador = buscar_participante_por_token(
            cursor,
            carrinho["id"],
            participante_token,
        )

        if not criador["eh_criador"]:
            raise HTTPException(
                status_code=403,
                detail="Somente o criador pode remover participantes.",
            )

        if carrinho["status"] != "Aberto":
            raise HTTPException(
                status_code=400,
                detail="A lista de participantes já foi congelada.",
            )

        cursor.execute(
            """
            SELECT id, eh_criador, apelido
            FROM carrinho_colaborativo_participante
            WHERE id = %s
              AND carrinho_id = %s
            """,
            (
                participante_id,
                carrinho["id"],
            ),
        )
        alvo = cursor.fetchone()

        if alvo is None:
            raise HTTPException(
                status_code=404,
                detail="Participante não encontrado.",
            )

        if alvo["eh_criador"]:
            raise HTTPException(
                status_code=400,
                detail="O criador não pode remover a si próprio.",
            )

        cursor.execute(
            """
            DELETE FROM carrinho_colaborativo_participante
            WHERE id = %s
            """,
            (participante_id,),
        )
        tocar_carrinho_colaborativo(cursor, carrinho["id"])
        conexao.commit()

        estado = obter_estado_carrinho_colaborativo(
            cursor,
            sessao_token,
            participante_token,
        )

        await gerenciador_pedidos.transmitir(
            {
                "tipo": "carrinho_colaborativo_atualizado",
                "carrinho_id": carrinho["id"],
                "acao": "participante_removido",
                "participante_id": participante_id,
            }
        )

        return estado

    except Exception:
        conexao.rollback()
        raise

    finally:
        cursor.close()
        conexao.close()


@app.post("/api/carrinhos-colaborativos/sessoes/{sessao_token}/encerrar")
async def encerrar_carrinho_colaborativo(
    sessao_token: str,
    dados: CarrinhoColaborativoAcao,
):
    conexao = conectar_banco()
    cursor = conexao.cursor(dictionary=True)

    try:
        carrinho = buscar_carrinho_por_token(
            cursor,
            sessao_token,
            bloquear=True,
        )
        criador = buscar_participante_por_token(
            cursor,
            carrinho["id"],
            dados.participante_token,
        )

        if not criador["eh_criador"]:
            raise HTTPException(
                status_code=403,
                detail="Somente o criador pode encerrar a sessão.",
            )

        if carrinho["status"] != "Aberto":
            raise HTTPException(
                status_code=400,
                detail="Esta sessão não está mais aberta.",
            )

        cursor.execute(
            """
            UPDATE carrinho_colaborativo
            SET
                status = 'Encerrado',
                atualizado_em = CURRENT_TIMESTAMP
            WHERE id = %s
            """,
            (carrinho["id"],),
        )
        conexao.commit()

        await gerenciador_pedidos.transmitir(
            {
                "tipo": "carrinho_colaborativo_atualizado",
                "carrinho_id": carrinho["id"],
                "acao": "encerrado",
                "status": "Encerrado",
            }
        )

        return {"ok": True, "status": "Encerrado"}

    except Exception:
        conexao.rollback()
        raise

    finally:
        cursor.close()
        conexao.close()


@app.post("/api/carrinhos-colaborativos/sessoes/{sessao_token}/iniciar-finalizacao")
async def iniciar_finalizacao_carrinho_colaborativo(
    sessao_token: str,
    dados: CarrinhoColaborativoAcao,
):
    conexao = conectar_banco()
    cursor = conexao.cursor(dictionary=True)

    try:
        carrinho = buscar_carrinho_por_token(
            cursor,
            sessao_token,
            bloquear=True,
        )
        criador = buscar_participante_por_token(
            cursor,
            carrinho["id"],
            dados.participante_token,
        )

        if not criador["eh_criador"]:
            raise HTTPException(
                status_code=403,
                detail="Somente o criador pode iniciar a finalização.",
            )

        if carrinho["status"] != "Aberto":
            raise HTTPException(
                status_code=400,
                detail="A sessão não está disponível para iniciar a finalização.",
            )

        cursor.execute(
            """
            SELECT
                COUNT(*) AS total,
                SUM(status = 'Concluido') AS concluidos
            FROM carrinho_colaborativo_participante
            WHERE carrinho_id = %s
            """,
            (carrinho["id"],),
        )
        contagem = cursor.fetchone()
        total = int(contagem["total"] or 0)
        concluidos = int(contagem["concluidos"] or 0)

        if total < 2:
            raise HTTPException(
                status_code=400,
                detail=(
                    "O pedido colaborativo precisa ter pelo menos "
                    "2 participantes para prosseguir."
                ),
            )

        if total == 0 or concluidos != total:
            raise HTTPException(
                status_code=400,
                detail=(
                    "Todos os participantes precisam concluir suas escolhas "
                    "antes do checkout."
                ),
            )

        cursor.execute(
            """
            SELECT COUNT(*) AS total_itens
            FROM carrinho_colaborativo_item
            WHERE carrinho_id = %s
            """,
            (carrinho["id"],),
        )

        if int(cursor.fetchone()["total_itens"] or 0) == 0:
            raise HTTPException(
                status_code=400,
                detail="O pedido colaborativo não possui itens.",
            )

        cursor.execute(
            """
            UPDATE carrinho_colaborativo
            SET
                status = 'Finalizando',
                atualizado_em = CURRENT_TIMESTAMP
            WHERE id = %s
            """,
            (carrinho["id"],),
        )
        conexao.commit()

        estado = obter_estado_carrinho_colaborativo(
            cursor,
            sessao_token,
            dados.participante_token,
        )

        await gerenciador_pedidos.transmitir(
            {
                "tipo": "carrinho_colaborativo_atualizado",
                "carrinho_id": carrinho["id"],
                "acao": "finalizacao_iniciada",
                "status": "Finalizando",
            }
        )

        return estado

    except Exception:
        conexao.rollback()
        raise

    finally:
        cursor.close()
        conexao.close()


@app.post(
    "/api/carrinhos-colaborativos/sessoes/{sessao_token}/finalizar", status_code=201
)
async def finalizar_carrinho_colaborativo(
    sessao_token: str,
    dados: FinalizacaoCarrinhoColaborativo,
):
    conexao = conectar_banco()
    cursor = conexao.cursor(dictionary=True)

    try:
        carrinho = buscar_carrinho_por_token(
            cursor,
            sessao_token,
            bloquear=True,
        )
        criador = buscar_participante_por_token(
            cursor,
            carrinho["id"],
            dados.participante_token,
        )

        if not criador["eh_criador"]:
            raise HTTPException(
                status_code=403,
                detail="Somente o criador pode finalizar o pedido colaborativo.",
            )

        if carrinho["criador_cliente_id"] != dados.cliente_id:
            raise HTTPException(
                status_code=403,
                detail="O responsável informado não corresponde ao criador.",
            )

        if carrinho["status"] == "Finalizado" or carrinho["pedido_id"]:
            raise HTTPException(
                status_code=409,
                detail="Esta sessão já gerou um pedido.",
            )

        if carrinho["status"] != "Finalizando":
            raise HTTPException(
                status_code=400,
                detail="Inicie a etapa de finalização antes de enviar o pedido.",
            )

        endereco = None

        if dados.tipo_entrega == "Entrega":
            if dados.endereco_id is None:
                raise HTTPException(
                    status_code=400,
                    detail="Selecione um endereço de entrega.",
                )

            cursor.execute(
                """
                SELECT
                    endereco.id,
                    endereco.logradouro,
                    endereco.numero,
                    endereco.complemento,
                    endereco.bairro,
                    endereco.cidade,
                    endereco.referencia
                FROM endereco_cliente AS endereco
                WHERE endereco.id = %s
                  AND endereco.cliente_id = %s
                """,
                (
                    dados.endereco_id,
                    dados.cliente_id,
                ),
            )
            endereco = cursor.fetchone()

            if endereco is None:
                raise HTTPException(
                    status_code=404,
                    detail="Selecione um endereço válido do criador da sessão.",
                )

        cursor.execute(
            """
            SELECT
                item.produto_id,
                item.quantidade,
                item.observacao,
                item.preco_unitario,
                participante.apelido AS participante_apelido
            FROM carrinho_colaborativo_item AS item
            INNER JOIN carrinho_colaborativo_participante AS participante
                ON participante.id = item.participante_id
            WHERE item.carrinho_id = %s
            ORDER BY participante.entrou_em ASC, item.id ASC
            """,
            (carrinho["id"],),
        )
        itens = cursor.fetchall()

        if not itens:
            raise HTTPException(
                status_code=400,
                detail="O pedido colaborativo não possui itens.",
            )

        total = sum(item["preco_unitario"] * item["quantidade"] for item in itens)

        cursor.execute(
            """
            INSERT INTO pedido (
                estabelecimento_id,
                cliente_id,
                status,
                tipo_entrega,
                forma_pagamento,
                total,
                endereco_logradouro,
                endereco_numero,
                endereco_complemento,
                endereco_bairro,
                endereco_cidade,
                endereco_referencia
            )
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
            """,
            (
                1,
                dados.cliente_id,
                "Aguardando Confirmação",
                dados.tipo_entrega,
                dados.forma_pagamento,
                total,
                endereco["logradouro"] if endereco else None,
                endereco["numero"] if endereco else None,
                endereco["complemento"] if endereco else None,
                endereco["bairro"] if endereco else None,
                endereco["cidade"] if endereco else None,
                endereco["referencia"] if endereco else None,
            ),
        )
        pedido_id = cursor.lastrowid

        for item in itens:
            cursor.execute(
                """
                INSERT INTO item_pedido (
                    pedido_id,
                    produto_id,
                    quantidade,
                    preco_unitario,
                    observacao,
                    participante_apelido
                )
                VALUES (%s, %s, %s, %s, %s, %s)
                """,
                (
                    pedido_id,
                    item["produto_id"],
                    item["quantidade"],
                    item["preco_unitario"],
                    item["observacao"],
                    item["participante_apelido"],
                ),
            )

        cursor.execute(
            """
            UPDATE carrinho_colaborativo
            SET
                status = 'Finalizado',
                pedido_id = %s,
                atualizado_em = CURRENT_TIMESTAMP
            WHERE id = %s
            """,
            (
                pedido_id,
                carrinho["id"],
            ),
        )
        conexao.commit()

        await gerenciador_pedidos.transmitir(
            {
                "tipo": "novo_pedido",
                "pedido_id": pedido_id,
            }
        )

        await gerenciador_pedidos.transmitir(
            {
                "tipo": "carrinho_colaborativo_atualizado",
                "carrinho_id": carrinho["id"],
                "acao": "finalizado",
                "status": "Finalizado",
                "pedido_id": pedido_id,
            }
        )

        return {
            "id": pedido_id,
            "status": "Aguardando Confirmação",
            "tipo_entrega": dados.tipo_entrega,
            "forma_pagamento": dados.forma_pagamento,
            "total": float(total),
            "motivo_status": None,
        }

    except Exception:
        conexao.rollback()
        raise

    finally:
        cursor.close()
        conexao.close()


@app.get("/api/produtos")
def listar_produtos():
    conexao = conectar_banco()
    cursor = conexao.cursor(dictionary=True)

    cursor.execute("""
        SELECT
            id,
            nome,
            descricao,
            imagem_url,
            grupo_id,
            (SELECT nome FROM grupo_produto WHERE id = produto.grupo_id) AS grupo_nome,
            CAST(preco AS DOUBLE) AS preco
        FROM produto
        WHERE ativo = TRUE AND estabelecimento_id = 1
        ORDER BY nome
        """)

    produtos = cursor.fetchall()

    cursor.close()
    conexao.close()

    return produtos


@app.get("/api/estabelecimento/produtos")
def listar_produtos_estabelecimento():
    conexao = conectar_banco()
    cursor = conexao.cursor(dictionary=True)

    cursor.execute("""
        SELECT
            id,
            nome,
            descricao,
            imagem_url,
            grupo_id,
            (SELECT nome FROM grupo_produto WHERE id = produto.grupo_id) AS grupo_nome,
            CAST(preco AS DOUBLE) AS preco,
            ativo
        FROM produto
        WHERE estabelecimento_id = 1
        ORDER BY nome
        """)

    produtos = cursor.fetchall()

    cursor.close()
    conexao.close()

    return produtos


@app.post("/api/produtos/upload-imagem", status_code=201)
async def upload_imagem_produto(imagem: UploadFile = File(...)):
    tipos_permitidos = {
        "image/jpeg": ".jpg",
        "image/png": ".png",
        "image/webp": ".webp",
    }

    extensao = tipos_permitidos.get(imagem.content_type)

    if not extensao:
        raise HTTPException(
            status_code=400,
            detail="Formato de imagem não permitido",
        )

    nome_arquivo = f"{uuid4().hex}{extensao}"
    caminho_arquivo = UPLOAD_DIR / nome_arquivo

    try:
        dados = await imagem.read(8 * 1024 * 1024 + 1)
        if len(dados) > 8 * 1024 * 1024:
            raise HTTPException(status_code=400, detail="Imagem deve ter até 8 MB")
        if not dados:
            raise HTTPException(status_code=400, detail="Imagem vazia")
        caminho_arquivo.write_bytes(dados)
    finally:
        await imagem.close()

    return {"imagem_url": f"/uploads/produtos/{nome_arquivo}"}


@app.post("/api/produtos", status_code=201)
def cadastrar_produto(produto: ProdutoNovo):
    if not produto.imagem_url or not produto.imagem_url.strip():
        raise HTTPException(
            status_code=400, detail="Adicione uma foto ao produto antes de salvar."
        )
    conexao = conectar_banco()
    cursor = conexao.cursor()

    cursor.execute(
        """
    INSERT INTO produto (
        estabelecimento_id,
        nome,
        descricao,
        preco,
        imagem_url, grupo_id
    )
    VALUES (%s, %s, %s, %s, %s, %s)
    """,
        (
            1,
            produto.nome,
            produto.descricao,
            produto.preco,
            produto.imagem_url,
            produto.grupo_id,
        ),
    )

    conexao.commit()

    produto_id = cursor.lastrowid

    cursor.close()
    conexao.close()

    return {
        "id": produto_id,
        "nome": produto.nome,
        "descricao": produto.descricao,
        "preco": produto.preco,
    }


@app.post("/api/pedidos", status_code=201)
async def criar_pedido(pedido: PedidoNovo):
    conexao = conectar_banco()
    cursor = conexao.cursor(dictionary=True)

    try:
        itens_processados = []
        total = 0

        endereco = None

        if pedido.tipo_entrega == "Entrega":
            if pedido.endereco_id is None:
                raise HTTPException(
                    status_code=400,
                    detail="Selecione um endereço de entrega",
                )

            cursor.execute(
                """
                SELECT
                    id,
                    logradouro,
                    numero,
                    complemento,
                    bairro,
                    cidade,
                    referencia
                FROM endereco_cliente
                WHERE id = %s
                  AND cliente_id = %s
                """,
                (
                    pedido.endereco_id,
                    pedido.cliente_id,
                ),
            )

            endereco = cursor.fetchone()

            if endereco is None:
                raise HTTPException(
                    status_code=404,
                    detail="Endereço não encontrado para este cliente",
                )

        for item in pedido.itens:
            cursor.execute(
                """
                SELECT id, preco
                FROM produto
                WHERE id = %s AND ativo = TRUE
                """,
                (item.produto_id,),
            )

            produto = cursor.fetchone()

            if produto is None:
                raise HTTPException(
                    status_code=404,
                    detail="Produto não encontrado",
                )

            subtotal = produto["preco"] * item.quantidade
            total += subtotal

            itens_processados.append(
                {
                    "produto_id": produto["id"],
                    "quantidade": item.quantidade,
                    "preco_unitario": produto["preco"],
                    "observacao": item.observacao,
                }
            )

        cursor.execute(
            """
            INSERT INTO pedido (
                estabelecimento_id,
                cliente_id,
                status,
                tipo_entrega,
                forma_pagamento,
                total,
                endereco_logradouro,
                endereco_numero,
                endereco_complemento,
                endereco_bairro,
                endereco_cidade,
                endereco_referencia
            )
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
            """,
            (
                1,
                pedido.cliente_id,
                "Aguardando Confirmação",
                pedido.tipo_entrega,
                pedido.forma_pagamento,
                total,
                endereco["logradouro"] if endereco else None,
                endereco["numero"] if endereco else None,
                endereco["complemento"] if endereco else None,
                endereco["bairro"] if endereco else None,
                endereco["cidade"] if endereco else None,
                endereco["referencia"] if endereco else None,
            ),
        )

        pedido_id = cursor.lastrowid

        for item in itens_processados:
            cursor.execute(
                """
                INSERT INTO item_pedido (
                    pedido_id,
                    produto_id,
                    quantidade,
                    preco_unitario,
                    observacao
                )
                VALUES (%s, %s, %s, %s, %s)
                """,
                (
                    pedido_id,
                    item["produto_id"],
                    item["quantidade"],
                    item["preco_unitario"],
                    item["observacao"],
                ),
            )

        conexao.commit()

        await gerenciador_pedidos.transmitir(
            {
                "tipo": "novo_pedido",
                "pedido_id": pedido_id,
            }
        )

        return {
            "id": pedido_id,
            "status": "Aguardando Confirmação",
            "tipo_entrega": pedido.tipo_entrega,
            "forma_pagamento": pedido.forma_pagamento,
            "total": float(total),
            "motivo_status": None,
        }

    except Exception:
        conexao.rollback()
        raise

    finally:
        cursor.close()
        conexao.close()


@app.get("/api/pedidos")
def listar_pedidos():
    conexao = conectar_banco()
    cursor = conexao.cursor(dictionary=True)

    cursor.execute("""
        SELECT
            pedido.id,
            cliente.nome AS cliente,
            pedido.status,
            pedido.tipo_entrega,
            pedido.forma_pagamento,
            pedido.motivo_status,
            CAST(pedido.total AS DOUBLE) AS total,
            EXISTS(
                SELECT 1
                FROM item_pedido AS item_colaborativo
                WHERE item_colaborativo.pedido_id = pedido.id
                  AND item_colaborativo.participante_apelido IS NOT NULL
            ) AS colaborativo,
            pedido.criado_em,
            COALESCE(
                (
                    SELECT MAX(historico.alterado_em)
                    FROM historico_status_pedido AS historico
                    WHERE historico.pedido_id = pedido.id
                ),
                pedido.criado_em
            ) AS atualizado_em,
            (
                SELECT MAX(finalizacao.alterado_em)
                FROM historico_status_pedido AS finalizacao
                WHERE finalizacao.pedido_id = pedido.id
                  AND finalizacao.status IN (
                      'Concluído',
                      'Recusado',
                      'Cancelado'
                  )
            ) AS finalizado_em,
            pedido.endereco_logradouro,
            pedido.endereco_numero,
            pedido.endereco_complemento,
            pedido.endereco_bairro,
            pedido.endereco_cidade,
            pedido.endereco_referencia
        FROM pedido
        INNER JOIN cliente
            ON pedido.cliente_id = cliente.id
        ORDER BY pedido.id DESC
        """)

    pedidos = cursor.fetchall()

    for pedido in pedidos:
        if "colaborativo" in pedido:
            pedido["colaborativo"] = bool(pedido["colaborativo"])

    cursor.close()
    conexao.close()

    return pedidos


@app.patch("/api/pedidos/{pedido_id}/status")
async def atualizar_status_pedido(
    pedido_id: int,
    dados: AtualizacaoStatusPedido,
):
    conexao = conectar_banco()
    cursor = conexao.cursor(dictionary=True)

    try:
        cursor.execute(
            """
            SELECT
                id,
                cliente_id,
                status,
                tipo_entrega
            FROM pedido
            WHERE id = %s
            """,
            (pedido_id,),
        )

        pedido = cursor.fetchone()

        if pedido is None:
            raise HTTPException(
                status_code=404,
                detail="Pedido não encontrado",
            )

        status_atual = pedido["status"]
        novo_status = dados.status

        if status_atual == novo_status:
            return {
                "id": pedido_id,
                "status": status_atual,
            }

        tipo_entrega = pedido["tipo_entrega"]

        transicoes = {
            "Aguardando Confirmação": [
                "Confirmado",
                "Recusado",
            ],
            "Confirmado": [
                "Em Preparação",
                "Cancelado",
            ],
            "Em Preparação": [
                "Pronto",
                "Cancelado",
            ],
            "Pronto": (
                [
                    "Saiu para Entrega",
                    "Cancelado",
                ]
                if tipo_entrega == "Entrega"
                else [
                    "Concluído",
                    "Cancelado",
                ]
            ),
            "Saiu para Entrega": [
                "Concluído",
                "Cancelado",
            ],
            "Concluído": [],
            "Recusado": [],
            "Cancelado": [],
        }

        permitidos = transicoes.get(
            status_atual,
            [],
        )

        if novo_status not in permitidos:
            raise HTTPException(
                status_code=400,
                detail=(
                    f"Não é possível alterar de "
                    f"'{status_atual}' para '{novo_status}'"
                ),
            )

        motivo = dados.motivo.strip() if dados.motivo else None

        if novo_status in [
            "Recusado",
            "Cancelado",
        ]:
            if not motivo or len(motivo) < 5:
                raise HTTPException(
                    status_code=400,
                    detail=("Informe um motivo com pelo menos " "5 caracteres."),
                )

        cursor.execute(
            """
            UPDATE pedido
            SET
                status = %s,
                motivo_status = %s
            WHERE id = %s
            """,
            (
                novo_status,
                motivo,
                pedido_id,
            ),
        )

        cursor.execute(
            """
            INSERT INTO historico_status_pedido (
                pedido_id,
                status,
                motivo
            )
            VALUES (%s, %s, %s)
            """,
            (
                pedido_id,
                novo_status,
                motivo,
            ),
        )

        conexao.commit()

        await gerenciador_pedidos.transmitir(
            {
                "tipo": "status_pedido_atualizado",
                "pedido_id": pedido_id,
                "status": novo_status,
                "motivo": motivo,
                "origem": "estabelecimento",
            }
        )

        await asyncio.to_thread(
            enviar_push_cliente,
            pedido["cliente_id"],
            pedido_id,
            novo_status,
            tipo_entrega,
            motivo,
        )

        return {
            "id": pedido_id,
            "status": novo_status,
            "motivo": motivo,
        }

    except Exception:
        conexao.rollback()
        raise

    finally:
        cursor.close()
        conexao.close()


@app.patch("/api/pedidos/{pedido_id}/cancelamento-cliente")
async def cancelar_pedido_cliente(
    pedido_id: int,
    dados: CancelamentoPedidoCliente,
):
    conexao = conectar_banco()
    cursor = conexao.cursor(dictionary=True)

    try:
        cursor.execute(
            """
            SELECT
                id,
                cliente_id,
                status
            FROM pedido
            WHERE id = %s
            """,
            (pedido_id,),
        )

        pedido = cursor.fetchone()

        if pedido is None:
            raise HTTPException(
                status_code=404,
                detail="Pedido não encontrado",
            )

        if pedido["cliente_id"] != dados.cliente_id:
            raise HTTPException(
                status_code=403,
                detail="Este pedido não pertence ao cliente informado.",
            )

        status_permitidos = [
            "Aguardando Confirmação",
            "Confirmado",
            "Em Preparação",
        ]

        if pedido["status"] not in status_permitidos:
            raise HTTPException(
                status_code=400,
                detail=(
                    "O pedido não pode mais ser cancelado. "
                    "O preparo já atingiu uma etapa avançada."
                ),
            )

        motivo = dados.motivo.strip()

        cursor.execute(
            """
            UPDATE pedido
            SET
                status = 'Cancelado',
                motivo_status = %s
            WHERE id = %s
            """,
            (
                motivo,
                pedido_id,
            ),
        )

        cursor.execute(
            """
            INSERT INTO historico_status_pedido (
                pedido_id,
                status,
                motivo
            )
            VALUES (%s, 'Cancelado', %s)
            """,
            (
                pedido_id,
                motivo,
            ),
        )

        conexao.commit()

        await gerenciador_pedidos.transmitir(
            {
                "tipo": "status_pedido_atualizado",
                "pedido_id": pedido_id,
                "status": "Cancelado",
                "motivo": motivo,
                "origem": "cliente",
            }
        )

        return {
            "id": pedido_id,
            "status": "Cancelado",
            "motivo": motivo,
        }

    except Exception:
        conexao.rollback()
        raise

    finally:
        cursor.close()
        conexao.close()


@app.get("/api/pedidos/{pedido_id}/itens")
def listar_itens_pedido(pedido_id: int):
    conexao = conectar_banco()
    cursor = conexao.cursor(dictionary=True)

    cursor.execute(
        """
        SELECT id
        FROM pedido
        WHERE id = %s
        """,
        (pedido_id,),
    )

    pedido = cursor.fetchone()

    if pedido is None:
        cursor.close()
        conexao.close()

        raise HTTPException(
            status_code=404,
            detail="Pedido não encontrado",
        )

    cursor.execute(
        """
        SELECT
            item_pedido.id,
            item_pedido.produto_id,
            produto.nome,
            item_pedido.quantidade,
            item_pedido.observacao,
            item_pedido.participante_apelido,
            CAST(item_pedido.preco_unitario AS DOUBLE) AS preco_unitario,
            CAST(
                item_pedido.quantidade * item_pedido.preco_unitario
                AS DOUBLE
            ) AS subtotal
        FROM item_pedido
        INNER JOIN produto
            ON item_pedido.produto_id = produto.id
        WHERE item_pedido.pedido_id = %s
        ORDER BY item_pedido.id
        """,
        (pedido_id,),
    )

    itens = cursor.fetchall()

    cursor.close()
    conexao.close()

    return itens


@app.put("/api/produtos/{produto_id}")
def editar_produto(produto_id: int, produto: ProdutoEdicao):
    if not produto.imagem_url or not produto.imagem_url.strip():
        raise HTTPException(
            status_code=400, detail="Adicione uma foto ao produto antes de salvar."
        )
    conexao = conectar_banco()
    cursor = conexao.cursor()

    cursor.execute(
        """
        UPDATE produto
        SET nome = %s,
            descricao = %s,
            preco = %s,
            imagem_url = %s,
            grupo_id = %s
        WHERE id = %s AND estabelecimento_id = 1
        """,
        (
            produto.nome,
            produto.descricao,
            produto.preco,
            produto.imagem_url,
            produto.grupo_id,
            produto_id,
        ),
    )

    if cursor.rowcount == 0:
        cursor.execute(
            "SELECT id FROM produto WHERE id=%s AND estabelecimento_id=1", (produto_id,)
        )
        if cursor.fetchone() is None:
            cursor.close()
            conexao.close()
            raise HTTPException(status_code=404, detail="Produto não encontrado")

    conexao.commit()

    cursor.close()
    conexao.close()

    return {
        "id": produto_id,
        "nome": produto.nome,
        "descricao": produto.descricao,
        "preco": produto.preco,
    }


@app.patch("/api/produtos/{produto_id}/status")
def alterar_status_produto(
    produto_id: int,
    dados: ProdutoStatus,
):
    conexao = conectar_banco()
    cursor = conexao.cursor()

    cursor.execute(
        """
        UPDATE produto
        SET ativo = %s
        WHERE id = %s
        """,
        (
            dados.ativo,
            produto_id,
        ),
    )

    if cursor.rowcount == 0:
        cursor.close()
        conexao.close()

        raise HTTPException(
            status_code=404,
            detail="Produto não encontrado",
        )

    conexao.commit()

    cursor.close()
    conexao.close()

    return {
        "id": produto_id,
        "ativo": dados.ativo,
    }


@app.get("/api/clientes/telefone/{telefone}")
def buscar_cliente_por_telefone(telefone: str):
    telefone_normalizado = normalizar_telefone(telefone)

    conexao = conectar_banco()
    cursor = conexao.cursor(dictionary=True)

    cursor.execute(
        """
        SELECT
            id,
            telefone,
            nome
        FROM cliente
        WHERE telefone = %s
        """,
        (telefone_normalizado,),
    )

    cliente = cursor.fetchone()

    cursor.close()
    conexao.close()

    if cliente is None:
        raise HTTPException(
            status_code=404,
            detail="Cliente não encontrado",
        )

    return cliente


@app.post("/api/clientes", status_code=201)
def cadastrar_cliente(cliente: ClienteNovo):
    telefone_normalizado = normalizar_telefone(cliente.telefone)
    nome = cliente.nome.strip()

    conexao = conectar_banco()
    cursor = conexao.cursor(dictionary=True)

    try:
        cursor.execute(
            """
            SELECT id
            FROM cliente
            WHERE telefone = %s
            """,
            (telefone_normalizado,),
        )

        cliente_existente = cursor.fetchone()

        if cliente_existente:
            raise HTTPException(
                status_code=409,
                detail="Telefone já cadastrado",
            )

        cursor.execute(
            """
            INSERT INTO cliente (
                telefone,
                nome
            )
            VALUES (%s, %s)
            """,
            (
                telefone_normalizado,
                nome,
            ),
        )

        conexao.commit()

        cliente_id = cursor.lastrowid

        return {
            "id": cliente_id,
            "telefone": telefone_normalizado,
            "nome": nome,
        }

    except Exception:
        conexao.rollback()
        raise

    finally:
        cursor.close()
        conexao.close()


@app.patch("/api/clientes/{cliente_id}")
def editar_cliente(cliente_id: int, cliente: ClienteEdicao):
    nome = cliente.nome.strip()

    conexao = conectar_banco()
    cursor = conexao.cursor(dictionary=True)

    try:
        cursor.execute(
            """
            SELECT id
            FROM cliente
            WHERE id = %s
            """,
            (cliente_id,),
        )

        cliente_existente = cursor.fetchone()

        if cliente_existente is None:
            raise HTTPException(
                status_code=404,
                detail="Cliente não encontrado",
            )

        cursor.execute(
            """
            UPDATE cliente
            SET nome = %s
            WHERE id = %s
            """,
            (
                nome,
                cliente_id,
            ),
        )

        conexao.commit()

        return {
            "id": cliente_id,
            "nome": nome,
        }

    except Exception:
        conexao.rollback()
        raise

    finally:
        cursor.close()
        conexao.close()


@app.post("/api/enderecos", status_code=201)
def cadastrar_endereco(endereco: EnderecoNovo):
    conexao = conectar_banco()
    cursor = conexao.cursor()

    cursor.execute(
        """
        INSERT INTO endereco_cliente (
            cliente_id,
            logradouro,
            numero,
            complemento,
            bairro,
            cidade,
            referencia
        )
        VALUES (%s, %s, %s, %s, %s, %s, %s)
        """,
        (
            endereco.cliente_id,
            endereco.logradouro,
            endereco.numero,
            endereco.complemento,
            endereco.bairro,
            endereco.cidade,
            endereco.referencia,
        ),
    )

    conexao.commit()

    endereco_id = cursor.lastrowid

    cursor.close()
    conexao.close()

    return {
        "id": endereco_id,
        "cliente_id": endereco.cliente_id,
        "logradouro": endereco.logradouro,
        "numero": endereco.numero,
        "complemento": endereco.complemento,
        "bairro": endereco.bairro,
        "cidade": endereco.cidade,
        "referencia": endereco.referencia,
    }


@app.get("/api/clientes/{cliente_id}/enderecos")
def listar_enderecos_cliente(cliente_id: int):
    conexao = conectar_banco()
    cursor = conexao.cursor(dictionary=True)

    cursor.execute(
        """
        SELECT
            id,
            cliente_id,
            logradouro,
            numero,
            complemento,
            bairro,
            cidade,
            referencia
        FROM endereco_cliente
        WHERE cliente_id = %s
        ORDER BY id DESC
        """,
        (cliente_id,),
    )

    enderecos = cursor.fetchall()

    cursor.close()
    conexao.close()

    return enderecos


@app.get("/api/clientes/{cliente_id}/pedidos/{pedido_id}/acompanhamento")
def acompanhar_pedido_cliente(
    cliente_id: int,
    pedido_id: int,
):
    conexao = conectar_banco()
    cursor = conexao.cursor(dictionary=True)

    cursor.execute(
        """
        SELECT
            id,
            status,
            tipo_entrega,
            forma_pagamento,
            motivo_status,
            CAST(total AS DOUBLE) AS total
        FROM pedido
        WHERE id = %s
          AND cliente_id = %s
        """,
        (
            pedido_id,
            cliente_id,
        ),
    )

    pedido = cursor.fetchone()

    cursor.close()
    conexao.close()

    if pedido is None:
        raise HTTPException(
            status_code=404,
            detail="Pedido não encontrado para este cliente.",
        )

    return pedido


@app.post("/api/estabelecimento/cadastro", status_code=201)
def cadastrar_usuario_estabelecimento(
    usuario: UsuarioEstabelecimentoCadastro,
):
    email = normalizar_email(usuario.email)

    conexao = conectar_banco()
    cursor = conexao.cursor(dictionary=True)

    try:
        cursor.execute(
            """
            SELECT id
            FROM usuario_estabelecimento
            WHERE email = %s
            """,
            (email,),
        )

        if cursor.fetchone():
            raise HTTPException(
                status_code=409,
                detail="E-mail já cadastrado",
            )

        salt, senha_hash = gerar_hash_senha(usuario.senha)

        cursor.execute(
            """
            INSERT INTO usuario_estabelecimento (
                estabelecimento_id,
                nome,
                email,
                senha_hash,
                senha_salt
            )
            VALUES (%s, %s, %s, %s, %s)
            """,
            (
                1,
                usuario.nome.strip(),
                email,
                senha_hash,
                salt,
            ),
        )

        conexao.commit()

        return {
            "id": cursor.lastrowid,
            "estabelecimento_id": 1,
            "nome": usuario.nome.strip(),
            "email": email,
        }

    except Exception:
        conexao.rollback()
        raise

    finally:
        cursor.close()
        conexao.close()


@app.post("/api/estabelecimento/login")
def login_estabelecimento(
    dados: UsuarioEstabelecimentoLogin,
):
    email = normalizar_email(dados.email)

    conexao = conectar_banco()
    cursor = conexao.cursor(dictionary=True)

    cursor.execute(
        """
        SELECT
            id,
            estabelecimento_id,
            nome,
            email,
            senha_hash,
            senha_salt
        FROM usuario_estabelecimento
        WHERE email = %s
        """,
        (email,),
    )

    usuario = cursor.fetchone()

    cursor.close()
    conexao.close()

    if usuario is None:
        raise HTTPException(
            status_code=401,
            detail="E-mail ou senha incorretos",
        )

    _, senha_hash = gerar_hash_senha(
        dados.senha,
        usuario["senha_salt"],
    )

    if not hmac.compare_digest(
        senha_hash,
        usuario["senha_hash"],
    ):
        raise HTTPException(
            status_code=401,
            detail="E-mail ou senha incorretos",
        )

    return {
        "id": usuario["id"],
        "estabelecimento_id": usuario["estabelecimento_id"],
        "nome": usuario["nome"],
        "email": usuario["email"],
    }


@app.get("/api/estabelecimento/resumo")
def resumo_estabelecimento():
    conexao = conectar_banco()
    cursor = conexao.cursor(dictionary=True)

    cursor.execute("""
        SELECT
            (
                SELECT COUNT(*)
                FROM pedido
                WHERE estabelecimento_id = 1
                  AND status = 'Aguardando Confirmação'
            ) AS aguardando_confirmacao,

            (
                SELECT COUNT(*)
                FROM pedido
                WHERE estabelecimento_id = 1
                  AND status IN (
                      'Confirmado',
                      'Em Preparação',
                      'Pronto',
                      'Saiu para Entrega'
                  )
            ) AS pedidos_em_andamento,

            (
                SELECT COUNT(*)
                FROM produto
                WHERE estabelecimento_id = 1
                  AND ativo = TRUE
            ) AS produtos_ativos,

            (
                SELECT COUNT(DISTINCT cliente_id)
                FROM pedido
                WHERE estabelecimento_id = 1
            ) AS clientes
        """)

    resumo = cursor.fetchone()

    cursor.close()
    conexao.close()

    return resumo


@app.get("/api/estabelecimento/clientes")
def listar_clientes_estabelecimento():
    conexao = conectar_banco()
    cursor = conexao.cursor(dictionary=True)

    cursor.execute("""
        SELECT
            cliente.id,
            cliente.nome,
            cliente.telefone,
            COUNT(pedido.id) AS quantidade_total_pedidos,
            SUM(
                CASE
                    WHEN pedido.status IN (
                        'Concluído',
                        'Cancelado',
                        'Recusado'
                    )
                    THEN 1
                    ELSE 0
                END
            ) AS quantidade_historico,
            MAX(pedido.criado_em) AS ultimo_pedido
        FROM cliente
        INNER JOIN pedido
            ON pedido.cliente_id = cliente.id
        WHERE pedido.estabelecimento_id = 1
        GROUP BY
            cliente.id,
            cliente.nome,
            cliente.telefone
        ORDER BY ultimo_pedido DESC
        """)

    clientes = cursor.fetchall()

    cursor.close()
    conexao.close()

    return clientes


@app.get("/api/estabelecimento/clientes/{cliente_id}/pedidos")
def listar_pedidos_cliente(cliente_id: int):
    conexao = conectar_banco()
    cursor = conexao.cursor(dictionary=True)

    cursor.execute(
        """
        SELECT
            pedido.id,
            pedido.status,
            pedido.tipo_entrega,
            pedido.forma_pagamento,
            pedido.motivo_status,
            CAST(pedido.total AS DOUBLE) AS total,
            pedido.criado_em,
            (
                SELECT MAX(historico.alterado_em)
                FROM historico_status_pedido AS historico
                WHERE historico.pedido_id = pedido.id
                  AND historico.status IN (
                      'Concluído',
                      'Cancelado',
                      'Recusado'
                  )
            ) AS finalizado_em
        FROM pedido
        WHERE pedido.cliente_id = %s
          AND pedido.estabelecimento_id = 1
          AND pedido.status IN (
              'Concluído',
              'Cancelado',
              'Recusado'
          )
        ORDER BY pedido.id DESC
        """,
        (cliente_id,),
    )

    pedidos = cursor.fetchall()

    cursor.close()
    conexao.close()

    return pedidos


# Configuração do catálogo do estabelecimento piloto.
class IdentidadeEstabelecimento(BaseModel):
    nome: str = Field(min_length=1, max_length=150)
    localizacao: str = Field(default="", max_length=150)
    telefone: str = Field(default="", max_length=20)
    cnpj: str = Field(default="", max_length=30)
    logo_url: str | None = Field(default=None, max_length=500)
    capa_url: str | None = Field(default=None, max_length=500)


class GrupoNovo(BaseModel):
    nome: str = Field(min_length=1, max_length=80)


class AdicionalNovo(BaseModel):
    nome: str = Field(min_length=1, max_length=100)
    grupo_id: int | None = None


@app.get("/api/catalogo/configuracao")
def obter_configuracao_catalogo():
    conexao = conectar_banco()
    cursor = conexao.cursor(dictionary=True)
    try:
        cursor.execute(
            "SELECT nome, localizacao, telefone, cnpj, logo_url, capa_url FROM estabelecimento WHERE id=1"
        )
        identidade = cursor.fetchone()
        cursor.execute(
            "SELECT id,nome FROM grupo_produto WHERE estabelecimento_id=1 ORDER BY nome"
        )
        grupos = cursor.fetchall()
        cursor.execute(
            "SELECT id,nome,grupo_id,ativo FROM adicional_produto WHERE estabelecimento_id=1 ORDER BY nome"
        )
        adicionais = cursor.fetchall()
        return {"identidade": identidade, "grupos": grupos, "adicionais": adicionais}
    finally:
        cursor.close()
        conexao.close()


@app.put("/api/estabelecimento/identidade")
def salvar_identidade(dados: IdentidadeEstabelecimento):
    for url in (dados.logo_url, dados.capa_url):
        if url and not re.fullmatch(
            r"/uploads/produtos/[a-f0-9]{32}\.(jpg|png|webp)", url
        ):
            raise HTTPException(status_code=400, detail="Imagem inválida")
    conexao = conectar_banco()
    cursor = conexao.cursor()
    try:
        cursor.execute(
            "UPDATE estabelecimento SET nome=%s,localizacao=%s,telefone=%s,cnpj=%s,logo_url=%s,capa_url=%s WHERE id=1",
            (
                dados.nome.strip(),
                dados.localizacao.strip(),
                dados.telefone,
                dados.cnpj,
                dados.logo_url,
                dados.capa_url,
            ),
        )
        conexao.commit()
        return {"ok": True}
    finally:
        cursor.close()
        conexao.close()


@app.post("/api/estabelecimento/grupos", status_code=201)
def cadastrar_grupo(dados: GrupoNovo):
    nome = dados.nome.strip()
    if not nome:
        raise HTTPException(status_code=400, detail="Informe o nome do grupo")
    conexao = conectar_banco()
    cursor = conexao.cursor()
    try:
        cursor.execute(
            "SELECT id FROM grupo_produto WHERE estabelecimento_id=1 AND nome=%s",
            (nome,),
        )
        if cursor.fetchone():
            raise HTTPException(status_code=409, detail="Grupo já cadastrado")
        cursor.execute(
            "INSERT INTO grupo_produto (estabelecimento_id,nome) VALUES (1,%s)", (nome,)
        )
        conexao.commit()
        return {"id": cursor.lastrowid, "nome": nome}
    finally:
        cursor.close()
        conexao.close()


@app.post("/api/estabelecimento/adicionais", status_code=201)
def cadastrar_adicional(dados: AdicionalNovo):
    nome = dados.nome.strip()
    if not nome:
        raise HTTPException(status_code=400, detail="Informe o nome do adicional")
    conexao = conectar_banco()
    cursor = conexao.cursor()
    try:
        if dados.grupo_id is not None:
            cursor.execute(
                "SELECT id FROM grupo_produto WHERE id=%s AND estabelecimento_id=1",
                (dados.grupo_id,),
            )
            if not cursor.fetchone():
                raise HTTPException(status_code=400, detail="Grupo inválido")
        cursor.execute(
            "SELECT id FROM adicional_produto WHERE estabelecimento_id=1 AND nome=%s AND grupo_id <=> %s",
            (nome, dados.grupo_id),
        )
        if cursor.fetchone():
            raise HTTPException(
                status_code=409, detail="Adicional já cadastrado neste grupo"
            )
        cursor.execute(
            "INSERT INTO adicional_produto (estabelecimento_id,nome,grupo_id) VALUES (1,%s,%s)",
            (nome, dados.grupo_id),
        )
        conexao.commit()
        return {"id": cursor.lastrowid}
    finally:
        cursor.close()
        conexao.close()


@app.patch("/api/estabelecimento/adicionais/{adicional_id}")
def alterar_adicional(adicional_id: int, dados: ProdutoStatus):
    conexao = conectar_banco()
    cursor = conexao.cursor()
    try:
        cursor.execute(
            "UPDATE adicional_produto SET ativo=%s WHERE id=%s AND estabelecimento_id=1",
            (dados.ativo, adicional_id),
        )
        conexao.commit()
        return {"ok": True}
    finally:
        cursor.close()
        conexao.close()


@app.get("/api/clientes/{cliente_id}/meus-pedidos")
def meus_pedidos_cliente(cliente_id: int, telefone: str):
    # Identificação por telefone, compatível com o fluxo demonstrativo atual.
    # Não equivale a autenticação forte: em produção usar sessão verificada por OTP.
    telefone_normalizado = normalizar_telefone(telefone)
    conexao = conectar_banco()
    cursor = conexao.cursor(dictionary=True)
    try:
        cursor.execute(
            "SELECT id FROM cliente WHERE id = %s AND telefone = %s",
            (cliente_id, telefone_normalizado),
        )
        if cursor.fetchone() is None:
            raise HTTPException(
                status_code=403, detail="Identificação do cliente inválida."
            )
        cursor.execute(
            """
            SELECT id, status, tipo_entrega, forma_pagamento,
                   CAST(total AS DOUBLE) AS total, criado_em
            FROM pedido
            WHERE cliente_id = %s AND estabelecimento_id = 1
            ORDER BY criado_em DESC, id DESC
        """,
            (cliente_id,),
        )
        return cursor.fetchall()
    finally:
        cursor.close()
        conexao.close()
