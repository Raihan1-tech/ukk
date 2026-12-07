
import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service.js';

import { CreateSubscriptionDto } from './dto/create-subscription.dto.js';
import { UpdateSubscriptionStatusDto } from './dto/update-subscription-status.dto.js';

import { SubscriptionStatus } from '../../generated/prisma/client.js';

@Injectable()
export class SubscriptionService {
  constructor(private readonly prisma: PrismaService) {}

  // =====================================
  // CREATE SUBSCRIPTION
  // =====================================
  async create(
    userId: string,
    createSubscriptionDto: CreateSubscriptionDto,
  ) {
    const { serviceProviderId } = createSubscriptionDto;

    // Periksa apakah user tersedia
    const user = await this.prisma.users.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new NotFoundException('User tidak ditemukan');
    }

    // Periksa apakah service provider tersedia
    const serviceProvider =
      await this.prisma.serviceProvider.findUnique({
        where: { id: serviceProviderId },
      });

    if (!serviceProvider) {
      throw new NotFoundException(
        'Service provider tidak ditemukan',
      );
    }

    // Periksa apakah layanan masih aktif
    if (!serviceProvider.isActive) {
      throw new BadRequestException(
        'Service provider sedang tidak aktif',
      );
    }

    // Periksa subscription aktif yang sama
    const existingSubscription =
      await this.prisma.subscription.findFirst({
        where: {
          userId,
          serviceProviderId,
          status: SubscriptionStatus.ACTIVE,
        },
      });

    if (existingSubscription) {
      throw new ConflictException(
        'Kamu sudah memiliki subscription aktif untuk layanan ini',
      );
    }

    // Buat subscription
    return this.prisma.subscription.create({
      data: {
        users: {
          connect: { id: userId },
        },
        serviceProvider: {
          connect: { id: serviceProviderId },
        },
        status: SubscriptionStatus.ACTIVE,
      },
      include: {
        users: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        serviceProvider: true,
        billings: true,
      },
    });
  }

  // =====================================
  // GET ALL SUBSCRIPTIONS
  // ADMIN: Semua data
  // CUSTOMER: Data miliknya sendiri
  // =====================================
  async findAll(userId?: string) {
    return this.prisma.subscription.findMany({
      where: userId ? { userId } : {},
      include: {
        users: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        serviceProvider: true,
        billings: true,
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  // =====================================
  // GET MY SUBSCRIPTIONS
  // =====================================
  async findMy(userId: string) {
    return this.prisma.subscription.findMany({
      where: {
        userId,
      },
      include: {
        serviceProvider: true,
        billings: true,
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  // =====================================
  // GET SUBSCRIPTION BY ID
  // =====================================
  async findOne(id: string) {
    const subscription =
      await this.prisma.subscription.findUnique({
        where: { id },
        include: {
          users: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
          serviceProvider: true,
          billings: true,
        },
      });

    if (!subscription) {
      throw new NotFoundException(
        'Subscription tidak ditemukan',
      );
    }

    return subscription;
  }

  // =====================================
  // CANCEL SUBSCRIPTION
  // =====================================
  async cancel(id: string, userId: string) {
    const subscription =
      await this.prisma.subscription.findUnique({
        where: { id },
      });

    if (!subscription) {
      throw new NotFoundException(
        'Subscription tidak ditemukan',
      );
    }

    // Pastikan subscription milik customer
    if (subscription.userId !== userId) {
      throw new BadRequestException(
        'Kamu tidak memiliki akses ke subscription ini',
      );
    }

    // Periksa status
    if (subscription.status !== SubscriptionStatus.ACTIVE) {
      throw new BadRequestException(
        'Subscription tidak dalam status aktif',
      );
    }

    return this.prisma.subscription.update({
      where: { id },
      data: {
        status: SubscriptionStatus.INACTIVE,
      },
      include: {
        users: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        serviceProvider: true,
        billings: true,
      },
    });
  }

  // =====================================
  // UPDATE SUBSCRIPTION STATUS
  // ADMIN
  // =====================================
  async updateStatus(
    id: string,
    updateSubscriptionStatusDto: UpdateSubscriptionStatusDto,
  ) {
    const subscription =
      await this.prisma.subscription.findUnique({
        where: { id },
      });

    if (!subscription) {
      throw new NotFoundException(
        'Subscription tidak ditemukan',
      );
    }

    return this.prisma.subscription.update({
      where: { id },
      data: {
        status: updateSubscriptionStatusDto.status,
      },
      include: {
        users: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        serviceProvider: true,
        billings: true,
      },
    });
  }

  // =====================================
  // DELETE SUBSCRIPTION
  // ADMIN
  // =====================================
  async remove(id: string) {
    const subscription =
      await this.prisma.subscription.findUnique({
        where: { id },
      });

    if (!subscription) {
      throw new NotFoundException(
        'Subscription tidak ditemukan',
      );
    }

    return this.prisma.subscription.delete({
      where: { id },
    });
  }
}
