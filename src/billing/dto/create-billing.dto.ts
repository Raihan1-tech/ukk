import {
  IsUUID,
  IsInt,
  Min,
  Max,
} from 'class-validator';

export class CreateBillingDto {
  @IsUUID()
  subscriptionId: string;

  @IsInt()
  @Min(1)
  @Max(12)
  periodMonth: number;

  @IsInt()
  @Min(2020)
  periodYear: number;

  @IsInt()
  @Min(1)
  @Max(31)
  dueDay: number;
}