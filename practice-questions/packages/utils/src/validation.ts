export const isValidEmail = (email: string): boolean => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
};

export const isValidPhone = (phone: string): boolean => {
  const cleaned = phone.replace(/\D/g, '');
  return cleaned.length >= 10 && cleaned.length <= 15;
};

export const isValidUrl = (url: string): boolean => {
  try {
    new URL(url);
    return true;
  } catch {
    return false;
  }
};

export const isValidEIN = (ein: string): boolean => {
  const cleaned = ein.replace(/\D/g, '');
  return cleaned.length === 9;
};

export const isValidSSN = (ssn: string): boolean => {
  const cleaned = ssn.replace(/\D/g, '');
  return cleaned.length === 9;
};

export const isValidZipCode = (zip: string): boolean => {
  const zipRegex = /^\d{5}(-\d{4})?$/;
  return zipRegex.test(zip);
};

export const isStrongPassword = (password: string): {
  isValid: boolean;
  errors: string[];
} => {
  const errors: string[] = [];

  if (password.length < 8) {
    errors.push('Password must be at least 8 characters');
  }

  if (!/[A-Z]/.test(password)) {
    errors.push('Password must contain at least one uppercase letter');
  }

  if (!/[a-z]/.test(password)) {
    errors.push('Password must contain at least one lowercase letter');
  }

  if (!/\d/.test(password)) {
    errors.push('Password must contain at least one number');
  }

  if (!/[!@#$%^&*(),.?":{}|<>]/.test(password)) {
    errors.push('Password must contain at least one special character');
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
};

export const sanitizeFilename = (filename: string): string => {
  return filename
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, '')
    .replace(/\s+/g, '_')
    .slice(0, 255);
};

export const isValidMimeType = (
  mimeType: string,
  allowedTypes: string[]
): boolean => {
  return allowedTypes.some((allowed) => {
    if (allowed.endsWith('/*')) {
      const category = allowed.slice(0, -2);
      return mimeType.startsWith(category);
    }
    return mimeType === allowed;
  });
};

export const ALLOWED_DOCUMENT_TYPES = [
  'application/pdf',
  'image/*',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'text/plain',
  'text/csv',
];

export const MAX_FILE_SIZE = 100 * 1024 * 1024; // 100MB

export const validateFileUpload = (
  file: { name: string; size: number; type: string },
  options?: {
    maxSize?: number;
    allowedTypes?: string[];
  }
): { isValid: boolean; error?: string } => {
  const maxSize = options?.maxSize ?? MAX_FILE_SIZE;
  const allowedTypes = options?.allowedTypes ?? ALLOWED_DOCUMENT_TYPES;

  if (file.size > maxSize) {
    return {
      isValid: false,
      error: `File size exceeds maximum allowed size of ${maxSize / 1024 / 1024}MB`,
    };
  }

  if (!isValidMimeType(file.type, allowedTypes)) {
    return {
      isValid: false,
      error: 'File type is not allowed',
    };
  }

  const sanitized = sanitizeFilename(file.name);
  if (sanitized !== file.name) {
    return {
      isValid: false,
      error: 'Filename contains invalid characters',
    };
  }

  return { isValid: true };
};
