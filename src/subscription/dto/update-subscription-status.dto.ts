import { IsEnum } from 'class-validator';
import { SubscriptionStatus } from '../../../generated/prisma/client.js';

export class UpdateSubscriptionStatusDto {
  @IsEnum(SubscriptionStatus)
  status: SubscriptionStatus;
}