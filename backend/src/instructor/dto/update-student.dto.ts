import { IsIn } from 'class-validator';

export class UpdateStudentDto {
  @IsIn(['ACTIVE', 'COMPLETED', 'EXPIRED'])
  status: string;
}
