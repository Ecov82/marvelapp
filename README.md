# MarvelApp

Uma Single Page Application (SPA) em React para explorar dados da API da Marvel, com backend em FastAPI.

## Funcionalidades
- Busca e listagem de personagens, quadrinhos, séries, criadores e eventos da Marvel
- Filtros dinâmicos e favoritos
- Interface responsiva e tema claro/escuro

## Tecnologias
- Frontend: React (JSX via Babel Standalone), HTML, CSS
- Backend: FastAPI (Python), requests

## Como rodar localmente

### Pré-requisitos
- Python 3.10+
- Node.js (opcional, apenas se quiser buildar o frontend para produção)

### 1. Clone o repositório
```sh
git clone https://github.com/seu-usuario/marvelapp.git
cd marvelapp
```

### 2. Configure as variáveis de ambiente
Crie um arquivo `.env` na raiz do projeto com:
```
MARVEL_PUBLIC_KEY=SuaPublicKeyAqui
MARVEL_PRIVATE_KEY=SuaPrivateKeyAqui
ALLOWED_ORIGINS=http://localhost:8000
```

### 3. Instale as dependências do backend
```sh
pip install -r requirements.txt
```

### 4. Rode o backend
```sh
uvicorn server:app --reload
```
Acesse: http://localhost:8000

### 5. Frontend
O frontend já está pronto para desenvolvimento e é servido automaticamente pelo FastAPI.

#### Para produção
Recomenda-se buildar o frontend com um bundler moderno (Vite, Webpack, etc) e servir os arquivos JS já transpilados.

## Estrutura
```
requirements.txt
server.py
.env.example
frontend/
  index.html
  styles.css
  app_corrected.jsx
  assets/
    ...
```

## Licença
MIT

## Créditos
- Dados fornecidos pela API da Marvel: https://developer.marvel.com/
- Projeto para fins educacionais.
