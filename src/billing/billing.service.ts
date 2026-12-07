import {
  Injectable,
  NotFoundException,
  ConflictException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service.js';

import { CreateBillingDto } from './dto/create-billing.dto.js';
import { UpdateBillingDto } from './dto/update-billing.dto.js';

import {
  BillingStatus,
  UserRole,
  Prisma,
} from '../../generated/prisma/client.js';

@Injectable()
export class BillingService {
  constructor(private readonly prisma: PrismaService) {}

  // Membuat tanggal jatuh tempo berdasarkan periode tagihan
  private createDueDate(
    year: number,
    month: number,
    day: number,
  ): Date {
    const lastDay = new Date(
      Date.UTC(year, month, 0),
    ).getUTCDate();

    if (day > lastDay) {
      throw new BadRequestException(
        `Tanggal jatuh tempo tidak valid. Bulan ${month} hanya memiliki ${lastDay} hari`,
      );
    }

    return new Date(
      Date.UTC(year, month - 1, day),
    );
  }

  // CREATE BILLING - ADMIN
  async create(createBillingDto: CreateBillingDto) {
    const {
      subscriptionId,
      periodMonth,
      periodYear,
      dueDay,
    } = createBillingDto;

    // Cari subscription beserta layanan
    const subscription =
      await this.prisma.subscription.findUnique({
        where: {
          id: subscriptionId,
        },
        include: {
          serviceProvider: true,
          users: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
        },
      });

    if (!subscription) {
      throw new NotFoundException(
        'Subscription tidak ditemukan',
      );
    }

    // Tentukan tanggal jatuh tempo
    const dueDate = this.createDueDate(
      periodYear,
      periodMonth,
      dueDay,
    );

    // Cek apakah tagihan periode tersebut sudah ada
    const existingBilling =
      await this.prisma.billing.findFirst({
        where: {
          subscriptionId,
          periodMonth,
          periodYear,
        },
      });

    if (existingBilling) {
      throw new ConflictException(
        'Tagihan untuk subscription dan periode tersebut sudah ada',
      );
    }

    try {
      return await this.prisma.billing.create({
        data: {
          subscriptionId,
          periodMonth,
          periodYear,

          // Harga layanan diambil otomatis
          amount: new Prisma.Decimal(
            subscription.serviceProvider.pricePerMonth,
          ),

          dueDate,
          status: BillingStatus.UNPAID,
        },
        include: {
          subscription: {
            include: {
              users: {
                select: {
                  id: true,
                  name: true,
                  email: true,
                },
              },
              serviceProvider: true,
            },
          },
          payment: true,
        },
      });
    } catch (error: any) {
      // Menangani request bersamaan yang membuat tagihan duplikat
      if (error.code === 'P2002') {
        throw new ConflictException(
          'Tagihan untuk subscription dan periode tersebut sudah ada',
        );
      }

      throw error;
    }
  }

  // READ ALL BILLING
  // ADMIN: Semua tagihan
  // CUSTOMER: Hanya tagihan miliknya
  async findAll(userId: string, role: UserRole) {
    const where =
      role === UserRole.ADMIN
        ? {}
        : {
            subscription: {
              is: {
                userId,
              },
            },
          };

    return this.prisma.billing.findMany({
      where,
      include: {
        subscription: {
          include: {
            users: {
              select: {
                id: true,
                name: true,
                email: true,
              },
            },
            serviceProvider: true,
          },
        },
        payment: true,
      },
      orderBy: [
        {
          periodYear: 'desc',
        },
        {
          periodMonth: 'desc',
        },
      ],
    });
  }

  // READ DETAIL BILLING
  // ADMIN: Semua detail
  // CUSTOMER: Detail miliknya sendiri
  async findOne(
    id: string,
    userId: string,
    role: UserRole,
  ) {
    const billing =
      await this.prisma.billing.findUnique({
        where: {
          id,
        },
        include: {
          subscription: {
            include: {
              users: {
                select: {
                  id: true,
                  name: true,
                  email: true,
                },
              },
              serviceProvider: true,
            },
          },
          payment: true,
        },
      });

    if (!billing) {
      throw new NotFoundException(
        'Tagihan tidak ditemukan',
      );
    }

    // Customer hanya boleh melihat tagihan miliknya
    if (
      role === UserRole.CUSTOMER &&
      billing.subscription.userId !== userId
    ) {
      throw new ForbiddenException(
        'Anda tidak memiliki akses ke tagihan ini',
      );
    }

    return billing;
  }

  // UPDATE BILLING - ADMIN
  async update(
    id: string,
    updateBillingDto: UpdateBillingDto,
  ) {
    const existingBilling =
      await this.prisma.billing.findUnique({
        where: {
          id,
        },
      });

    if (!existingBilling) {
      throw new NotFoundException(
        'Tagihan tidak ditemukan',
      );
    }

    const {
      subscriptionId,
      periodMonth,
      periodYear,
      amount,
      dueDay,
      status,
    } = updateBillingDto;

    // Jika subscriptionId diubah, pastikan subscription tersedia
    if (subscriptionId) {
      const subscription =
        await this.prisma.subscription.findUnique({
          where: {
            id: subscriptionId,
          },
        });

      if (!subscription) {
        throw new NotFoundException(
          'Subscription tidak ditemukan',
        );
      }
    }

    const finalMonth =
      periodMonth ?? existingBilling.periodMonth;

    const finalYear =
      periodYear ?? existingBilling.periodYear;

    const finalDay =
      dueDay ?? existingBilling.dueDate.getUTCDate();

    const dueDate =
      dueDay !== undefined ||
      periodMonth !== undefined ||
      periodYear !== undefined
        ? this.createDueDate(
            finalYear,
            finalMonth,
            finalDay,
          )
        : undefined;

    try {
      return await this.prisma.billing.update({
        where: {
          id,
        },
        data: {
          ...(subscriptionId && { subscriptionId }),
          ...(periodMonth !== undefined && { periodMonth }),
          ...(periodYear !== undefined && { periodYear }),
          ...(amount !== undefined && {
            amount: new Prisma.Decimal(amount),
          }),
          ...(dueDate && { dueDate }),
          ...(status && { status }),
        },
        include: {
          subscription: {
            include: {
              users: {
                select: {
                  id: true,
                  name: true,
                  email: true,
                },
              },
              serviceProvider: true,
            },
          },
          payment: true,
        },
      });
    } catch (error: any) {
      if (error.code === 'P2002') {
        throw new ConflictException(
          'Tagihan untuk subscription dan periode tersebut sudah ada',
        );
      }

      throw error;
    }
  }

  // DELETE BILLING - ADMIN
  async remove(id: string) {
    const billing =
      await this.prisma.billing.findUnique({
        where: {
          id,
        },
      });

    if (!billing) {
      throw new NotFoundException(
        'Tagihan tidak ditemukan',
      );
    }

    try {
      return await this.prisma.billing.delete({
        where: {
          id,
        },
      });
    } catch (error: any) {
      if (error.code === 'P2003') {
        throw new ConflictException(
          'Tagihan tidak dapat dihapus karena masih memiliki data pembayaran terkait',
        );
      }

      throw error;
    }
  }
  async findMy(userId: string) {
  return this.prisma.billing.findMany({
    where: {
      subscription: {
        userId: userId,
      },
    },
    include: {
      subscription: {
        include: {
          serviceProvider: true,
        },
      },
      payment: true,
    },
    orderBy: {
      createdAt: 'desc',
    },
  });
}
}