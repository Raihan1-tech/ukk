
import {
  Injectable,
  NotFoundException,
  ConflictException,
  UnauthorizedException,
  ForbiddenException,
} from '@nestjs/common';

import * as bcrypt from 'bcrypt';

import { PrismaService } from '../prisma/prisma.service.js';
import { UserRole } from '../generated/prisma/enums.js';

import { CreateUserDto } from './dto/create-user.dto.js';
import { UpdateUserDto } from './dto/update-user.dto.js';
import { UpdateMyAccountDto } from './dto/update-my-account.dto.js';
import { UpdateMyPasswordDto } from './dto/update-my-password.dto.js';

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
  ) {}

  // =====================================
  // HELPER: CHECK SELF SERVICE ROLE
  // =====================================

  private checkSelfServiceRole(role: string) {
    const allowedRoles = [
      'CUSTOMER',
      'SERVICE_PROVIDER',
    ];

    if (!allowedRoles.includes(role)) {
      throw new ForbiddenException(
        'Role tidak memiliki akses ke fitur ini',
      );
    }
  }

  // =====================================
  // CREATE USER
  // =====================================

  async create(createUserDto: CreateUserDto) {
    const existingUser = await this.prisma.users.findUnique({
      where: {
        email: createUserDto.email,
      },
    });

    if (existingUser) {
      throw new ConflictException(
        'Email sudah digunakan',
      );
    }

    const hashedPassword = await bcrypt.hash(
      createUserDto.password,
      10,
    );

    const user = await this.prisma.users.create({
      data: {
        name: createUserDto.name,
        email: createUserDto.email,
        password: hashedPassword,
        role: UserRole.CUSTOMER,
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    return {
      message: 'User berhasil dibuat',
      data: user,
    };
  }

  // =====================================
  // GET ALL USERS
  // =====================================

  async findAll() {
    const users = await this.prisma.users.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    return {
      message: 'Berhasil mengambil semua user',
      data: users,
    };
  }

  // =====================================
  // GET USER BY ID
  // =====================================

  async findOne(id: string) {
    const user = await this.prisma.users.findUnique({
      where: {
        id,
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    if (!user) {
      throw new NotFoundException(
        'User tidak ditemukan',
      );
    }

    return {
      message: 'Berhasil mengambil detail user',
      data: user,
    };
  }

  // =====================================
  // UPDATE USER BY ADMIN
  // =====================================

  async update(
    id: string,
    updateUserDto: UpdateUserDto,
  ) {
    await this.findOne(id);

    const data = {
      ...updateUserDto,
      ...(updateUserDto.password && {
        password: await bcrypt.hash(
          updateUserDto.password,
          10,
        ),
      }),
    };

    try {
      const updatedUser = await this.prisma.users.update({
        where: {
          id,
        },
        data,
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          createdAt: true,
          updatedAt: true,
        },
      });

      return {
        message: 'User berhasil diperbarui',
        data: updatedUser,
      };
    } catch (error) {
      if (this.isPrismaUniqueError(error)) {
        throw new ConflictException(
          'Email sudah digunakan',
        );
      }

      throw error;
    }
  }

  // =====================================
  // DELETE USER
  // =====================================

  async remove(id: string) {
    await this.findOne(id);

    await this.prisma.users.delete({
      where: {
        id,
      },
    });

    return {
      message: 'User berhasil dihapus',
    };
  }

  // =====================================
  // GET MY ACCOUNT
  // CUSTOMER / SERVICE PROVIDER
  // =====================================

  async getMyAccount(userId: string) {
    const user = await this.prisma.users.findUnique({
      where: {
        id: userId,
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    if (!user) {
      throw new NotFoundException(
        'User tidak ditemukan',
      );
    }

    this.checkSelfServiceRole(user.role);

    return {
      message: 'Berhasil mengambil detail akun',
      data: user,
    };
  }

  // =====================================
  // UPDATE MY ACCOUNT
  // CUSTOMER / SERVICE PROVIDER
  // =====================================

  async updateMyAccount(
    userId: string,
    dto: UpdateMyAccountDto,
  ) {
    const user = await this.prisma.users.findUnique({
      where: {
        id: userId,
      },
    });

    if (!user) {
      throw new NotFoundException(
        'User tidak ditemukan',
      );
    }

    this.checkSelfServiceRole(user.role);

    try {
      const updatedUser = await this.prisma.users.update({
        where: {
          id: userId,
        },
        data: {
          ...(dto.name !== undefined && {
            name: dto.name,
          }),

          ...(dto.email !== undefined && {
            email: dto.email,
          }),
        },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          createdAt: true,
          updatedAt: true,
        },
      });

      return {
        message: 'Akun berhasil diperbarui',
        data: updatedUser,
      };
    } catch (error) {
      if (this.isPrismaUniqueError(error)) {
        throw new ConflictException(
          'Email sudah digunakan oleh akun lain',
        );
      }

      throw error;
    }
  }

  // =====================================
  // UPDATE MY PASSWORD
  // CUSTOMER / SERVICE PROVIDER
  // =====================================

  async updateMyPassword(
    userId: string,
    dto: UpdateMyPasswordDto,
  ) {
    const user = await this.prisma.users.findUnique({
      where: {
        id: userId,
      },
    });

    if (!user) {
      throw new NotFoundException(
        'User tidak ditemukan',
      );
    }

    this.checkSelfServiceRole(user.role);

    const passwordMatch = await bcrypt.compare(
      dto.oldPassword,
      user.password,
    );

    if (!passwordMatch) {
      throw new UnauthorizedException(
        'Password lama tidak sesuai',
      );
    }

    const hashedPassword = await bcrypt.hash(
      dto.newPassword,
      10,
    );

    await this.prisma.users.update({
      where: {
        id: userId,
      },
      data: {
        password: hashedPassword,
      },
    });

    return {
      message: 'Password berhasil diperbarui',
    };
  }


  // HELPER: PRISMA UNIQUE ERROR
 

  private isPrismaUniqueError(error: unknown): boolean {
    return (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      error.code === 'P2002'
    );
  }
  // DELETE MY ACCOUNT
async removeMyAccount(userId: string) {
  // Cari user berdasarkan ID dari JWT
  const user = await this.prisma.users.findUnique({
    where: {
      id: userId,
    },
    include: {
      subscriptions: true,
    },
  });

  if (!user) {
    throw new NotFoundException('User tidak ditemukan');
  }

  // Cegah penghapusan jika masih memiliki riwayat subscription
  if (user.subscriptions.length > 0) {
    throw new ConflictException(
      'Akun tidak dapat dihapus karena masih memiliki riwayat subscription',
    );
  }

  // Hapus akun
  return this.prisma.users.delete({
    where: {
      id: userId,
    },
    select: {
      id: true,
      name: true,
      email: true,
    },
  });
}
}
