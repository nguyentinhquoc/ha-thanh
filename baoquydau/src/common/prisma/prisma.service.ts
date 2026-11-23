import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { PrismaClient } from '../../generated/prisma/client.js';
import { env } from '../../config/env.js';
import { createDbAdapter } from './db-adapter.js';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleDestroy {
  constructor() {
    super({ adapter: createDbAdapter(env.DATABASE_URL) });
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}

/** Client dùng trong transaction (prisma.$transaction(async (tx) => ...)) */
export type PrismaTx = Parameters<Parameters<PrismaService['$transaction']>[0]>[0];
