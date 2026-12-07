import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  ParseUUIDPipe,
  UseGuards,
  Req,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';

import { UsersService } from './users.service.js';

import { CreateUserDto } from './dto/create-user.dto.js';
import { UpdateUserDto } from './dto/update-user.dto.js';
import { UpdateMyAccountDto } from './dto/update-my-account.dto.js';
import { UpdateMyPasswordDto } from './dto/update-my-password.dto.js';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';

// JWT User Interface
interface AuthenticatedRequest {
  user: {
    id?: string;
    sub?: string;
    email: string;
    role: string;
  };
}

@Controller('users')
export class UsersController {
  constructor(
    private readonly usersService: UsersService,
  ) {}

  // GET AUTHENTICATED USER ID
  private getUserId(req: AuthenticatedRequest): string {
    const userId = req.user?.sub ?? req.user?.id;

    if (!userId) {
      throw new UnauthorizedException(
        'Identitas user tidak ditemukan dalam token',
      );
    }

    return userId;
  }

  // REGISTER - PUBLIC
  @Post()
  create(
    @Body() createUserDto: CreateUserDto,
  ) {
    return this.usersService.create(createUserDto);
  }

  // GET MY ACCOUNT - CUSTOMER / SERVICE PROVIDER
  @UseGuards(JwtAuthGuard)
  @Get('me')
  getMyAccount(
    @Req() req: AuthenticatedRequest,
  ) {
    const userId = this.getUserId(req);

    return this.usersService.getMyAccount(userId);
  }

  // UPDATE MY ACCOUNT - CUSTOMER / SERVICE PROVIDER
  @UseGuards(JwtAuthGuard)
  @Patch('me')
  updateMyAccount(
    @Req() req: AuthenticatedRequest,
    @Body() dto: UpdateMyAccountDto,
  ) {
    const userId = this.getUserId(req);

    return this.usersService.updateMyAccount(
      userId,
      dto,
    );
  }

  // UPDATE MY PASSWORD - CUSTOMER / SERVICE PROVIDER
  @UseGuards(JwtAuthGuard)
  @Patch('me/password')
  updateMyPassword(
    @Req() req: AuthenticatedRequest,
    @Body() dto: UpdateMyPasswordDto,
  ) {
    const userId = this.getUserId(req);

    return this.usersService.updateMyPassword(
      userId,
      dto,
    );
  }

  // GET ALL USERS - ADMIN ONLY
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  @Get()
  findAll() {
    return this.usersService.findAll();
  }

  // GET USER BY ID - ADMIN OR OWNER
  @UseGuards(JwtAuthGuard)
  @Get(':id')
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const userId = this.getUserId(req);

    if (
      req.user.role !== 'ADMIN' &&
      userId !== id
    ) {
      throw new ForbiddenException(
        'Tidak memiliki akses',
      );
    }

    return this.usersService.findOne(id);
  }

  // UPDATE USER BY ID - ADMIN ONLY
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  @Patch(':id')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateUserDto: UpdateUserDto,
  ) {
    return this.usersService.update(
      id,
      updateUserDto,
    );
  }

  // DELETE USER - ADMIN ONLY
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  @Delete(':id')
  remove(
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.usersService.remove(id);
  }
}
