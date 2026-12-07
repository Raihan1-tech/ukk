
import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Delete,
  Param,
  ParseUUIDPipe,
  UseGuards,
  Req,
} from '@nestjs/common';

import { ServiceProviderService } from './service-provider.service.js';
import { CreateServiceProviderDto } from './dto/create-service-provider.dto.js';
import { UpdateServiceProviderDto } from './dto/update-service-provider.dto.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';

@Controller('service-providers')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ServiceProviderController {
  constructor(
    private readonly serviceProviderService: ServiceProviderService,
  ) {}

  // CREATE - ADMIN ONLY
  @Post()
  @Roles('ADMIN')
  create(@Body() dto: CreateServiceProviderDto) {
    return this.serviceProviderService.create(dto);
  }

  // GET ALL - ADMIN AND CUSTOMER
  @Get()
  @Roles('ADMIN', 'CUSTOMER')
  findAll(@Req() req: any) {
    return this.serviceProviderService.findAll(req.user.role);
  }

  @Get('active')
  findActive() {
    return this.serviceProviderService.findActive();
  }
  
  // GET DETAIL - ADMIN AND CUSTOMER
  @Get(':id')
  @Roles('ADMIN', 'CUSTOMER')
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: any,
  ) {
    return this.serviceProviderService.findOne(
      id,
      req.user.role,
    );
  }

  // UPDATE - ADMIN ONLY
  @Patch(':id')
  @Roles('ADMIN')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateServiceProviderDto,
  ) {
    return this.serviceProviderService.update(id, dto);
  }

  // DELETE - ADMIN ONLY
  @Delete(':id')
  @Roles('ADMIN')
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.serviceProviderService.remove(id);
  }
}
