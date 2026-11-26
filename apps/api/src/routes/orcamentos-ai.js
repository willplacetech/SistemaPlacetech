import { Router } from 'express';
import { NodeEnv } from '../constants/common.js';
import { pocketbaseAuth } from '../middleware/pocketbase-auth.js';
import { integratedAiRateLimit } from '../middleware/integrated-ai-rate-limit.js';

const router = Router();

router.use(pocketbaseAuth);

// Converte valores numéricos em formato brasileiro (ex: "3.500,00", "R$ 1.234,56") para número.
const parseBrNumber = (val) => {
	if (typeof val === 'number') return isFinite(val) ? val : 0;
	if (val === null || val === undefined) return 0;
	let s = String(val).trim();
	if (!s) return 0;
	s = s.replace(/[R$\s]/gi, '');
	if (s.includes('.') && s.includes(',')) {
		s = s.replace(/\./g, '').replace(',', '.');
	} else if (s.includes(',') && !s.includes('.')) {
		s = s.replace(',', '.');
	}
	const n = parseFloat(s);
	return isNaN(n) ? 0 : n;
};

// Normaliza um item vindo da IA aceitando vários nomes de campo comuns.
const normalizeItem = (i) => {
	if (!i || typeof i !== 'object') return null;
	const produto = String(
		i.produto || i.nome || i.descricao || i.item || i.produto_nome || i.desc || '',
	).trim();
	if (!produto) return null;
	const quantidade = parseBrNumber(i.quantidade ?? i.qtd ?? i.qty ?? i.quant ?? 1) || 1;
	const valorUnitario = parseBrNumber(
		i.valor_unitario ??
			i.valorUnitario ??
			i.preco_unitario ??
			i.precoUnitario ??
			i.valor ??
			i.preco ??
			i.preco_venda ??
			i.valor_unit ??
			0,
	);
	return { produto, quantidade, valor_unitario: valorUnitario };
};

// Tenta extrair JSON de uma resposta de IA (removendo cercas de código markdown).
const extractJson = (text) => {
	if (!text) return null;
	let cleaned = text.trim();
	const fenceMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
	if (fenceMatch) cleaned = fenceMatch[1].trim();
	const start = cleaned.indexOf('{');
	const end = cleaned.lastIndexOf('}');
	if (start !== -1 && end !== -1 && end > start) {
		cleaned = cleaned.slice(start, end + 1);
	}
	try {
		return JSON.parse(cleaned);
	} catch (_) {
		return null;
	}
};

// Extrai lista estruturada de itens a partir do texto retornado pela IA.
const extractItens = (text) => {
	const parsed = extractJson(text);
	if (parsed) {
		let rawItens = null;
		if (Array.isArray(parsed.itens)) rawItens = parsed.itens;
		else if (Array.isArray(parsed.items)) rawItens = parsed.items;
		else if (Array.isArray(parsed.produtos)) rawItens = parsed.produtos;
		else if (Array.isArray(parsed)) rawItens = parsed;

		if (Array.isArray(rawItens)) {
			const itens = rawItens
				.map(normalizeItem)
				.filter(Boolean);
			if (itens.length > 0) {
				return {
					itens,
					desconto: parseBrNumber(parsed.desconto ?? parsed.discount ?? 0),
				};
			}
		}
	}
	return null;
};

