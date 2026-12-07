import {
  IsUUID,
  IsEnum,
  IsOptional,
} from 'class-validator';

import { SubscriptionStatus } from '../../generated/prisma/enums.js';

export class UpdateSubscriptionDto {
  @IsOptional()
  @IsUUID()
  userId?: string;

  @IsOptional()
  @IsUUID()
  serviceProviderId?: string;

  @IsOptional()
  @IsEnum(SubscriptionStatus)
  status?: SubscriptionStatus;
}