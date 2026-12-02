# iziDelivery

**Sistema web de controle de pedidos e entregas para pequenos estabelecimentos do ramo alimentício.**

Projeto acadêmico desenvolvido por **Murilo Finger**, no curso de Análise e Desenvolvimento de Sistemas (ADS) da Universidade de Passo Fundo (UPF), na disciplina de Programação de Aplicações Multiplataforma. Professor: Jaqson Dalbosco. MVP apresentado em 01/12/2026.

## 1. Sobre o projeto

O iziDelivery surgiu da observação da rotina de um pequeno estabelecimento de tele-entregas, no qual os pedidos eram recebidos por WhatsApp e organizados manualmente. O objetivo é centralizar a operação, reduzir retrabalho e facilitar a comunicação entre o cliente e o estabelecimento.

A aplicação conta com dois ambientes integrados: um cardápio digital para o cliente e um painel administrativo para o estabelecimento. O diferencial é o **carrinho colaborativo**, que permite a várias pessoas montarem suas escolhas em uma sessão compartilhada e enviarem um único pedido ao estabelecimento. O estabelecimento piloto é o Xis do Kuca, em Espumoso/RS.

## 2. Funcionalidades

### Cliente

- Cardápio digital responsivo, com busca, categorias, fotos e preços.
- Carrinho individual, quantidade, observações e adicionais gratuitos.
- Identificação por telefone, cadastro do nome e gerenciamento de endereços.
- Checkout com entrega ou retirada e escolha de Pix ou dinheiro (registro da modalidade, sem integração financeira).
- Acompanhamento simultâneo de pedidos ativos e consulta ao histórico.
- Cancelamento condicionado ao status do pedido.
- Atualizações em tempo real e notificações Web Push mediante autorização do navegador.

### Estabelecimento

- Cadastro, login por e-mail e senha e logout.
- Cadastro, edição, busca, disponibilidade e organização de produtos por grupo.
- Upload de imagens e configuração da identidade do cardápio (nome, logotipo, capa, localização e informações de contato).
- Cadastro e controle de adicionais gratuitos.
- Recebimento, confirmação, recusa, gerenciamento de status e cancelamento de pedidos.
- Histórico, filtros de período e busca de pedidos; consulta de clientes e seus pedidos.

### Carrinho colaborativo

1. O responsável cria uma sessão e compartilha o link de convite.
2. Convidados ingressam por apelido, sem cadastro completo.
3. Cada participante inclui e altera seus próprios itens; as alterações são comunicadas em tempo real.
4. Os participantes concluem suas escolhas, e o contador acompanha quantos estão prontos.
5. Com pelo menos dois participantes, todos concluídos e itens no carrinho, somente o criador pode iniciar a finalização. Novos ingressos são bloqueados.
6. O criador revisa a compra, seleciona modalidade, endereço quando necessário e pagamento. A sessão gera um único pedido, com os itens identificados por participante.

## 3. Arquitetura e tecnologias

```mermaid
flowchart LR
    C[WebApp cliente] <-->|HTTP / WebSocket| A[FastAPI / Python]
    E[Painel estabelecimento] <-->|HTTP / WebSocket| A
    A <-->|SQL| B[(MySQL)]
    A --> F[Uploads de imagens]
    A --> P[Serviço Web Push / VAPID]
    P --> S[Service Worker do navegador]
```

| Camada | Tecnologia | Responsabilidade |
| --- | --- | --- |
| Front-end | Next.js, React, TypeScript, Tailwind CSS | Interfaces, estado, carrinho e comunicação com a API |
| Back-end | Python, FastAPI, Pydantic | Endpoints HTTP, validações e regras de negócio |
| Persistência | MySQL, mysql-connector-python | Cadastros, pedidos, itens, históricos e sessões |
| Tempo real | WebSockets | Eventos de alterações nos pedidos e carrinhos |
| Notificações | Web Push, pywebpush, VAPID, Service Worker | Avisos no navegador autorizado |
| Imagens | UploadFile, arquivos estáticos | Arquivos físicos em `backend/uploads/`, referências no banco |
| Desenvolvimento | VS Code, MySQL Workbench, Git/GitHub | Codificação, consultas e versionamento |

A organização é cliente-servidor, com separação lógica entre apresentação, aplicação e acesso aos dados. O arquivo `main.py` concentra os endpoints e regras do MVP; `database.py` centraliza a conexão. Não se trata de uma arquitetura de microsserviços.

## 4. Organização do repositório

