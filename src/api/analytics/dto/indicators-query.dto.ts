import { IsISO8601, IsOptional, Matches } from 'class-validator';

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

/** Inclusive Yerevan calendar days (YYYY-MM-DD). */
export class IndicatorsQueryDto {
  @IsOptional()
  @Matches(DATE_ONLY, { message: 'from must be a YYYY-MM-DD date' })
  @IsISO8601({ strict: true }, { message: 'from must be a valid date' })
  from?: string;

  @IsOptional()
  @Matches(DATE_ONLY, { message: 'to must be a YYYY-MM-DD date' })
  @IsISO8601({ strict: true }, { message: 'to must be a valid date' })
  to?: string;
}
