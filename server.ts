import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = 'gemini-4-hydrogen';

const ALLOWED_LEVELS = new Set(['Geral', 'Júnior', 'Pleno', 'Sênior']);
const ALLOWED_FOCUSES = new Set([
  'Equilibrado',
  'Técnico',
  'Comportamental',
  'Situacional',
]);

function createAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('MISSING_API_KEY');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function mapGeminiError(error: unknown): { status: number; message: string } {
  if (error instanceof Error && error.message === 'MISSING_API_KEY') {
    return {
      status: 500,
      message:
        'A chave da API do Gemini não está configurada no servidor. Verifique as configurações de segredos do projeto.',
    };
  }

  const rawMessage =
    error instanceof Error ? error.message : String(error ?? '');
  const upper = rawMessage.toUpperCase();

  if (
    upper.includes('API_KEY_INVALID') ||
    upper.includes('PERMISSION_DENIED') ||
    upper.includes('403')
  ) {
    return {
      status: 403,
      message:
        'A chave da API não tem permissão ou é inválida. Confira a configuração em Settings > Secrets.',
    };
  }

  if (upper.includes('RESOURCE_EXHAUSTED') || upper.includes('429')) {
    return {
      status: 429,
      message:
        'Muitas solicitações foram feitas em sequência. Aguarde alguns segundos e tente novamente.',
    };
  }

  return {
    status: 502,
    message:
      'Não foi possível concluir a solicitação agora. Tente novamente em instantes.',
  };
}

