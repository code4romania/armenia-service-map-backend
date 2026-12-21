import {
  IsOptional,
  IsEnum,
  IsUUID,
  IsArray,
  IsString,
  IsBoolean,
} from 'class-validator';
import { NeedStatus } from '../../../common/enums/need-status.enum.js';

export class UpdateNeedDto {
  @IsOptional()
  @IsString()
  title?: string;

  @IsOptional()
  @IsEnum(NeedStatus)
  status?: NeedStatus;

  @IsOptional()
  @IsUUID()
  assignedOrganisationId?: string;

  @IsOptional()
  @IsArray()
  @IsUUID(undefined, { each: true })
  tagIds?: string[];

  /** Marks that the request was answered outside the platform (phone, in person, ...). */
  @IsOptional()
  @IsBoolean()
  followedUpOutside?: boolean;
}
