import {
  IsString,
  MinLength,
} from 'class-validator';

export class UpdateMyPasswordDto {
  @IsString()
  oldPassword: string;

  @IsString()
  @MinLength(8)
  newPassword: string;
}
