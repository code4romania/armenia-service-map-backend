import { Injectable } from '@nestjs/common';
import {
  NeedsService,
  type NeedFilters,
} from '../../modules/needs/needs.service.js';
import { toCsv } from '../../common/csv/to-csv.js';

const YEREVAN_OFFSET_MS = 4 * 60 * 60 * 1000;

const STATUS_LABELS: Record<string, string> = {
  NEW: 'New',
  IN_PROGRESS: 'In progress',
  SOLVED: 'Solved',
  CLOSED: 'Closed',
};

const HEADER = [
  'created_at',
  'status',
  'full_name',
  'contact_method',
  'contact_value',
  'region',
  'tags',
  'description',
  'assigned_organisation',
  'followed_up_outside',
  'id',
];

function toYerevanIso(d: Date): string {
  return new Date(d.getTime() + YEREVAN_OFFSET_MS)
    .toISOString()
    .replace('Z', '+04:00');
}

@Injectable()
export class ExportNeedsCsvUseCase {
  constructor(private readonly needsService: NeedsService) {}

  async execute(
    filters: NeedFilters,
  ): Promise<{ filename: string; csv: string }> {
    const rows = await this.needsService.findAll(filters);
    const csv = toCsv(
      HEADER,
      rows.map((r) => [
        toYerevanIso(r.createdAt),
        STATUS_LABELS[r.status] ?? r.status,
        r.fullName,
        r.contactMethod,
        r.contactValue,
        r.region?.name ?? '',
        r.tags.map((t) => t.needTag.name).join('; '),
        r.description,
        r.assignedOrganisation?.name ?? '',
        r.followedUpOutside ? 'yes' : 'no',
        r.id,
      ]),
    );
    const today = toYerevanIso(new Date()).slice(0, 10);
    return { filename: `needs-${today}.csv`, csv };
  }
}
