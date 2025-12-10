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

        const FRAUD_QUEUE = "fraud-check";
        const SHIPPING_QUEUE = "shipping";
        const CONTACT_QUEUE = "contact";

        await channel.assertQueue(FRAUD_QUEUE, { durable: true });
        await channel.assertQueue(SHIPPING_QUEUE, { durable: true });
        await channel.assertQueue(CONTACT_QUEUE, { durable: true });

        console.log("🔍 Fraud-service rodando. Aguardando mensagens...");

        channel.consume(FRAUD_QUEUE, async (msg) => {
            if (!msg) return;

            const payload = JSON.parse(msg.content.toString());
            console.log("\n📩 Mensagem recebida da fila fraud-check:");
            console.log(payload);

            // Lógica de verificação de fraude
            let fraudDetected = false;
            let reason = "Nenhum problema encontrado";

            // Verificação 1: CPF suspeito (terminados em "00" ou "11")
            const cpf = payload.clientCPF || payload.cpf || "";
            if (cpf.endsWith("00") || cpf.endsWith("11")) {
                fraudDetected = true;
                reason = "CPF com histórico suspeito de compras anteriores.";
            }

            // Verificação 2: Cartão inválido (números repetidos ou muito simples)
            const cardNumber = payload.cardNumber || payload.cartao || "";
            if (cardNumber && (cardNumber.match(/(\d)\1{10,}/) || cardNumber === "0000000000000000")) {
                fraudDetected = true;
                reason = "Cartão de crédito inválido ou suspeito.";
            }

            // Verificação 3: Valor muito alto (exemplo: acima de R$ 10.000)
            const amount = payload.amount || payload.valor || payload.total || 0;
            if (amount > 10000) {
                fraudDetected = true;
                reason = "Valor do pedido muito alto, requer verificação manual.";
            }

            console.log("\n🔎 Verificação de fraude:");
            console.log("Pedido:", payload.orderId);
            console.log("Status:", fraudDetected ? "REPROVADO" : "APROVADO");
            console.log("Motivo:", reason);

            if (fraudDetected) {
                // Enviar pedido para contato
                channel.sendToQueue(CONTACT_QUEUE, Buffer.from(JSON.stringify({
                    orderId: payload.orderId,
                    reason: reason
                })));

                console.log("📤 Pedido enviado para fila contact.");
            } else {
                // Pedido ok → shipping
                channel.sendToQueue(SHIPPING_QUEUE, Buffer.from(JSON.stringify(payload)));

                console.log("📦 Pedido aprovado e enviado para shipping.");
            }

            channel.ack(msg);
        });

    } catch (error) {
        console.error("Erro no fraud-service:", error);
        process.exit(1);
    }
}

start();
