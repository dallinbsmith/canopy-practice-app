import { PrismaClient } from '@prisma/client';
import { embeddingService } from './embedding.service';

const prisma = new PrismaClient();

interface MatchResult {
  clientId: string;
  clientName: string;
  confidence: number;
  reasons: string[];
}

export const matchingService = {
  matchDocumentToClient: async (
    firmId: string,
    document: { name: string; extractedText?: string; extractedFields?: Record<string, any> }
  ): Promise<MatchResult[]> => {
    const clients = await prisma.client.findMany({
      where: { firmId, status: 'active' },
      include: {
        contacts: true,
      },
    });

    const matches: MatchResult[] = [];

    for (const client of clients) {
      const reasons: string[] = [];
      let confidence = 0;

      const searchText = `${document.name} ${document.extractedText || ''}`.toLowerCase();

      if (searchText.includes(client.name.toLowerCase())) {
        confidence += 0.4;
        reasons.push('Client name found in document');
      }

      if (client.email && searchText.includes(client.email.toLowerCase())) {
        confidence += 0.3;
        reasons.push('Client email found in document');
      }

      for (const contact of client.contacts) {
        if (contact.email && searchText.includes(contact.email.toLowerCase())) {
          confidence += 0.2;
          reasons.push(`Contact email (${contact.name}) found`);
        }
        if (searchText.includes(contact.name.toLowerCase())) {
          confidence += 0.1;
          reasons.push(`Contact name (${contact.name}) found`);
        }
      }

      if (document.extractedFields) {
        const fields = document.extractedFields;

        if (fields.ssn && client.taxId) {
          const clientSSN = client.taxId.replace(/\D/g, '');
          const docSSN = String(fields.ssn).replace(/\D/g, '');
          if (clientSSN && docSSN && clientSSN === docSSN) {
            confidence += 0.5;
            reasons.push('SSN/Tax ID match');
          }
        }

        if (fields.employerName) {
          const employerLower = String(fields.employerName).toLowerCase();
          if (client.name.toLowerCase().includes(employerLower) ||
              employerLower.includes(client.name.toLowerCase())) {
            confidence += 0.3;
            reasons.push('Employer name matches client');
          }
        }
      }

      if (confidence > 0) {
        matches.push({
          clientId: client.id,
          clientName: client.name,
          confidence: Math.min(confidence, 1),
          reasons,
        });
      }
    }

    return matches.sort((a, b) => b.confidence - a.confidence).slice(0, 5);
  },

  matchTimeEntryToTask: async (
    firmId: string,
    timeEntry: { description: string; clientId?: string }
  ): Promise<Array<{ taskId: string; taskTitle: string; confidence: number }>> => {
    const where: any = {
      firmId,
      status: { notIn: ['completed', 'cancelled'] },
    };

    if (timeEntry.clientId) {
      where.clientId = timeEntry.clientId;
    }

    const tasks = await prisma.task.findMany({
      where,
      take: 100,
    });

    const descLower = timeEntry.description.toLowerCase();
    const descWords = descLower.split(/\s+/).filter(w => w.length > 3);

    const scored = tasks.map(task => {
      const titleLower = task.title.toLowerCase();
      let score = 0;

      for (const word of descWords) {
        if (titleLower.includes(word)) {
          score += 0.2;
        }
      }

      if (task.description) {
        const taskDescLower = task.description.toLowerCase();
        for (const word of descWords) {
          if (taskDescLower.includes(word)) {
            score += 0.1;
          }
        }
      }

      return {
        taskId: task.id,
        taskTitle: task.title,
        confidence: Math.min(score, 1),
      };
    });

    return scored
      .filter(s => s.confidence > 0.2)
      .sort((a, b) => b.confidence - a.confidence)
      .slice(0, 5);
  },

  suggestDocumentCategory: async (
    document: { name: string; extractedText?: string; mimeType?: string }
  ): Promise<Array<{ category: string; confidence: number }>> => {
    const text = `${document.name} ${document.extractedText || ''}`.toLowerCase();

    const categoryPatterns: Record<string, RegExp[]> = {
      tax_return: [/form\s*1040/i, /tax\s*return/i, /irs/i, /schedule\s*[a-z]/i],
      w2: [/w-?2/i, /wage\s*and\s*tax/i, /employer\s*identification/i],
      '1099': [/1099/i, /miscellaneous\s*income/i, /independent\s*contractor/i],
      bank_statement: [/bank\s*statement/i, /account\s*summary/i, /beginning\s*balance/i, /checking/i, /savings/i],
      invoice: [/invoice/i, /bill\s*to/i, /amount\s*due/i, /payment\s*terms/i],
      receipt: [/receipt/i, /thank\s*you\s*for/i, /transaction/i, /purchase/i],
      contract: [/agreement/i, /contract/i, /parties/i, /hereby/i, /terms\s*and\s*conditions/i],
      financial_statement: [/balance\s*sheet/i, /income\s*statement/i, /cash\s*flow/i, /profit.*loss/i],
      payroll: [/payroll/i, /pay\s*stub/i, /gross\s*pay/i, /net\s*pay/i, /deductions/i],
      correspondence: [/dear/i, /sincerely/i, /letter/i, /regarding/i],
    };

    const suggestions: Array<{ category: string; confidence: number }> = [];

    for (const [category, patterns] of Object.entries(categoryPatterns)) {
      let score = 0;
      let matchCount = 0;

      for (const pattern of patterns) {
        if (pattern.test(text)) {
          matchCount++;
        }
      }

      if (matchCount > 0) {
        score = Math.min(matchCount * 0.25, 0.95);
        suggestions.push({ category, confidence: score });
      }
    }

    if (suggestions.length === 0) {
      suggestions.push({ category: 'other', confidence: 0.5 });
    }

    return suggestions.sort((a, b) => b.confidence - a.confidence);
  },

  findDuplicateDocuments: async (
    firmId: string,
    document: { name: string; size: number; checksum?: string }
  ): Promise<Array<{ documentId: string; documentName: string; matchType: string }>> => {
    const duplicates: Array<{ documentId: string; documentName: string; matchType: string }> = [];

    if (document.checksum) {
      const checksumMatches = await prisma.document.findMany({
        where: {
          firmId,
          checksum: document.checksum,
          status: 'active',
        },
      });

      for (const doc of checksumMatches) {
        duplicates.push({
          documentId: doc.id,
          documentName: doc.name,
          matchType: 'exact_checksum',
        });
      }
    }

    const nameAndSizeMatches = await prisma.document.findMany({
      where: {
        firmId,
        name: document.name,
        size: document.size,
        status: 'active',
      },
    });

    for (const doc of nameAndSizeMatches) {
      if (!duplicates.find(d => d.documentId === doc.id)) {
        duplicates.push({
          documentId: doc.id,
          documentName: doc.name,
          matchType: 'name_and_size',
        });
      }
    }

    return duplicates;
  },
};
