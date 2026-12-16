import { Module } from '@nestjs/common';
import { AnalyticsService } from './analytics.service.js';
import { SentryMonitoringService } from './sentry-monitoring.service.js';

@Module({
  providers: [AnalyticsService, SentryMonitoringService],
  exports: [AnalyticsService, SentryMonitoringService],
})
export class AnalyticsModule {}
