import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Patch,
  Delete,
  Req,
  UseGuards,
  ParseUUIDPipe,
} from '@nestjs/common';

interface AuthenticatedRequest {
  user: {
    userId: string;
    email: string;
    role: string;
  };
}
import { BillingService } from './billing.service.js';
import { CreateBillingDto } from './dto/create-billing.dto.js';
import { UpdateBillingDto } from './dto/update-billing.dto.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { UserRole } from '../../generated/prisma/client.js';

@Controller('billings')
@UseGuards(JwtAuthGuard, RolesGuard)
export class BillingController {
  constructor(
    private readonly billingService: BillingService,
  ) {}

  // ADMIN: Membuat tagihan
  @Post()
  @Roles(UserRole.ADMIN)
  create(
    @Body() createBillingDto: CreateBillingDto,
  ) {
    return this.billingService.create(
      createBillingDto,
    );
  }

  // ADMIN: Melihat semua tagihan
  // CUSTOMER: Melihat tagihan miliknya
  @Get()
  @Roles(UserRole.ADMIN, UserRole.CUSTOMER)
  findAll(@Req() req: any) {
    return this.billingService.findAll(
      req.user.userId,
      req.user.role,
    );
  }
  @Get('me')
@Roles('CUSTOMER')
findMy(@Req() req: AuthenticatedRequest) {
  return this.billingService.findMy(req.user.userId);
}

  // ADMIN: Melihat detail tagihan siapa saja
  // CUSTOMER: Melihat detail tagihan miliknya
  @Get(':id')
  @Roles(UserRole.ADMIN, UserRole.CUSTOMER)
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: any,
  ) {
    return this.billingService.findOne(
      id,
      req.user.userId,
      req.user.role,
    );
  }

  // ADMIN: Mengubah tagihan
  @Patch(':id')
  @Roles(UserRole.ADMIN)
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateBillingDto: UpdateBillingDto,
  ) {
    return this.billingService.update(
      id,
      updateBillingDto,
    );
  }

  // ADMIN: Menghapus tagihan
  @Delete(':id')
  @Roles(UserRole.ADMIN)
  remove(
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.billingService.remove(id);
  }
}