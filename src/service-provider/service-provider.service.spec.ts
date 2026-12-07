import { Test, TestingModule } from '@nestjs/testing';
import { ServiceProviderService } from './service-provider.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

describe('ServiceProviderService', () => {
  let service: ServiceProviderService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ServiceProviderService,
        { provide: PrismaService, useValue: {} },
      ],
    }).compile();

    service = module.get<ServiceProviderService>(ServiceProviderService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