function normalizeTwoSentences(text: string): string {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (!cleaned) return '';
  // Split sentence boundaries while keeping abbreviations intact as much as possible
  const parts = cleaned
    .split(/(?<=[.!?])\s+/)
    .map((part) => part.trim())
    .filter(Boolean);

  if (parts.length === 2) {
    return `${parts[0]} ${parts[1]}`;
  }
  if (parts.length > 2) {
    return `${parts[0]} ${parts[1]}`;
  }
  // If only 1 sentence came back, keep it clean with terminal punctuation
  return cleaned.endsWith('.') || cleaned.endsWith('!') || cleaned.endsWith('?')
    ? cleaned
    : `${cleaned}.`;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.post('/api/questions', async (req: Request, res: Response) => {
    try {
      const rawRole = typeof req.body?.role === 'string' ? req.body.role : '';
      const role = rawRole.trim().slice(0, 120);
      if (!role) {
        res.status(400).json({
          error: 'Informe a vaga desejada antes de gerar as perguntas.',
        });
        return;
      }

      const rawLevel =
        typeof req.body?.level === 'string' ? req.body.level.trim() : 'Geral';
      const level = ALLOWED_LEVELS.has(rawLevel) ? rawLevel : 'Geral';

      const rawFocus =
        typeof req.body?.focus === 'string'
          ? req.body.focus.trim()
          : 'Equilibrado';
      const focus = ALLOWED_FOCUSES.has(rawFocus) ? rawFocus : 'Equilibrado';

      const previousQuestions: string[] = Array.isArray(
        req.body?.previousQuestions
      )
        ? req.body.previousQuestions
            .filter((item: unknown): item is string => typeof item === 'string')
            .map((item: string) => item.trim().slice(0, 300))
            .filter(Boolean)
            .slice(0, 15)
        : [];

      const ai = createAiClient();

      const focusGuide: Record<string, string> = {
        Equilibrado:
          'Misture perguntas práticas da função, situações reais de trabalho e decisões comportamentais.',
        Técnico:
          'Priorize conhecimento prático, resolução de problemas da área, ferramentas, arquitetura, processos ou critérios de qualidade.',
        Comportamental:
          'Priorize colaboração, comunicação, recebimento de feedback, priorização sob pressão e aprendizado com erros reais.',
        Situacional:
          'Apresente cenários concretos do dia a dia da vaga e pergunte como a pessoa agiria, decidiria e alinharia expectativas.',
      };

      const levelGuide: Record<string, string> = {
        Geral:
          'Adequado a uma entrevista padrão de seleção para a função, equilibrando fundamentos e prática.',
        Júnior:
          'Adequado a quem está no início da carreira: foco em fundamentos, organização, aprendizado rápido e apoio da equipe.',
        Pleno:
          'Adequado a quem já atua com autonomia: foco em execução consistente, trade-offs, diagnóstico e parceria entre áreas.',
        Sênior:
          'Adequado a atuação sênior: foco em decisões complexas, impacto no negócio, mentoria, arquitetura de processos e alinhamento estratégico.',
      };

      const avoidanceBlock =
        previousQuestions.length > 0
          ? `\nIMPORTANTE: Gere cenários e ângulos COMPLETAMENTE NOVOS. NÃO repita nem reformule nenhuma destas perguntas anteriores:\n${previousQuestions
              .map((q, idx) => `${idx + 1}. ${q}`)
              .join('\n')}`
          : '';

      const prompt = `Gere exatamente 5 perguntas de entrevista realistas e prováveis em português do Brasil.

Dados da seleção:
- Vaga: ${role}
- Nível: ${level} (${levelGuide[level]})
- Foco: ${focus} (${focusGuide[focus]})
${avoidanceBlock}

Regras obrigatórias:
1. Retorne exatamente 5 itens no array "questions".
2. Evite clichês genéricos como "Fale sobre você", "Qual é o seu maior defeito?" ou "Onde você se vê em 5 anos?". Traga perguntas específicas do contexto real dessa vaga.
3. Use português do Brasil claro, direto, natural e linguagem neutra de gênero (trate quem responde por "você" e evite flexões desnecessárias como "candidato(a)" ou "o profissional" quando puder usar "quem atua", "a pessoa", "a equipe" ou segunda pessoa).
4. Cada item deve ter:
   - "question": uma única pergunta clara, direta e realista.
   - "tip": uma dica de resposta curta, prática e objetiva com EXATAMENTE DUAS FRASES (2 pontos finais). A primeira frase deve orientar o que estruturar ou priorizar; a segunda frase deve destacar o detalhe concreto que fortalece a resposta.`;

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
          systemInstruction:
            'Você atua como especialista em recrutamento técnico e preparação para entrevistas no Brasil. Escreva sempre em português do Brasil claro, direto, natural e neutro de gênero. Cumpra rigorosamente a regra de exatamente 5 perguntas e exatamente 2 frases por dica.',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              questions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    question: {
                      type: Type.STRING,
                      description:
                        'Pergunta realista de entrevista, específica para a vaga, em português do Brasil neutro de gênero.',
                    },
                    tip: {
                      type: Type.STRING,
                      description:
                        'Dica de resposta curta e objetiva composta por exatamente duas frases.',
                    },
                  },
                  required: ['question', 'tip'],
                },
              },
            },
            required: ['questions'],
          },
        },
      });

      const rawText = (response.text ?? '').trim();
      const parsed = JSON.parse(rawText) as {
        questions?: Array<{ question?: string; tip?: string }>;
      };

      const validItems = (parsed.questions ?? [])
        .filter(
          (item) =>
            typeof item?.question === 'string' &&
            item.question.trim().length > 0 &&
            typeof item?.tip === 'string' &&
            item.tip.trim().length > 0
        )
        .slice(0, 5)
        .map((item) => ({
          question: item.question!.trim(),
          tip: normalizeTwoSentences(item.tip!),
        }));

      if (validItems.length < 5) {
        res.status(502).json({
          error:
            'Não foi possível montar todas as 5 perguntas no formato esperado. Tente gerar novamente.',
        });
        return;
      }

      res.json({ questions: validItems });
    } catch (error) {
      const mapped = mapGeminiError(error);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  app.post('/api/evaluate', async (req: Request, res: Response) => {
    try {
      const role =
        typeof req.body?.role === 'string'
          ? req.body.role.trim().slice(0, 120)
          : '';
      const level =
        typeof req.body?.level === 'string' ? req.body.level.trim() : 'Geral';
      const focus =
        typeof req.body?.focus === 'string'
          ? req.body.focus.trim()
          : 'Equilibrado';
      const question =
        typeof req.body?.question === 'string'
          ? req.body.question.trim().slice(0, 600)
          : '';
      const answer =
        typeof req.body?.answer === 'string'
          ? req.body.answer.trim().slice(0, 3000)
          : '';

      if (!question) {
        res.status(400).json({ error: 'Pergunta de referência não informada.' });
        return;
      }

      if (!answer) {
        res.status(400).json({
          error: 'Escreva sua resposta antes de solicitar a avaliação.',
        });
        return;
      }

      const ai = createAiClient();

      const prompt = `Avalie a resposta abaixo para uma entrevista de emprego.

Contexto:
- Vaga: ${role || 'Não especificada'}
- Nível: ${level}
- Foco: ${focus}
- Pergunta feita: "${question}"
- Resposta escrita pela pessoa: "${answer}"

Regras obrigatórias para o retorno:
1. Escreva um feedback curto, construtivo e direto em EXATAMENTE 2 ou 3 frases.
2. Destaque primeiro os pontos fortes reais da resposta e depois aponte um ponto específico e prático de melhoria (como um exemplo concreto, critério de decisão ou resultado mensurável).
3. Se a resposta estiver muito curta, vaga ou fora do tema, reconheça o que houver de aproveitável (se houver) e oriente de forma respeitosa e direta o que faltou desenvolver.
4. Use português do Brasil natural, simples e neutro de gênero, falando diretamente com "você". Não use listas, títulos nem markdown.`;

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
          systemInstruction:
            'Você oferece devolutivas construtivas e objetivas para treinos de entrevista em português do Brasil. Seja cordial, direto, neutro de gênero e limite o texto a exatamente 2 ou 3 frases corridas.',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              feedback: {
                type: Type.STRING,
                description:
                  'Avaliação construtiva em 2 ou 3 frases com pontos fortes e um ponto de melhoria.',
              },
            },
            required: ['feedback'],
          },
        },
      });

      const rawText = (response.text ?? '').trim();
      const parsed = JSON.parse(rawText) as { feedback?: string };
      const feedback =
        typeof parsed.feedback === 'string' ? parsed.feedback.trim() : '';

      if (!feedback) {
        res.status(502).json({
          error:
            'Não foi possível gerar a avaliação desta resposta. Tente novamente.',
        });
        return;
      }

      res.json({ feedback });
    } catch (error) {
      const mapped = mapGeminiError(error);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('/{*splat}', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Treino de Entrevista rodando na porta ${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Erro ao iniciar o servidor:', err);
  process.exit(1);
});
