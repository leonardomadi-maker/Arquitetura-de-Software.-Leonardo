const amqp = require("amqplib");


async function start() {
    let retries = 5;
    let connection;
    
    while (retries > 0) {
        try {
            connection = await amqp.connect("amqp://rabbitmq");
            break;
        } catch (error) {
            retries--;
            console.log(`Aguardando RabbitMQ... Tentativas restantes: ${retries}`);
            if (retries === 0) throw error;
            await new Promise(resolve => setTimeout(resolve, 5000));
        }
    }
    
    try {
        const channel = await connection.createChannel();

        const INVENTORY_QUEUE = "inventory";

        await channel.assertQueue(INVENTORY_QUEUE, { durable: true });

        console.log("📦 Inventory-service rodando. Aguardando mensagens...");

        channel.consume(INVENTORY_QUEUE, (msg) => {
            if (!msg) return;

            const payload = JSON.parse(msg.content.toString());

            console.log("\n📩 Mensagem recebida da fila inventory:");
            console.log(payload);

            console.log("\n📦 Estoque atualizado:");
            console.log("Produto:", payload.productName || payload.product || payload.nome);
            console.log("Quantidade restante:", payload.remaining || payload.quantidadeRestante || payload.quantidade);

            channel.ack(msg);
        });

    } catch (error) {
        console.error("Erro no inventory-service:", error);
        process.exit(1);
    }
}

start();
