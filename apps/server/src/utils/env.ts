// Simple environment config loader
import * as fs from 'fs';
import * as path from 'path';

export interface EnvConfig {
  DATABASE_URL: string;
  PORT: number;
  HOST: string;
  MUSIC_DIRECTORIES: string[];
  JWT_SECRET: string;
  SPOTIFY_CLIENT_ID?: string | undefined;
  SPOTIFY_CLIENT_SECRET?: string | undefined;
}

const DEFAULT_CONFIG: EnvConfig = {
  DATABASE_URL: 'postgresql://nimusic:nimusic@localhost:5432/nimusic',
  PORT: 3000,
  HOST: '0.0.0.0',
  MUSIC_DIRECTORIES: [],
  JWT_SECRET: 'super-secret-default-key-change-in-production',
};

let currentConfig: EnvConfig | null = null;

export function loadEnv(): EnvConfig {
  if (currentConfig) {
    return currentConfig;
  }

  // Load from .env file if it exists in the root of the project
  const envPath = path.resolve(process.cwd(), '../../.env');
  
  if (fs.existsSync(envPath)) {
    const envContent = fs.readFileSync(envPath, 'utf8');
    envContent.split('\n').forEach(line => {
      const match = line.match(/^\s*([\w.-]+)\s*=\s*(.*)?\s*$/);
      if (match) {
        const key = match[1];
        let value = match[2] || '';
        if (value.startsWith('"') && value.endsWith('"')) {
          value = value.substring(1, value.length - 1);
        }
        if (key) {
          process.env[key] = value;
        }
      }
    });
  }

  currentConfig = {
    DATABASE_URL: process.env['DATABASE_URL'] || DEFAULT_CONFIG.DATABASE_URL,
    PORT: process.env['PORT'] ? parseInt(process.env['PORT'], 10) : DEFAULT_CONFIG.PORT,
    HOST: process.env['HOST'] || DEFAULT_CONFIG.HOST,
    MUSIC_DIRECTORIES: process.env['MUSIC_DIRECTORIES']
      ? process.env['MUSIC_DIRECTORIES'].split(',').map(d => d.trim())
      : DEFAULT_CONFIG.MUSIC_DIRECTORIES,
    JWT_SECRET: process.env['JWT_SECRET'] || DEFAULT_CONFIG.JWT_SECRET,
    SPOTIFY_CLIENT_ID: process.env['SPOTIFY_CLIENT_ID'] || undefined,
    SPOTIFY_CLIENT_SECRET: process.env['SPOTIFY_CLIENT_SECRET'] || undefined,
  };

  return currentConfig!;
}

export const env = loadEnv();
