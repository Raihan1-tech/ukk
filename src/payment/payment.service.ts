import {
  Injectable,
  NotFoundException,
  ConflictException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';

import { randomUUID } from 'crypto';

import { PrismaService } from '../prisma/prisma.service.js';

import {
  PaymentStatus,
  BillingStatus,
} from '../../generated/prisma/client.js';

import { RejectPaymentDto } from './dto/reject-payment.dto.js';
import { SupabaseStorageService } from '../supabase-storage/supabase-storage.service.js';

@Injectable()
export class PaymentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: SupabaseStorageService,
  ) {}

  // CUSTOMER: Upload bukti pembayaran
  async uploadProof(
    billingId: string,
    userId: string,
    file: Express.Multer.File,
  ) {
    if (!file?.buffer?.length) {
      throw new BadRequestException(
        'File bukti pembayaran wajib diunggah',
      );
    }

    const billing = await this.prisma.billing.findUnique({
      where: {
        id: billingId,
      },
      include: {
        subscription: true,
        payment: true,
      },
    });

    if (!billing) {
      throw new NotFoundException(
        'Tagihan tidak ditemukan',
      );
    }

    // Pastikan tagihan milik customer yang login
    if (billing.subscription.userId !== userId) {
      throw new ForbiddenException(
        'Anda tidak memiliki akses ke tagihan ini',
      );
    }

    // Tagihan harus UNPAID
    if (billing.status !== BillingStatus.UNPAID) {
      throw new ConflictException(
        'Tagihan tidak dapat dibayar pada status saat ini',
      );
    }

    // Jika sudah pernah upload, hanya pembayaran REJECTED
    // yang boleh upload ulang
    if (
      billing.payment &&
      billing.payment.status !== PaymentStatus.REJECTED
    ) {
      throw new ConflictException(
        'Pembayaran sudah dikirim atau sudah disetujui',
      );
    }

    // Tentukan ekstensi file
    const extensionMap: Record<string, string> = {
      'image/jpeg': 'jpg',
      'image/png': 'png',
      'image/webp': 'webp',
      'application/pdf': 'pdf',
    };

    const extension = extensionMap[file.mimetype];

    if (!extension) {
      throw new BadRequestException(
        'Format file harus JPG, PNG, WEBP, atau PDF',
      );
    }

    // Buat path unik untuk file
    const objectPath =
      `payments/${billingId}/${randomUUID()}.${extension}`;

    // Simpan path file lama untuk dihapus setelah upload ulang
    const oldFilePath = billing.payment?.paymentProof;

    // Upload file ke Supabase Storage
    const uploadedFile = await this.storage.uploadFile(
      file,
      objectPath,
      {
        upsert: false,
      },
    );

    try {
      // Simpan Payment dan ubah Billing dalam satu transaksi
      const payment = await this.prisma.$transaction(
        async (tx) => {
          let result;

          if (billing.payment) {
            // Upload ulang setelah pembayaran ditolak
            result = await tx.payment.update({
              where: {
                id: billing.payment.id,
              },
              data: {
                paymentProof: uploadedFile.path,
                status: PaymentStatus.PENDING,
                verifiedBy: null,
                verifiedAt: null,
                rejectionNote: null,
              },
            });
          } else {
            // Upload pertama kali
            result = await tx.payment.create({
              data: {
                billingId,
                paymentProof: uploadedFile.path,
                status: PaymentStatus.PENDING,
              },
            });
          }

          await tx.billing.update({
            where: {
              id: billingId,
            },
            data: {
              status: BillingStatus.WAITING_VERIFICATION,
            },
          });

          return result;
        },
      );

      // Hapus file lama setelah transaksi berhasil
      if (oldFilePath) {
        try {
          await this.storage.deleteFile(oldFilePath);
        } catch {
          // Kegagalan menghapus file lama tidak membatalkan upload baru.
          // File lama dapat dibersihkan secara terpisah.
        }
      }

      // Buat signed URL untuk melihat bukti pembayaran
      const proofUrl = await this.storage.createSignedUrl(
        payment.paymentProof,
        600,
      );

      return {
        message: 'Bukti pembayaran berhasil diunggah',
        payment: {
          ...payment,
          proofUrl,
        },
      };
    } catch (error) {
      // Jika transaksi gagal, hapus file baru
      try {
        await this.storage.deleteFile(uploadedFile.path);
      } catch {
        // Abaikan kegagalan cleanup agar error utama tetap terlihat.
      }

      throw error;
    }
  }

  // ADMIN: Melihat daftar pembayaran menunggu verifikasi
  async findPending() {
    const payments = await this.prisma.payment.findMany({
      where: {
        status: PaymentStatus.PENDING,
      },
      include: {
        billing: {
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
          },
        },
        verifier: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
      orderBy: {
        createdAt: 'asc',
      },
    });

    return Promise.all(
      payments.map(async (payment) => ({
        ...payment,
        proofUrl: await this.storage.createSignedUrl(
          payment.paymentProof,
          600,
        ),
      })),
    );
  }

  // ADMIN: Melihat detail pembayaran dan bukti
  async findOne(id: string) {
    const payment = await this.prisma.payment.findUnique({
      where: {
        id,
      },
      include: {
        billing: {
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
          },
        },
        verifier: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    });

    if (!payment) {
      throw new NotFoundException(
        'Pembayaran tidak ditemukan',
      );
    }

    const proofUrl = await this.storage.createSignedUrl(
      payment.paymentProof,
      600,
    );

    return {
      ...payment,
      proofUrl,
    };
  }

  // ADMIN: Menyetujui pembayaran
  async approve(
    id: string,
    adminId: string,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const payment = await tx.payment.findUnique({
        where: {
          id,
        },
      });

      if (!payment) {
        throw new NotFoundException(
          'Pembayaran tidak ditemukan',
        );
      }

      if (payment.status !== PaymentStatus.PENDING) {
        throw new ConflictException(
          'Hanya pembayaran yang menunggu verifikasi yang dapat disetujui',
        );
      }

      const updatedPayment = await tx.payment.update({
  where: { id },
  data: {
    status: 'APPROVED',
    verifier: {
      connect: {
        id: adminId,
      },
    },
    verifiedAt: new Date(),
    rejectionNote: null,
  },
});

      await tx.billing.update({
        where: {
          id: payment.billingId,
        },
        data: {
          status: BillingStatus.PAID,
        },
      });

      return {
        message: 'Pembayaran berhasil disetujui',
        payment: updatedPayment,
      };
    });
  }

  // ADMIN: Menolak pembayaran
  async reject(
    id: string,
    adminId: string,
    rejectPaymentDto: RejectPaymentDto,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const payment = await tx.payment.findUnique({
        where: {
          id,
        },
      });

      if (!payment) {
        throw new NotFoundException(
          'Pembayaran tidak ditemukan',
        );
      }

      if (payment.status !== PaymentStatus.PENDING) {
        throw new ConflictException(
          'Hanya pembayaran yang menunggu verifikasi yang dapat ditolak',
        );
      }

      const updatedPayment = await tx.payment.update({
        where: {
          id,
        },
        data: {
          status: PaymentStatus.REJECTED,
          verifiedBy: adminId,
          verifiedAt: new Date(),
          rejectionNote: rejectPaymentDto.rejectionNote,
        },
      });

      await tx.billing.update({
        where: {
          id: payment.billingId,
        },
        data: {
          status: BillingStatus.UNPAID,
        },
      });

      return {
        message: 'Pembayaran berhasil ditolak',
        payment: updatedPayment,
      };
    });
  }
}