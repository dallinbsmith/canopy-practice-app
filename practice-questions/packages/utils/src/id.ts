const ALPHABET = '0123456789abcdefghijklmnopqrstuvwxyz';

const getRandomBytes = (length: number): Uint8Array => {
  if (typeof globalThis.crypto !== 'undefined' && globalThis.crypto.getRandomValues) {
    return globalThis.crypto.getRandomValues(new Uint8Array(length));
  }
  const bytes = new Uint8Array(length);
  for (let i = 0; i < length; i++) {
    bytes[i] = Math.floor(Math.random() * 256);
  }
  return bytes;
};

export const generateId = (length = 21): string => {
  const bytes = getRandomBytes(length);
  let id = '';

  for (let i = 0; i < length; i++) {
    id += ALPHABET[bytes[i] % ALPHABET.length];
  }

  return id;
};

export const generatePrefixedId = (prefix: string, length = 16): string => {
  return `${prefix}_${generateId(length)}`;
};

export const ID_PREFIXES = {
  firm: 'firm',
  user: 'user',
  client: 'cli',
  document: 'doc',
  folder: 'fld',
  task: 'tsk',
  project: 'prj',
  timeEntry: 'tim',
  invoice: 'inv',
  payment: 'pay',
  engagement: 'eng',
  proposal: 'prp',
  workflow: 'wfl',
  template: 'tpl',
  notification: 'ntf',
  secureLink: 'slk',
} as const;

export type IdPrefix = (typeof ID_PREFIXES)[keyof typeof ID_PREFIXES];

export const createIdGenerator = (prefix: IdPrefix) => () => generatePrefixedId(prefix);

export const firmId = createIdGenerator(ID_PREFIXES.firm);
export const userId = createIdGenerator(ID_PREFIXES.user);
export const clientId = createIdGenerator(ID_PREFIXES.client);
export const documentId = createIdGenerator(ID_PREFIXES.document);
export const folderId = createIdGenerator(ID_PREFIXES.folder);
export const taskId = createIdGenerator(ID_PREFIXES.task);
export const projectId = createIdGenerator(ID_PREFIXES.project);
export const timeEntryId = createIdGenerator(ID_PREFIXES.timeEntry);
export const invoiceId = createIdGenerator(ID_PREFIXES.invoice);
export const paymentId = createIdGenerator(ID_PREFIXES.payment);
export const engagementId = createIdGenerator(ID_PREFIXES.engagement);
export const proposalId = createIdGenerator(ID_PREFIXES.proposal);
export const workflowId = createIdGenerator(ID_PREFIXES.workflow);
export const templateId = createIdGenerator(ID_PREFIXES.template);
export const notificationId = createIdGenerator(ID_PREFIXES.notification);
export const secureLinkId = createIdGenerator(ID_PREFIXES.secureLink);

export const extractPrefix = (id: string): string | null => {
  const match = id.match(/^([a-z]+)_/);
  return match ? match[1] : null;
};

export const isValidId = (id: string, expectedPrefix?: IdPrefix): boolean => {
  if (!id || typeof id !== 'string') return false;

  const prefix = extractPrefix(id);
  if (!prefix) return false;

  if (expectedPrefix && prefix !== expectedPrefix) return false;

  const prefixValues = Object.values(ID_PREFIXES);
  return prefixValues.includes(prefix as IdPrefix);
};

export const generateUploadKey = (firmId: string, filename: string): string => {
  const timestamp = Date.now();
  const random = generateId(8);
  const sanitized = filename.replace(/[^a-zA-Z0-9.-]/g, '_');

  return `${firmId}/${timestamp}-${random}-${sanitized}`;
};

export const generateSecureToken = (length = 32): string => {
  const bytes = getRandomBytes(length);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
};
