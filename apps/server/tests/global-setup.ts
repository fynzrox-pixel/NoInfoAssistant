import { execSync } from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';

export async function setup(): Promise<void> {
  const dbPath = path.resolve(__dirname, '../prisma/test.db');
  if (fs.existsSync(dbPath)) fs.unlinkSync(dbPath);
  const schema = path.resolve(__dirname, '../prisma/schema.prisma');
  execSync(`node ${path.resolve(__dirname, '../../../node_modules/prisma/build/index.js')} db push --schema "${schema}" --skip-generate`, {
    env: { ...process.env, DATABASE_URL: 'file:./test.db' },
    cwd: path.resolve(__dirname, '..'),
    stdio: 'pipe',
  });
}
