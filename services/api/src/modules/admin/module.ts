import { Controller, Get, Module, Req, UseGuards } from '@nestjs/common';
import { TelemetryIdentity, type TelemetryRequest } from '../../../telemetry/src/auth';
import { TelemetryDatabase } from '../../../telemetry/src/database';
import { TelemetryError } from '../../../telemetry/src/errors';

@Controller('admin')
@UseGuards(TelemetryIdentity)
export class AdminController {
  constructor(private readonly db: TelemetryDatabase) {}
  @Get('overview')
  async overview(@Req() request: TelemetryRequest) {
    if (!request.coreRoles.includes('admin')) throw new TelemetryError(403, 'ADMIN_REQUIRED');
    // Operational aggregates only: never return identities, habits or biometrics.
    const result = await this.db.query<{ profiles: number; active_profiles: number }>(
      `SELECT count(*)::integer AS profiles, count(*) FILTER (WHERE status='active')::integer AS active_profiles FROM profiles`);
    return { profileCount: result.rows[0].profiles, enabledProfileCount: result.rows[0].active_profiles, sampledAt: new Date().toISOString() };
  }
}
@Module({ controllers: [AdminController] })
export class AdminModule {}
