// `npm run dev`: starts Next.js on all network interfaces so phones in the same Wi-Fi can join,
// and prints the addresses to open.
import { spawn } from 'node:child_process';
import { networkInterfaces } from 'node:os';
import { createRequire } from 'node:module';

const nextBin = createRequire(import.meta.url).resolve('next/dist/bin/next');

const port = process.env.PORT || '3000';
const lan = Object.values(networkInterfaces())
  .flat()
  .filter((n) => n && n.family === 'IPv4' && !n.internal && !n.address.startsWith('169.254.'))
  .map((n) => n.address);

const line = '-'.repeat(52);
console.log(`\n${line}\n  Fun Bit is starting\n`);
console.log(`  On this computer:  http://localhost:${port}`);
for (const ip of lan) console.log(`  On phones (Wi-Fi): http://${ip}:${port}`);
if (!lan.length) console.log('  (No Wi-Fi address found. Phones cannot join right now.)');
console.log(`\n  If Windows asks, allow Node.js on Private networks.\n${line}\n`);

const child = spawn(process.execPath, [nextBin, 'dev', '-H', '0.0.0.0', '-p', port], { stdio: 'inherit' });
child.on('exit', (code) => process.exit(code ?? 0));
