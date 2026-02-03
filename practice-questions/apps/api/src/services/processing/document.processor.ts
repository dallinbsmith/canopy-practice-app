import { PrismaClient } from '@prisma/client';
import { getStorageService } from '../storage';
import { documentService } from '../documents';

const prisma = new PrismaClient();
const storage = getStorageService();

export interface ProcessingResult {
  extractedText?: string;
  category?: string;
  extractedFields?: Record<string, any>;
  confidence?: number;
}

const DOCUMENT_CATEGORIES = [
  'tax_return',
  'w2',
  '1099',
  'bank_statement',
  'invoice',
  'receipt',
  'contract',
  'correspondence',
  'financial_statement',
  'payroll',
  'other',
] as const;

const EXTRACTION_PATTERNS: Record<string, RegExp[]> = {
  tax_return: [/form\s*1040/i, /tax\s*return/i, /irs/i],
  w2: [/w-?2/i, /wage\s*and\s*tax/i],
  '1099': [/1099/i, /miscellaneous\s*income/i],
  bank_statement: [/bank\s*statement/i, /account\s*summary/i, /beginning\s*balance/i],
  invoice: [/invoice/i, /bill\s*to/i, /amount\s*due/i],
  receipt: [/receipt/i, /thank\s*you\s*for/i, /total/i],
  contract: [/agreement/i, /contract/i, /parties/i, /hereby/i],
  financial_statement: [/balance\s*sheet/i, /income\s*statement/i, /cash\s*flow/i],
  payroll: [/payroll/i, /pay\s*stub/i, /gross\s*pay/i],
};