```text
ADS_MuriloFinger_IziDelivery/
├── backend/
│   ├── main.py                  # API, regras de negócio e WebSockets
│   ├── database.py              # Conexão com o MySQL
│   ├── requirements.txt         # Dependências Python
│   └── uploads/                 # Arquivos gerados no ambiente local
├── frontend/
│   ├── public/
│   │   └── sw.js                # Service Worker (Web Push)
│   ├── src/app/
│   │   ├── page.tsx             # Cardápio, checkout, colaboração e acompanhamento
│   │   ├── catalogo.ts           # Configuração e tipos do catálogo
│   │   └── estabelecimento/     # Páginas administrativas
│   └── package.json             # Dependências e scripts Next.js
├── schema.sql                   # Base limpa de avaliação (incluída na entrega final)
└── README.md
```

O DVP final complementa a documentação, com requisitos, histórias de usuário, arquitetura e os diagramas originais acompanhados das notas de evolução.

## 5. Pré-requisitos

- Git e acesso ao repositório.
- Python compatível com as dependências de `backend/requirements.txt` e `pip`.
- Node.js e npm compatíveis com a versão do Next.js declarada no `frontend/package.json`.
- MySQL 8.x em execução; MySQL Workbench é opcional, mas facilita importar a estrutura e consultar os registros.
- Navegador moderno. Para Web Push, é necessário contexto seguro (HTTPS ou localhost, conforme suporte do navegador) e autorização de notificações.

## 6. Como executar localmente

### 6.1. Obter o projeto

```bash
git clone https://github.com/Juninhu28/ADS_MuriloFinger_IziDelivery.git
cd ADS_MuriloFinger_IziDelivery
```

### 6.2. Preparar o banco de dados

Em uma instalação nova, execute `schema.sql` (na raiz do repositório) pelo MySQL Workbench ou pelo cliente MySQL:

```bash
mysql -u SEU_USUARIO -p < schema.sql
```

O script cria a base `izidelivery`, as tabelas do MVP e um estabelecimento de demonstração com ID 1, além de três grupos iniciais. Não importa clientes, pedidos, fotos, contas administrativas ou chaves reais. Não execute esse script sobre uma base já existente com as tabelas do projeto; nesse caso, preserve o banco e use a estrutura previamente migrada. Faça backup antes de qualquer mudança.

### 6.3. Configurar o back-end

No terminal, a partir da raiz do projeto:

```bash
cd backend
python -m venv .venv
```

Ative o ambiente virtual. No Windows PowerShell:

```powershell
.\.venv\Scripts\Activate.ps1
```

No Git Bash (Windows):

```bash
source .venv/Scripts/activate
```

No Linux/macOS:

```bash
source .venv/bin/activate
```

Instale as dependências:

```bash
python -m pip install -r requirements.txt
```

Crie um arquivo **`backend/.env`** com as configurações locais (substitua os valores de exemplo):

```dotenv
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=seu_usuario
DB_PASSWORD=sua_senha_local
DB_NAME=izidelivery
```

Inicie o servidor dentro de `backend/`, com o ambiente virtual ativo:

```bash
fastapi run main.py --host 127.0.0.1 --port 8000
```

Alternativa equivalente para execução local:

```bash
python -m uvicorn main:app --host 127.0.0.1 --port 8000
```

- API: http://127.0.0.1:8000
- Swagger (endpoints, parâmetros e testes): http://127.0.0.1:8000/docs
- Produtos: http://127.0.0.1:8000/api/produtos

Mantenha o terminal aberto. Uma lista vazia de produtos em uma base recém-criada é esperada.

### 6.4. Configurar o front-end

Abra outro terminal na raiz do projeto:

```bash
cd frontend
npm install
```

Crie `frontend/.env.local`:

```dotenv
NEXT_PUBLIC_API_URL=http://127.0.0.1:8000
NEXT_PUBLIC_WS_URL=ws://127.0.0.1:8000
```

Para desenvolvimento:

```bash
npm run dev
```

Ou para executar a versão compilada, como na demonstração:

```bash
npm run build
npm start
```

Mantenha o servidor ativo. Os valores `NEXT_PUBLIC_*` são incorporados à compilação; se forem alterados, refaça o build quando estiver usando `npm start`.

### 6.5. Acessar a aplicação

| Ambiente | Endereço local |
| --- | --- |
| Cardápio do cliente | http://localhost:3000/ |
| Cadastro administrativo | http://localhost:3000/estabelecimento/cadastro |
| Login administrativo | http://localhost:3000/estabelecimento/login |
| Pedidos | http://localhost:3000/estabelecimento/pedidos |
| Produtos | http://localhost:3000/estabelecimento/produtos |
| Clientes | http://localhost:3000/estabelecimento/clientes |
| Configurações do catálogo | http://localhost:3000/estabelecimento/catalogo |

Em uma base nova, crie a conta administrativa pela tela de cadastro. Não há senha padrão publicada. Após entrar, configure o estabelecimento, crie grupos caso necessário e cadastre produtos com imagens de teste. Os arquivos enviados serão armazenados pelo back-end.

