import { Injectable, Logger } from '@nestjs/common';
import { NeedsService } from '../../modules/needs/needs.service.js';

/**
 * Tracks that an NGO (org admin) opened a need report, for indicator 2.2.1.
 * Never throws: a failure to record must not break reading the need.
 */
@Injectable()
export class RecordNeedViewUseCase {
  private readonly logger = new Logger(RecordNeedViewUseCase.name);

  constructor(private readonly needsService: NeedsService) {}

  async execute(
    needReportId: string,
    userId: string,
    organisationId: string,
  ): Promise<void> {
    try {
      await this.needsService.recordView(needReportId, userId, organisationId);
    } catch (err) {
      this.logger.warn(
        `Failed to record view of need ${needReportId} by user ${userId}: ${
          err instanceof Error ? err.message : String(err)
        }`,
      );
    }
  }
}
