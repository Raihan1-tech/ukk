
import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  ParseUUIDPipe,
  Req,
  UseGuards,
} from '@nestjs/common';

import { SubscriptionService } from './subscription.service.js';

import { CreateSubscriptionDto } from './dto/create-subscription.dto.js';
import { UpdateSubscriptionStatusDto } from './dto/update-subscription-status.dto.js';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';

interface AuthenticatedRequest {
  user: {
    userId: string;
    email: string;
    role: string;
  };
}

@Controller('subscriptions')
@UseGuards(JwtAuthGuard, RolesGuard)
export class SubscriptionController {
  constructor(
    private readonly subscriptionService: SubscriptionService,
  ) {}

  // CREATE SUBSCRIPTION
  @Post()
  @Roles('CUSTOMER')
  create(
    @Req() req: AuthenticatedRequest,
    @Body() createSubscriptionDto: CreateSubscriptionDto,
  ) {
    return this.subscriptionService.create(
      req.user.userId,
      createSubscriptionDto,
    );
  }

  // GET ALL SUBSCRIPTIONS
  @Get()
  @Roles('ADMIN', 'CUSTOMER')
  findAll(@Req() req: AuthenticatedRequest) {
    if (req.user.role === 'ADMIN') {
      return this.subscriptionService.findAll();
    }

    return this.subscriptionService.findAll(
      req.user.userId,
    );
  }

  // GET MY SUBSCRIPTIONS
  @Get('my')
  @Roles('CUSTOMER')
  findMy(@Req() req: AuthenticatedRequest) {
    return this.subscriptionService.findMy(
      req.user.userId,
    );
  }

  // GET SUBSCRIPTION BY UUID
  @Get(':id')
  @Roles('ADMIN')
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.subscriptionService.findOne(id);
  }

  // CANCEL SUBSCRIPTION
  @Patch(':id/cancel')
  @Roles('CUSTOMER')
  cancel(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.subscriptionService.cancel(
      id,
      req.user.userId,
    );
  }

  // UPDATE SUBSCRIPTION STATUS
  @Patch(':id/status')
  @Roles('ADMIN')
  updateStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateSubscriptionStatusDto: UpdateSubscriptionStatusDto,
  ) {
    return this.subscriptionService.updateStatus(
      id,
      updateSubscriptionStatusDto,
    );
  }

  // DELETE SUBSCRIPTION
  @Delete(':id')
  @Roles('ADMIN')
  remove(
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.subscriptionService.remove(id);
  }
}
