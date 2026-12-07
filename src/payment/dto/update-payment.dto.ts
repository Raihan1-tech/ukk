import {
  IsString,
  IsNotEmpty,
  IsOptional,
} from 'class-validator';

export class UpdatePaymentDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  paymentProof?: string;
}
