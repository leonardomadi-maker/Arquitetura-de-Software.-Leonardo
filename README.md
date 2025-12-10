# Projeto Pub/Sub - Serviços de Fraude e Inventário

Este projeto implementa dois serviços que consomem mensagens de filas RabbitMQ para processar verificações de fraude e atualizações de inventário.

## 📋 Estrutura do Projeto

```
services_fraud-services/
├── fraud_services/
│   ├── dockerfile
│   ├── index.js
│   └── package.json
├── inventory_services/
│   ├── dockerfile
│   ├── index.js
│   └── package.json
├── docker-compose.yml
└── README.md
```

## 🚀 Como Executar

### Pré-requisitos
- Docker
- Docker Compose

### Executando o projeto

```bash
docker-compose up --build
```

Isso irá iniciar:
- RabbitMQ (porta 5672 para AMQP e 15672 para interface de gerenciamento)
- Fraud Service
- Inventory Service

### Acessando o RabbitMQ Management

Acesse `http://localhost:15672` com as credenciais:
- Usuário: `guest`
- Senha: `guest`

## 📨 Fluxos e Payloads

### 1. Fila: `fraud-check`

**Descrição**: Fila dedicada à verificação de fraude nos pedidos. O serviço `fraud-service` consome mensagens dessa fila e verifica se há indícios de fraude.

#### Fluxo:
1. O serviço `order-service` publica dados do pedido na fila `fraud-check`
2. O `fraud-service` consome a mensagem
3. Realiza verificações de fraude (CPF suspeito, cartão inválido, valor alto)
4. Exibe o resultado no terminal
5. Se aprovado, envia para a fila `shipping`
6. Se reprovado, envia para a fila `contact`

#### Payload de Entrada (fila `fraud-check`):

```json
{
  "orderId": "12345",
  "clientCPF": "12345678900",
  "cardNumber": "1234567890123456",
  "amount": 500.00,
  "clientName": "João Silva",
  "productName": "Produto Exemplo",
  "quantity": 2
}
```

**Campos do Payload:**
- `orderId` (string, obrigatório): ID único do pedido
- `clientCPF` (string, obrigatório): CPF do cliente
- `cardNumber` (string, opcional): Número do cartão de crédito
- `amount` (number, opcional): Valor total do pedido
- `clientName` (string, opcional): Nome do cliente
- `productName` (string, opcional): Nome do produto
- `quantity` (number, opcional): Quantidade do produto

#### Verificações de Fraude:

1. **CPF Suspeito**: CPFs terminados em "00" ou "11" são considerados suspeitos
2. **Cartão Inválido**: Cartões com números repetidos ou "0000000000000000" são considerados inválidos
3. **Valor Alto**: Pedidos acima de R$ 10.000 requerem verificação manual

#### Saída no Terminal:

```
🔎 Verificação de fraude:
Pedido: 12345
Status: APROVADO/REPROVADO
Motivo: Nenhum problema encontrado
```

#### Payload de Saída (fila `shipping` - quando aprovado):

```json
{
  "orderId": "12345",
  "clientCPF": "12345678900",
  "cardNumber": "1234567890123456",
  "amount": 500.00,
  "clientName": "João Silva",
  "productName": "Produto Exemplo",
  "quantity": 2
}
```

#### Payload de Saída (fila `contact` - quando reprovado):

```json
{
  "orderId": "12345",
  "reason": "CPF com histórico suspeito de compras anteriores."
}
```

---

### 2. Fila: `inventory`

**Descrição**: Fila utilizada para atualizar o estoque da loja. Sempre que uma venda é concluída e o produto é entregue (após processamento do serviço shipping), o serviço de inventário consome a mensagem e atualiza o estoque.

#### Fluxo:
1. O serviço `shipping` publica uma mensagem contendo dados do produto e quantidade vendida na fila `inventory`
2. O `inventory-service` consome a mensagem
3. Remove a quantidade vendida do produto
4. Exibe o novo saldo em estoque no terminal

#### Payload de Entrada (fila `inventory`):

```json
{
  "productName": "Notebook Dell",
  "remaining": 15,
  "quantity": 2,
  "orderId": "12345"
}
```

**Campos do Payload:**
- `productName` (string, obrigatório): Nome do produto
- `remaining` (number, obrigatório): Quantidade restante em estoque após a venda
- `quantity` (number, opcional): Quantidade vendida
- `orderId` (string, opcional): ID do pedido relacionado

**Nota**: O serviço aceita variações nos nomes dos campos:
- `productName`, `product` ou `nome` para o nome do produto
- `remaining`, `quantidadeRestante` ou `quantidade` para a quantidade restante

#### Saída no Terminal:

```
📦 Estoque atualizado:
Produto: Notebook Dell
Quantidade restante: 15
```

---

## 🔄 Fluxo Completo do Sistema

```
order-service → fraud-check → fraud-service
                                    ↓
                              [Verificação]
                                    ↓
                    ┌───────────────┴───────────────┐
                    ↓                               ↓
              APROVADO                         REPROVADO
                    ↓                               ↓
            shipping queue                  contact queue
                    ↓
            shipping-service
                    ↓
            inventory queue
                    ↓
            inventory-service
```

## 🛠️ Tecnologias Utilizadas

- **Node.js 18**: Runtime JavaScript
- **RabbitMQ**: Message broker para filas
- **amqplib**: Cliente AMQP para Node.js
- **Docker**: Containerização dos serviços

## 📝 Notas de Desenvolvimento

- Os serviços são configurados para se reconectar automaticamente em caso de falha
- As filas são criadas como `durable: true` para garantir persistência das mensagens
- Os serviços utilizam `ack` para confirmar o processamento das mensagens

## 👥 Autores

Leonardo, projeto desenvolvido para a disciplina de Arquitetura de Software.


