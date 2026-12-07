
import {
  Controller,
  Post,
  Get,
  Patch,
  Param,
  Body,
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
  ParseUUIDPipe,
  BadRequestException,
} from '@nestjs/common';

import { FileInterceptor } from '@nestjs/platform-express';
import type { Request } from 'express';

import { PaymentService } from './payment.service.js';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';

import { RejectPaymentDto } from './dto/reject-payment.dto.js';

type AuthenticatedRequest = Request & {
  user: {
    userId: string;
    email: string;
    role: string;
  };
};

@Controller('payments')
@UseGuards(JwtAuthGuard, RolesGuard)
export class PaymentController {
  constructor(
    private readonly paymentService: PaymentService,
  ) {}

  // =====================================
  // CUSTOMER: UPLOAD BUKTI PEMBAYARAN
  // =====================================

  @Post(':billingId/upload')
  @Roles('CUSTOMER')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: {
        fileSize: 5 * 1024 * 1024,
      },

      fileFilter: (req, file, callback) => {
        const allowedMimeTypes = [
          'image/jpeg',
          'image/png',
          'image/webp',
          'application/pdf',
        ];

        if (!allowedMimeTypes.includes(file.mimetype)) {
          return callback(
            new BadRequestException(
              'Format file harus JPG, PNG, WEBP, atau PDF',
            ),
            false,
          );
        }

        callback(null, true);
      },
    }),
  )
  async uploadProof(
    @Param('billingId', ParseUUIDPipe) billingId: string,
    @UploadedFile() file: Express.Multer.File,
    @Req() req: AuthenticatedRequest,
  ) {
    if (!file) {
      throw new BadRequestException(
        'File bukti pembayaran wajib diunggah',
      );
    }

    return this.paymentService.uploadProof(
      billingId,
      req.user.userId,
      file,
    );
  }

  // =====================================
  // ADMIN: MELIHAT PEMBAYARAN PENDING
  // =====================================

  @Get('pending')
  @Roles('ADMIN')
  async findPending() {
    return this.paymentService.findPending();
  }

  // =====================================
  // ADMIN: MELIHAT DETAIL PEMBAYARAN
  // =====================================

  @Get(':id')
  @Roles('ADMIN')
  async findOne(
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.paymentService.findOne(id);
  }

  // =====================================
  // ADMIN: MENYETUJUI PEMBAYARAN
  // =====================================

  @Patch(':id/approve')
  @Roles('ADMIN')
  async approve(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.paymentService.approve(
      id,
      req.user.userId,
    );
  }

  // =====================================
  // ADMIN: MENOLAK PEMBAYARAN
  // =====================================

  @Patch(':id/reject')
  @Roles('ADMIN')
  async reject(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RejectPaymentDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.paymentService.reject(
      id,
      req.user.userId,
      dto,
    );
  }
}
