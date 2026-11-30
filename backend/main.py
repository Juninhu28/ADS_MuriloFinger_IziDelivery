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
import shutil
from fastapi.middleware.cors import CORSMiddleware
from database import conectar_banco
from pydantic import BaseModel, Field
from typing import Literal
import re
import hashlib
import hmac
import secrets

app = FastAPI(title="iziDelivery API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

BASE_DIR = Path(__file__).resolve().parent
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


class ProdutoNovo(BaseModel):
    nome: str = Field(min_length=1, max_length=150)
    descricao: str | None = None
    preco: float = Field(gt=0)
    imagem_url: str | None = None


class ProdutoEdicao(BaseModel):
    nome: str = Field(min_length=1, max_length=150)
    descricao: str | None = None
    preco: float = Field(gt=0)
    imagem_url: str | None = None


class ProdutoStatus(BaseModel):
    ativo: bool


class ItemPedidoNovo(BaseModel):
    produto_id: int
    quantidade: int = Field(gt=0)
    observacao: str | None = None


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


class UsuarioEstabelecimentoCadastro(BaseModel):
    nome: str = Field(min_length=2, max_length=150)
    email: str = Field(min_length=5, max_length=190)
    senha: str = Field(min_length=6, max_length=100)


class UsuarioEstabelecimentoLogin(BaseModel):
    email: str
    senha: str


@app.get("/api/health")
def verificar_api():
    return {"status": "ok"}


@app.websocket("/ws/pedidos")
async def websocket_pedidos(websocket: WebSocket):
    await gerenciador_pedidos.conectar(websocket)

    try:
        while True:
            await websocket.receive_text()

    except WebSocketDisconnect:
        gerenciador_pedidos.desconectar(websocket)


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
            CAST(preco AS DOUBLE) AS preco
        FROM produto
        WHERE ativo = TRUE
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
            CAST(preco AS DOUBLE) AS preco,
            ativo
        FROM produto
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
        with caminho_arquivo.open("wb") as arquivo:
            shutil.copyfileobj(imagem.file, arquivo)
    finally:
        await imagem.close()

    return {"imagem_url": f"/uploads/produtos/{nome_arquivo}"}


@app.post("/api/produtos", status_code=201)
def cadastrar_produto(produto: ProdutoNovo):
    conexao = conectar_banco()
    cursor = conexao.cursor()

    cursor.execute(
        """
    INSERT INTO produto (
        estabelecimento_id,
        nome,
        descricao,
        preco,
        imagem_url
    )
    VALUES (%s, %s, %s, %s, %s)
    """,
        (
            1,
            produto.nome,
            produto.descricao,
            produto.preco,
            produto.imagem_url,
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
    conexao = conectar_banco()
    cursor = conexao.cursor()

    cursor.execute(
        """
        UPDATE produto
        SET nome = %s,
            descricao = %s,
            preco = %s,
            imagem_url = %s
        WHERE id = %s
        """,
        (
            produto.nome,
            produto.descricao,
            produto.preco,
            produto.imagem_url,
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