### 6.6. Notificações Web Push (opcional para executar o fluxo principal)

O pedido e o acompanhamento em tempo real funcionam independentemente da entrega de notificações nativas. Para testar Web Push, configure um par próprio de chaves VAPID no diretório `backend/`, com o ambiente virtual ativo:

```bash
vapid --gen
vapid --applicationServerKey
```

Copie a chave pública de aplicação retornada pelo segundo comando para `VAPID_PUBLIC_KEY`. Ajuste as variáveis no `.env`:

```dotenv
VAPID_PUBLIC_KEY=CHAVE_PUBLICA_DE_APLICACAO
VAPID_PRIVATE_KEY_PATH=private_key.pem
VAPID_SUBJECT=mailto:seu_email@example.com
```

Confirme que `private_key.pem` existe e reinicie a API. Não publique a chave privada. No cardápio, identifique o cliente, autorize as notificações e altere o status de um pedido para testar. Dependendo do navegador e do dispositivo, a autorização e a entrega podem exigir HTTPS ou instalação da aplicação na tela inicial; o navegador também pode restringir avisos em segundo plano.

### 6.7. Demonstração em dois dispositivos (opcional)

Para avaliação local, duas abas ou perfis de navegador são suficientes. Na apresentação, foram utilizados túneis temporários Cloudflare para acesso externo via HTTPS/WSS. Eles não fazem parte dos requisitos de instalação e não garantem disponibilidade; os links mudam a cada criação. Como o MVP possui limitações de autorização de API, **não exponha a aplicação com dados reais à internet**. O ambiente local é recomendado para avaliação.

## 7. Roteiro de avaliação do software

1. Acesse o painel, crie uma conta e efetue login. Teste credenciais inválidas e logout.
2. Configure a identidade, cadastre um grupo e um adicional gratuito. Cadastre um produto com foto, edite seu preço e teste a disponibilidade.
3. Abra o cardápio em outra aba. Escolha produtos, observações e adicionais; identifique um cliente com dados fictícios e envie um pedido individual.
4. No painel, confirme o pedido e avance os status. Observe o acompanhamento no cardápio sem recarregar manualmente a página. Se Web Push estiver configurado, teste a notificação.
5. Crie um carrinho colaborativo. Abra o convite em outro perfil ou navegador (para separar a identificação local), ingresse com outro apelido e adicione itens. Conclua as participações e finalize como criador.
6. Consulte os pedidos no painel, o histórico e os filtros. Teste cancelamento em status permitido e tente cancelar um pedido já encerrado.
7. Consulte as tabelas no Workbench para verificar o vínculo produto/imagem, os itens de pedido, o histórico de status e as sessões colaborativas.

Exemplos de consultas (em ambiente de avaliação, com dados fictícios):

```sql
USE izidelivery;
SHOW TABLES;
SELECT id, nome, preco, grupo_id, imagem_url, ativo FROM produto;
SELECT id, cliente_id, status, tipo_entrega, forma_pagamento, total FROM pedido ORDER BY id DESC;
SELECT pedido_id, produto_id, quantidade, preco_unitario, participante_apelido FROM item_pedido;
SELECT pedido_id, status, alterado_em, motivo FROM historico_status_pedido ORDER BY id DESC;
SELECT id, status, pedido_id FROM carrinho_colaborativo;
```

## 8. Endpoints e pontos principais do código

O Swagger contém a documentação completa da API. A tabela abaixo destaca os fluxos mais importantes da versão entregue.

| Método | Endpoint | Função |
| --- | --- | --- |
| POST | `/api/estabelecimento/cadastro` | Cadastro administrativo |
| POST | `/api/estabelecimento/login` | Validação de credenciais |
| GET | `/api/produtos` | Produtos disponíveis |
| POST | `/api/produtos/upload-imagem` | Upload de imagem |
| POST | `/api/produtos` | Cadastro de produto |
| PUT | `/api/produtos/{produto_id}` | Edição de produto |
| PATCH | `/api/produtos/{produto_id}/status` | Disponibilidade |
| GET | `/api/catalogo/configuracao` | Identidade, grupos e adicionais |
| POST | `/api/pedidos` | Criação de pedido individual |
| PATCH | `/api/pedidos/{pedido_id}/status` | Alteração de status |
| PATCH | `/api/pedidos/{pedido_id}/cancelamento-cliente` | Cancelamento pelo cliente |
| POST | `/api/carrinhos-colaborativos` | Criação de sessão |
| POST | `/api/carrinhos-colaborativos/sessoes/{sessao_token}/entrar` | Ingresso por link |
| POST | `/api/carrinhos-colaborativos/sessoes/{sessao_token}/concluir` | Conclusão de participação |
| POST | `/api/carrinhos-colaborativos/sessoes/{sessao_token}/iniciar-finalizacao` | Bloqueio e início do checkout |
| POST | `/api/carrinhos-colaborativos/sessoes/{sessao_token}/finalizar` | Geração do pedido coletivo |
| WS | `/ws/pedidos` | Comunicação de eventos em tempo real |