const PROMPTS = {
	itens: {
		system:
			'Você é um assistente especializado em extrair e estruturar itens de orçamento comercial em português do Brasil. Sua resposta deve ser APENAS um objeto JSON válido, sem texto adicional, sem markdown, sem cercas de código, sem comentários. O JSON deve ter o formato exato: {"itens":[{"produto":"nome do produto","quantidade":1,"valor_unitario":0.00}],"desconto":0}. "quantidade" e "valor_unitario" devem ser números (use ponto como separador decimal, nunca vírgula). Se o valor unitário não for informado, use 0. Inclua TODOS os itens mencionados na descrição.',
		build: (desc) =>
			`A partir da descrição abaixo, extraia TODOS os itens do orçamento. Retorne APENAS um JSON válido no formato exato: {"itens":[{"produto":"nome do produto","quantidade":1,"valor_unitario":0.00}],"desconto":0}. "quantidade" e "valor_unitario" devem ser números (ponto como separador decimal). Se o valor unitário de um item não for informado, use 0. Não adicione nenhum texto fora do JSON. Descrição: """${desc}"""`,
	},
	condicoes: {
		system:
			'Você é um assistente especializado em redigir condições de pagamento comerciais em português do Brasil, de forma clara e profissional.',
		build: (desc) =>
			`Com base na descrição abaixo, redija as condições de pagamento de forma clara e profissional em texto corrido (pode usar quebras de linha). Retorne APENAS o texto, sem JSON e sem cercas de código. Descrição: """${desc}"""`,
	},
	observacoes: {
		system:
			'Você é um assistente especializado em redigir observações adicionais para propostas comerciais em português do Brasil.',
		build: (desc) =>
			`Com base na descrição abaixo, redija observações adicionais para uma proposta comercial de forma profissional. Retorne APENAS o texto, sem JSON e sem cercas de código. Descrição: """${desc}"""`,
	},
};

router.post('/extract', integratedAiRateLimit, async (req, res) => {
	const { type, description } = req.body ?? {};

	const config = PROMPTS[type];
	if (!config) {
		return res.status(422).json({ error: 'type deve ser "itens", "condicoes" ou "observacoes"' });
	}

	if (!description || typeof description !== 'string' || !description.trim()) {
		return res.status(422).json({ error: 'description é obrigatória' });
	}

	const apiUrl = process.env.INTEGRATED_AI_API_URL;
	const apiKey = process.env.INTEGRATED_AI_API_KEY;
	if (!apiUrl || !apiKey) {
		throw new Error('INTEGRATED_AI_API_URL ou INTEGRATED_AI_API_KEY não configurados');
	}

	const upstream = await fetch(`${apiUrl}/generate`, {
		method: 'POST',
		headers: {
			Accept: 'text/event-stream',
			'Content-Type': 'application/json',
			Authorization: `Bearer ${apiKey}`,
			...(process.env.PROXY_ENTRANCE_ID && { 'X-Proxy-Entrance-Id': process.env.PROXY_ENTRANCE_ID }),
		},
		body: JSON.stringify({
			website_id: process.env.WEBSITE_ID,
			history: [{ role: 'user', content: config.build(description) }],
			system_prompt: config.system,
			stream: true,
			environment: process.env.NODE_ENV === NodeEnv.Production ? 'prod' : 'dev',
		}),
	});

	if (!upstream.ok) {
		const errorBody = await upstream.text().catch(() => 'Unknown error');
		throw new Error(`AI proxy request failed: ${upstream.status} ${upstream.statusText} - ${errorBody}`);
	}

	const reader = upstream.body.getReader();
	const decoder = new TextDecoder();
	let buffer = '';
	let fullText = '';

	for (;;) {
		const { done, value } = await reader.read();
		if (done) break;

		buffer += decoder.decode(value, { stream: true });

		const events = buffer.split('\n\n');
		buffer = events.pop() || '';

		for (const event of events) {
			if (!event.trim()) continue;

			const lines = event.split('\n');
			let eventData = '';
			for (const line of lines) {
				if (line.startsWith('data: ')) eventData += line.slice(6);
			}
			if (!eventData || eventData === '[DONE]') continue;

			try {
				const parsed = JSON.parse(eventData);
				if (parsed.type === 'content' && parsed.data?.content) {
					fullText += parsed.data.content;
				}
				if (parsed.type === 'error') {
					throw new Error(parsed.data?.content || 'Erro desconhecido do serviço de IA');
				}
			} catch (parseErr) {
				if (parseErr.message && !parseErr.message.includes('JSON')) {
					throw parseErr;
				}
			}
		}
	}

	const result = { text: fullText.trim() };
	if (type === 'itens') {
		const structured = extractItens(fullText);
		if (structured) {
			result.itens = structured.itens;
			result.desconto = structured.desconto;
		}
	}
	res.json(result);
});

export default router;
