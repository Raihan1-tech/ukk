import { Test, TestingModule } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import { AuthService } from './auth.service.js';
import { BcryptService } from '../bcrypt/bcrypt.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { UserRole } from '../generated/prisma/enums.js';

describe('AuthService', () => {
  let service: AuthService;
  const prisma = {
    users: {
      findFirst: vi.fn(),
    },
  };
  const bcrypt = {
    compare: vi.fn(),
  };
  const jwt = {
    sign: vi.fn(),
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: prisma },
        { provide: BcryptService, useValue: bcrypt },
        { provide: JwtService, useValue: jwt },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('compares the submitted password with the stored hash', async () => {
    prisma.users.findFirst.mockResolvedValue({
      id: 1,
      email: 'user@example.com',
      password: 'stored-hash',
      role: UserRole.CUSTOMER,
    });
    bcrypt.compare.mockResolvedValue(true);
    jwt.sign.mockReturnValue('signed-token');

    await service.login({
      email: 'user@example.com',
      password: 'plain-password',
    });

    expect(bcrypt.compare).toHaveBeenCalledWith(
      'plain-password',
      'stored-hash',
    );
  });
});
