import {
  IsUUID,
  IsString,
  IsNotEmpty,
} from 'class-validator';

export class CreatePaymentDto {
  @IsUUID()
  billingId: string;

  @IsString()
  @IsNotEmpty()
  paymentProof: string;
}
