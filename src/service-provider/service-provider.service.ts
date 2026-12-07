
import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service.js';
import { Prisma } from '../../generated/prisma/client.js';
import { CreateServiceProviderDto } from './dto/create-service-provider.dto.js';
import { UpdateServiceProviderDto } from './dto/update-service-provider.dto.js';

@Injectable()
export class ServiceProviderService {
  constructor(private readonly prisma: PrismaService) {}

  // CREATE SERVICE PROVIDER
  async create(dto: CreateServiceProviderDto) {
    const serviceProvider = await this.prisma.serviceProvider.create({
      data: {
        name: dto.name,
        description: dto.description,
        speed: dto.speed,
        pricePerMonth: new Prisma.Decimal(dto.pricePerMonth),
        isActive: dto.isActive ?? true,
      },
    });

    return {
      message: 'Paket layanan berhasil ditambahkan',
      data: serviceProvider,
    };
  }

  
  // ADMIN: Semua paket
  // CUSTOMER: Hanya paket aktif
  async findAll(role: string) {
    const serviceProviders = await this.prisma.serviceProvider.findMany({
      where:
        role === 'ADMIN'
          ? {}
          : {
              isActive: true,
            },
      orderBy: {
        pricePerMonth: 'asc',
      },
    });

    return {
      message: 'Daftar paket layanan berhasil diambil',
      data: serviceProviders,
    };
  }

  // ADMIN: Semua paket
  // CUSTOMER: Hanya paket aktif
  async findOne(id: string, role: string) {
    const serviceProvider = await this.prisma.serviceProvider.findFirst({
      where: {
        id,
        ...(role === 'ADMIN' ? {} : { isActive: true }),
      },
    });

    if (!serviceProvider) {
      throw new NotFoundException(
        'Paket layanan tidak ditemukan atau tidak aktif',
      );
    }

    return {
      message: 'Detail paket layanan berhasil diambil',
      data: serviceProvider,
    };
  }

  // UPDATE SERVICE PROVIDER
  async update(id: string, dto: UpdateServiceProviderDto) {
    const existingService = await this.prisma.serviceProvider.findUnique({
      where: { id },
    });

    if (!existingService) {
      throw new NotFoundException('Paket layanan tidak ditemukan');
    }

    const data: Prisma.ServiceProviderUpdateInput = {};

    if (dto.name !== undefined) {
      data.name = dto.name;
    }

    if (dto.description !== undefined) {
      data.description = dto.description;
    }

    if (dto.speed !== undefined) {
      data.speed = dto.speed;
    }

    if (dto.pricePerMonth !== undefined) {
      data.pricePerMonth = new Prisma.Decimal(dto.pricePerMonth);
    }

    if (dto.isActive !== undefined) {
      data.isActive = dto.isActive;
    }

    const updatedService = await this.prisma.serviceProvider.update({
      where: { id },
      data,
    });

    return {
      message: 'Paket layanan berhasil diperbarui',
      data: updatedService,
    };
  }

  async findActive() {
  return this.prisma.serviceProvider.findMany({
    where: {
      isActive: true,
    },
  });
}

  // DELETE SERVICE PROVIDER
  async remove(id: string) {
    const existingService = await this.prisma.serviceProvider.findUnique({
      where: { id },
    });

    if (!existingService) {
      throw new NotFoundException('Paket layanan tidak ditemukan');
    }

    try {
      await this.prisma.serviceProvider.delete({
        where: { id },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2003'
      ) {
        throw new ConflictException(
          'Paket layanan tidak dapat dihapus karena masih digunakan oleh subscription',
        );
      }

      throw error;
    }

    return {
      message: 'Paket layanan berhasil dihapus',
    };
  }
}