Para localizar as funções, consulte `backend/main.py`: `criar_pedido`, `atualizar_status_pedido`, `upload_imagem_produto`, `login_estabelecimento`, `criar_carrinho_colaborativo`, `iniciar_finalizacao_carrinho_colaborativo`, `finalizar_carrinho_colaborativo`, `GerenciadorPedidos` e `enviar_push_cliente`. No front-end, `src/app/page.tsx` reúne os principais fluxos do cliente e `public/sw.js` trata os avisos Push.

## 9. Banco de dados e decisões de implementação

A estrutura relacional é composta pelas tabelas `estabelecimento`, `usuario_estabelecimento`, `cliente`, `endereco_cliente`, `produto`, `pedido`, `item_pedido`, `historico_status_pedido`, `carrinho_colaborativo`, `carrinho_colaborativo_participante`, `carrinho_colaborativo_item`, `carrinho_colaborativo_participante_acesso`, `push_subscription`, `grupo_produto` e `adicional_produto`.

- Um pedido possui vários itens, e um produto pode integrar diferentes pedidos; `item_pedido` materializa a relação e armazena o preço unitário praticado na compra.
- O servidor recupera preços do catálogo e grava pedido/itens em transações, com `commit` e `rollback` quando aplicáveis.
- Os arquivos de imagem não são armazenados como BLOB: são salvos em `uploads/produtos/`, enquanto `produto.imagem_url` guarda a referência ao arquivo.
- O carrinho colaborativo utiliza registros separados para sessão, participantes, itens temporários e acessos. A finalização cria um único pedido com os apelidos dos participantes.
- As senhas administrativas utilizam hash PBKDF2-HMAC-SHA256 com salt. O fluxo de login existente não substitui autorização robusta de servidor.
- O status atual fica no pedido; as alterações ficam no histórico. O endereço da entrega é copiado para o pedido, preservando o contexto da compra.

## 10. Evolução em relação ao DVP original

Os diagramas apresentados na banca foram preservados como referência da especificação inicial. Durante o desenvolvimento, as seguintes decisões alteraram o escopo:

| Planejamento inicial | MVP entregue |
| --- | --- |
| WhatsApp API e SMS | Notificações Web Push com VAPID e Service Worker; sem integração automática com Meta/SMS |
| Validação de telefone por código | Identificação pelo número informado, sem prova de posse por OTP |
| Modelos de mensagens editáveis | Textos predefinidos no back-end |
| Solicitação de cancelamento sujeita a análise | Cancelamento direto condicionado a status, com histórico |
| Cardápio e produtos básicos | Grupos, adicionais gratuitos, imagens, personalização e layout responsivo |
| Consulta e acompanhamento | Histórico do cliente, filtros e acompanhamento de pedidos simultâneos |

A API oficial do WhatsApp foi retirada da entrega devido ao processo de configuração/verificação e ao escopo acadêmico. O compartilhamento manual de links pelo WhatsApp continua possível; não equivale à integração da API. O DVP final registra as diferenças junto aos diagramas e nas seções de requisitos e projeto técnico.

## 11. Limitações e próximos passos

O iziDelivery é um MVP acadêmico funcional, não uma solução homologada para produção. O ambiente foi validado por testes manuais; não se afirma cobertura automatizada, teste de carga ou conformidade integral com a LGPD. Melhorias futuras incluem:

- Autenticação e autorização de servidor, sessões seguras, restrição CORS e separação efetiva entre estabelecimentos (o MVP utiliza o estabelecimento piloto ID 1).
- Validação de telefone por OTP, recuperação de senha e reforço de privacidade.
- Integração opcional com WhatsApp/SMS, mensagens configuráveis e fila persistente de notificações.
- Testes automatizados, tratamento ampliado de concorrência e implantação segura com infraestrutura permanente.
- Pagamentos integrados, caso o escopo comercial passe a exigir processamento financeiro.

Não versionar credenciais, `.env`, `.env.local`, chaves privadas VAPID, dumps com dados reais, `node_modules`, ambientes virtuais ou arquivos de compilação. Use a base de avaliação limpa, fotos autorizadas e dados fictícios.

## 12. Autor

**Murilo Finger** — Análise e Desenvolvimento de Sistemas, Universidade de Passo Fundo (UPF).

Repositório: <https://github.com/Juninhu28/ADS_MuriloFinger_IziDelivery>