const FIELD_EXTRACTORS: Record<string, (text: string) => Record<string, any>> = {
  tax_return: (text) => {
    const fields: Record<string, any> = {};
    const yearMatch = text.match(/tax\s*year\s*:?\s*(\d{4})/i);
    if (yearMatch) fields.taxYear = yearMatch[1];

    const ssnMatch = text.match(/\d{3}-\d{2}-\d{4}/);
    if (ssnMatch) fields.ssn = ssnMatch[0];

    const agiMatch = text.match(/adjusted\s*gross\s*income[:\s]*\$?([\d,]+)/i);
    if (agiMatch) fields.agi = parseFloat(agiMatch[1].replace(/,/g, ''));

    return fields;
  },

  w2: (text) => {
    const fields: Record<string, any> = {};
    const wagesMatch = text.match(/wages[:\s]*\$?([\d,]+\.?\d*)/i);
    if (wagesMatch) fields.wages = parseFloat(wagesMatch[1].replace(/,/g, ''));

    const fedWithheldMatch = text.match(/federal\s*tax\s*withheld[:\s]*\$?([\d,]+\.?\d*)/i);
    if (fedWithheldMatch) fields.federalWithheld = parseFloat(fedWithheldMatch[1].replace(/,/g, ''));

    const employerMatch = text.match(/employer[:\s]*([^\n]+)/i);
    if (employerMatch) fields.employerName = employerMatch[1].trim();

    return fields;
  },

  invoice: (text) => {
    const fields: Record<string, any> = {};
    const invoiceNumMatch = text.match(/invoice\s*#?\s*:?\s*(\w+)/i);
    if (invoiceNumMatch) fields.invoiceNumber = invoiceNumMatch[1];

    const amountMatch = text.match(/total[:\s]*\$?([\d,]+\.?\d*)/i);
    if (amountMatch) fields.totalAmount = parseFloat(amountMatch[1].replace(/,/g, ''));

    const dateMatch = text.match(/date[:\s]*(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4})/i);
    if (dateMatch) fields.invoiceDate = dateMatch[1];

    const dueMatch = text.match(/due[:\s]*(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4})/i);
    if (dueMatch) fields.dueDate = dueMatch[1];

    return fields;
  },

  bank_statement: (text) => {
    const fields: Record<string, any> = {};
    const accountMatch = text.match(/account[:\s#]*(\d{4,})/i);
    if (accountMatch) fields.accountNumber = accountMatch[1];

    const beginBalanceMatch = text.match(/beginning\s*balance[:\s]*\$?([\d,]+\.?\d*)/i);
    if (beginBalanceMatch) fields.beginningBalance = parseFloat(beginBalanceMatch[1].replace(/,/g, ''));

    const endBalanceMatch = text.match(/ending\s*balance[:\s]*\$?([\d,]+\.?\d*)/i);
    if (endBalanceMatch) fields.endingBalance = parseFloat(endBalanceMatch[1].replace(/,/g, ''));

    return fields;
  },
};

export const documentProcessor = {
  processDocument: async (documentId: string): Promise<ProcessingResult> => {
    const document = await prisma.document.findUnique({
      where: { id: documentId },
    });

    if (!document) {
      throw new Error('Document not found');
    }

    await prisma.document.update({
      where: { id: documentId },
      data: { status: 'processing' },
    });

    try {
      let extractedText = '';

      if (document.mimeType.startsWith('text/') || document.mimeType === 'application/json') {
        const buffer = await storage.download(document.storageKey);
        extractedText = buffer.toString('utf-8');
      } else if (document.mimeType === 'application/pdf') {
        extractedText = await documentProcessor.extractTextFromPdf(document.storageKey);
      } else if (document.mimeType.startsWith('image/')) {
        extractedText = await documentProcessor.performOcr(document.storageKey);
      }

      const category = documentProcessor.classifyDocument(extractedText, document.name);

      const extractedFields = documentProcessor.extractFields(extractedText, category);

      await documentService.updateExtractedData(documentId, {
        extractedText: extractedText.substring(0, 50000),
        category,
        extractedFields,
      });

      return { extractedText, category, extractedFields };
    } catch (error) {
      await prisma.document.update({
        where: { id: documentId },
        data: { status: 'failed' },
      });
      throw error;
    }
  },

  extractTextFromPdf: async (storageKey: string): Promise<string> => {
    // In production, integrate with a PDF extraction service like:
    // - AWS Textract
    // - Google Cloud Vision
    // - pdf-parse library
    // For now, return placeholder
    return `[PDF content from ${storageKey}]`;
  },

  performOcr: async (storageKey: string): Promise<string> => {
    // In production, integrate with OCR service like:
    // - AWS Textract
    // - Google Cloud Vision
    // - Tesseract.js
    // For now, return placeholder
    return `[OCR content from ${storageKey}]`;
  },

  classifyDocument: (text: string, fileName: string): string => {
    const combined = `${fileName} ${text}`.toLowerCase();

    let bestCategory = 'other';
    let bestScore = 0;

    for (const [category, patterns] of Object.entries(EXTRACTION_PATTERNS)) {
      let score = 0;
      for (const pattern of patterns) {
        if (pattern.test(combined)) {
          score += 1;
        }
      }
      if (score > bestScore) {
        bestScore = score;
        bestCategory = category;
      }
    }

    return bestCategory;
  },

  extractFields: (text: string, category: string): Record<string, any> => {
    const extractor = FIELD_EXTRACTORS[category];
    if (!extractor) return {};
    return extractor(text);
  },

  generateThumbnail: async (storageKey: string, mimeType: string): Promise<string | null> => {
    // In production, generate thumbnail using:
    // - Sharp for images
    // - pdf-image for PDFs
    // Return S3 key for thumbnail
    return null;
  },
};

export const processNextJob = async (): Promise<boolean> => {
  const job = await prisma.documentProcessingJob.findFirst({
    where: { status: 'pending' },
    orderBy: [{ priority: 'desc' }, { createdAt: 'asc' }],
  });

  if (!job) return false;

  await prisma.documentProcessingJob.update({
    where: { id: job.id },
    data: { status: 'processing', startedAt: new Date() },
  });

  try {
    const result = await documentProcessor.processDocument(job.documentId);

    await prisma.documentProcessingJob.update({
      where: { id: job.id },
      data: {
        status: 'completed',
        completedAt: new Date(),
        result: result as any,
      },
    });

    return true;
  } catch (error) {
    await prisma.documentProcessingJob.update({
      where: { id: job.id },
      data: {
        status: 'failed',
        completedAt: new Date(),
        error: error instanceof Error ? error.message : 'Unknown error',
        attempts: { increment: 1 },
      },
    });

    return true;
  }
};

export const startProcessingWorker = (intervalMs = 5000): NodeJS.Timeout => {
  const processLoop = async () => {
    try {
      const hasJob = await processNextJob();
      if (hasJob) {
        setImmediate(processLoop);
      }
    } catch (error) {
      console.error('Processing worker error:', error);
    }
  };

  return setInterval(processLoop, intervalMs);
};
