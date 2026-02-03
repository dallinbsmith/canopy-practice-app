import { PrismaClient } from '@prisma/client';
import { config } from '../../config';

const prisma = new PrismaClient();

interface EmbeddingResult {
  embedding: number[];
  tokens: number;
}

export const embeddingService = {
  generateEmbedding: async (text: string): Promise<number[]> => {
    if (!config.openaiApiKey) {
      return embeddingService.mockEmbedding(text);
    }

    try {
      const response = await fetch('https://api.openai.com/v1/embeddings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${config.openaiApiKey}`,
        },
        body: JSON.stringify({
          model: 'text-embedding-3-small',
          input: text.slice(0, 8000),
        }),
      });

      const data = await response.json();
      return data.data[0].embedding;
    } catch (error) {
      console.error('Embedding generation failed:', error);
      return embeddingService.mockEmbedding(text);
    }
  },

  mockEmbedding: (text: string): number[] => {
    const hash = text.split('').reduce((acc, char) => {
      return ((acc << 5) - acc) + char.charCodeAt(0);
    }, 0);

    const embedding = new Array(1536).fill(0).map((_, i) => {
      const seed = hash + i;
      return (Math.sin(seed) * 10000 - Math.floor(Math.sin(seed) * 10000)) * 2 - 1;
    });

    const magnitude = Math.sqrt(embedding.reduce((sum, val) => sum + val * val, 0));
    return embedding.map(val => val / magnitude);
  },

  storeDocumentEmbedding: async (documentId: string, text: string): Promise<void> => {
    const embedding = await embeddingService.generateEmbedding(text);

    await prisma.documentEmbedding.upsert({
      where: { documentId },
      create: {
        documentId,
        embedding: embedding as any,
        model: 'text-embedding-3-small',
        dimensions: embedding.length,
      },
      update: {
        embedding: embedding as any,
        updatedAt: new Date(),
      },
    });
  },

  searchSimilarDocuments: async (
    firmId: string,
    query: string,
    options: { limit?: number; minScore?: number; clientId?: string }
  ): Promise<Array<{ documentId: string; score: number }>> => {
    const queryEmbedding = await embeddingService.generateEmbedding(query);
    const { limit = 10, minScore = 0.7, clientId } = options;

    const documents = await prisma.document.findMany({
      where: {
        firmId,
        ...(clientId && { clientId }),
        embedding: { isNot: null },
      },
      include: {
        embedding: true,
      },
    });

    const results = documents
      .filter(doc => doc.embedding)
      .map(doc => {
        const docEmbedding = doc.embedding!.embedding as number[];
        const score = embeddingService.cosineSimilarity(queryEmbedding, docEmbedding);
        return { documentId: doc.id, score };
      })
      .filter(result => result.score >= minScore)
      .sort((a, b) => b.score - a.score)
      .slice(0, limit);

    return results;
  },

  cosineSimilarity: (a: number[], b: number[]): number => {
    if (a.length !== b.length) return 0;

    let dotProduct = 0;
    let normA = 0;
    let normB = 0;

    for (let i = 0; i < a.length; i++) {
      dotProduct += a[i] * b[i];
      normA += a[i] * a[i];
      normB += b[i] * b[i];
    }

    if (normA === 0 || normB === 0) return 0;
    return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
  },

  findRelatedDocuments: async (documentId: string, limit = 5): Promise<string[]> => {
    const document = await prisma.document.findUnique({
      where: { id: documentId },
      include: { embedding: true },
    });

    if (!document || !document.embedding) {
      return [];
    }

    const targetEmbedding = document.embedding.embedding as number[];

    const documents = await prisma.document.findMany({
      where: {
        firmId: document.firmId,
        id: { not: documentId },
        embedding: { isNot: null },
      },
      include: {
        embedding: true,
      },
    });

    const scored = documents
      .filter(doc => doc.embedding)
      .map(doc => {
        const score = embeddingService.cosineSimilarity(
          targetEmbedding,
          doc.embedding!.embedding as number[]
        );
        return { id: doc.id, score };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, limit);

    return scored.map(s => s.id);
  },
};
