import { z } from 'zod';

const configSchema = z.object({
  nodeEnv: z.enum(['development', 'production', 'test']).default('development'),
  port: z.coerce.number().default(3001),

  databaseUrl: z.string(),
  redisUrl: z.string().optional(),

  jwtSecret: z.string().min(32),
  jwtExpiresIn: z.string().default('1d'),
  jwtRefreshExpiresIn: z.string().default('7d'),

  awsAccessKeyId: z.string().optional(),
  awsSecretAccessKey: z.string().optional(),
  awsRegion: z.string().default('us-east-1'),
  awsS3Bucket: z.string().optional(),

  stripeSecretKey: z.string().optional(),
  stripeWebhookSecret: z.string().optional(),

  frontendUrl: z.string().default('http://localhost:5173'),
  portalUrl: z.string().default('http://localhost:5174'),

  openaiApiKey: z.string().optional(),
  anthropicApiKey: z.string().optional(),
});

const parseConfig = () => {
  const result = configSchema.safeParse({
    nodeEnv: process.env.NODE_ENV,
    port: process.env.PORT,

    databaseUrl: process.env.DATABASE_URL,
    redisUrl: process.env.REDIS_URL,

    jwtSecret: process.env.JWT_SECRET,
    jwtExpiresIn: process.env.JWT_EXPIRES_IN,
    jwtRefreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN,

    awsAccessKeyId: process.env.AWS_ACCESS_KEY_ID,
    awsSecretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    awsRegion: process.env.AWS_REGION,
    awsS3Bucket: process.env.AWS_S3_BUCKET,

    stripeSecretKey: process.env.STRIPE_SECRET_KEY,
    stripeWebhookSecret: process.env.STRIPE_WEBHOOK_SECRET,

    frontendUrl: process.env.FRONTEND_URL,
    portalUrl: process.env.PORTAL_URL,

    openaiApiKey: process.env.OPENAI_API_KEY,
    anthropicApiKey: process.env.ANTHROPIC_API_KEY,
  });

  if (!result.success) {
    console.error('Invalid configuration:', result.error.format());
    throw new Error('Invalid configuration');
  }

  return result.data;
};

const rawConfig = parseConfig();

export const config = {
  ...rawConfig,
  aws: {
    region: rawConfig.awsRegion,
    accessKeyId: rawConfig.awsAccessKeyId,
    secretAccessKey: rawConfig.awsSecretAccessKey,
    s3Bucket: rawConfig.awsS3Bucket || 'canopy-documents',
  },
};

export type Config = typeof config;
