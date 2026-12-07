
import 'dotenv/config';

import { PrismaClient } from '../generated/prisma/client.js';
import { PrismaPg } from '@prisma/adapter-pg';
import * as bcrypt from 'bcrypt';

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error('DATABASE_URL tidak ditemukan');
}

const adapter = new PrismaPg({
  connectionString,
});

const prisma = new PrismaClient({
  adapter,
});

async function main() {
  // Data akun ADMIN
  const name = 'Administrator';
  const email = 'admin@gmail.com';
  const password = 'admin12345';

  // Hash password
  const hashedPassword = await bcrypt.hash(password, 10);

  // Create or update ADMIN
  const admin = await prisma.users.upsert({
    where: {
      email,
    },
    update: {
      role: 'ADMIN',
    },
    create: {
      name,
      email,
      password: hashedPassword,
      role: 'ADMIN',
    },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
    },
  });

  console.log('ADMIN berhasil disiapkan:');
  console.log(admin);
}

main()
  .catch((error) => {
    console.error('Seeding gagal:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
